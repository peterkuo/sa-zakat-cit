'use strict';

const el = id => document.getElementById(id);
const STORAGE_LANG = STORAGE_KEYS.lang;

const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const undoBtn = el('undoBtn');

let toastTimer = 0;
let undoSnapshot = null;

function showToast(message, durationMs = 2000, onUndo = null) {
  if (!toast || !toastText) return;
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (undoBtn) {
    if (typeof onUndo === 'function') {
      undoSnapshot = onUndo;
      undoBtn.hidden = false;
    } else {
      undoSnapshot = null;
      undoBtn.hidden = true;
    }
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

if (undoBtn) {
  undoBtn.onclick = () => {
    if (typeof undoSnapshot === 'function') {
      const fn = undoSnapshot;
      undoSnapshot = null;
      fn();
    }
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  };
}

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(STORAGE_LANG)); } catch {}

el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

// Non-destructive v1 -> v2 storage migration with rollback mirror (calculator-kit R245).
const stateStore = CalculatorKit.createRevisionSafeStorage({
  appId: 'sa-zakat-cit',
  legacyKey: STORAGE_KEYS.legacyState,
  v2Key: STORAGE_KEYS.stateV2,
  targetSchemaVersion: 2,
  defaultState: { ...DEFAULT_STATE, schemaVersion: 2, saudiPct: String(DEFAULT_STATE.saudiPct) },
  validateV2: isValidPersistedV2,
  transformV1ToV2,
  projectV2ToV1
});

const state = { ...DEFAULT_STATE };
const drafts = new Map();
let mobileTab = 'inputs';
let loadedFromHash = false;
let lastEval = null;

const FIELD_DOM_MAP = Object.freeze({
  saudiPct: 'saudiPctInput',
  netProfitSar: 'netProfitInput',
  zakatBaseSar: 'zakatBaseInput',
  periodStart: 'periodStartInput',
  periodEnd: 'periodEndInput',
  builderEquitySar: 'builderEquityInput',
  builderDebtSar: 'builderDebtInput',
  builderFixedSar: 'builderFixedInput',
  whtAmountSar: 'whtAmountInput',
  whtPaymentDate: 'whtPaymentDateInput'
});

const ACTION_BTN_IDS = ['shareBtn', 'copySummaryBtn', 'exportCsvBtn', 'printBtn'];

function loadInitialState() {
  const fromHash = decodeStateHash(location.hash);
  if (fromHash) {
    loadedFromHash = true;
    Object.assign(state, DEFAULT_STATE, fromHash);
    if (fromHash.saudiPct !== undefined) {
      const check = evaluateState({ ...state, mode: 'zakatCit' }, { activeModeOnly: true });
      if (!check.ok && check.errorField === 'saudiPct') {
        drafts.set('saudiPct', String(fromHash.saudiPct));
        state.saudiPct = DEFAULT_STATE.saudiPct;
      }
    }
    return;
  }
  const loaded = stateStore.load();
  if (loaded && loaded.state) {
    Object.assign(state, DEFAULT_STATE, loaded.state);
    state.saudiPct = String(loaded.state.saudiPct ?? DEFAULT_STATE.saudiPct);
  }
  if (loaded?.needsRecovery) {
    queueMicrotask(() => showToast(messages[getLangCode()].errStorageCorrupt, 3500));
  }
}

function saveState() {
  if (loadedFromHash) loadedFromHash = false;
  if (!isValidPersistedV2(transformV1ToV2(state))) return;
  stateStore.save(transformV1ToV2(state));
}

function getLangCode() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function formatSar(halalas) {
  const neg = halalas < 0;
  const abs = Math.abs(halalas);
  const sar = Math.floor(abs / 100);
  const rem = abs % 100;
  const intPart = sar.toLocaleString('en-US');
  const decPart = String(rem).padStart(2, '0');
  return `${neg ? '−' : ''}${intPart}.${decPart} SAR`;
}

function getMergedEvalInput() {
  const merged = { ...state };
  for (const [field, raw] of drafts.entries()) {
    merged[field] = raw;
  }
  return merged;
}

function getFieldErrorText(t, field) {
  switch (field) {
    case 'saudiPct': return t.errSaudiPct;
    case 'netProfitSar': return t.errSignedAmount;
    case 'periodStart':
    case 'periodEnd': return t.errDateRange;
    case 'whtPaymentDate': return t.errDate;
    default: return t.errAmount;
  }
}

function clearFieldError(inputId) {
  const input = el(inputId);
  if (!input) return;
  const errId = inputId + 'DraftError';
  const existing = el(errId);
  if (existing) existing.remove();
  input.removeAttribute('aria-invalid');
  input.removeAttribute('aria-errormessage');
}

function showFieldError(inputId, msg) {
  const input = el(inputId);
  if (!input) return;
  const errId = inputId + 'DraftError';
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-errormessage', errId);
  let node = el(errId);
  if (!node) {
    node = document.createElement('small');
    node.id = errId;
    node.className = 'field-error';
    node.setAttribute('role', 'alert');
    const anchor = input.closest('.split-control, .input-box') || input;
    anchor.insertAdjacentElement('afterend', node);
  }
  node.textContent = msg;
}

function updateErrorAlerts(t, activeErrField, activeErrMode) {
  for (const [field, domId] of Object.entries(FIELD_DOM_MAP)) {
    const isBuilderField = field.startsWith('builder');
    if (isBuilderField) {
      if (drafts.has(field)) showFieldError(domId, getFieldErrorText(t, field));
      else clearFieldError(domId);
      continue;
    }
    const isWhtField = field.startsWith('wht');
    const belongsToActive = activeErrMode ? isWhtField : !isWhtField;
    if (belongsToActive && (drafts.has(field) || activeErrField === field)) {
      showFieldError(domId, getFieldErrorText(t, field));
    } else {
      clearFieldError(domId);
    }
  }
}

function setActionsEnabled(enabled) {
  for (const id of ACTION_BTN_IDS) {
    const btn = el(id);
    if (btn) btn.disabled = !enabled;
  }
}

function retractSummaryOutputs(t, isWht) {
  el('heroLabel').textContent = isWht ? t.heroWhtLabel : t.heroZakatCitLabel;
  el('mSummaryLabel').textContent = isWht ? t.heroWhtLabel : t.heroZakatCitLabel;
  el('heroOutput').textContent = '—';
  el('mSummaryVal').textContent = '—';
  el('mSummaryRate').textContent = '—';
  el('heroSub').textContent = t.errInvalidState;
  setBadgeText(isWht ? t.effectiveWhtPrefix : t.effectiveBurdenPrefix, '—');

  if (!isWht) {
    el('saudiPctLabel').textContent = '—';
    el('foreignPctLabel').textContent = '—';
    el('splitBarSaudi').style.width = '0%';
    el('splitBarForeign').style.width = '0%';
    el('bdSaudiBaseVal').textContent = '—';
    el('bdZakatRateSub').textContent = '';
    el('bdZakatDueVal').textContent = '—';
    el('bdForeignProfitVal').textContent = '—';
    el('bdCitRateSub').textContent = '';
    el('bdCitDueVal').textContent = '—';
    el('cmpSaudiVal').textContent = '—';
    el('cmpMixVal').textContent = '—';
    el('cmpForeignVal').textContent = '—';
    el('cmpSaudiBar').style.width = '0%';
    el('cmpMixBar').style.width = '0%';
    el('cmpForeignBar').style.width = '0%';
    for (const btn of document.querySelectorAll('[data-saudi-pct]')) btn.classList.remove('is-active');
  } else {
    el('whtDeadlineValue').textContent = '—';
    el('bdWhtGrossVal').textContent = '—';
    el('bdWhtDueVal').textContent = '—';
    el('bdWhtNetVal').textContent = '—';
    el('bdWhtDeadlineVal').textContent = '—';
  }
}

function translate() {
  const code = getLangCode();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (t[key] !== undefined) node.textContent = t[key];
  }
  const moreApps = el('moreApps');
  if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'sa-zakat-cit', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  render();
}

function syncInputsFromState() {
  el('saudiPctRange').value = String(Math.round(clampPct(state.saudiPct, 60)));
  el('saudiPctInput').value = drafts.has('saudiPct') ? drafts.get('saudiPct') : String(state.saudiPct);
  el('netProfitInput').value = drafts.has('netProfitSar') ? drafts.get('netProfitSar') : String(state.netProfitSar);
  el('zakatBaseInput').value = drafts.has('zakatBaseSar') ? drafts.get('zakatBaseSar') : String(state.zakatBaseSar);
  el('periodStartInput').value = drafts.has('periodStart') ? drafts.get('periodStart') : state.periodStart;
  el('periodEndInput').value = drafts.has('periodEnd') ? drafts.get('periodEnd') : state.periodEnd;
  el('builderEquityInput').value = drafts.has('builderEquitySar') ? drafts.get('builderEquitySar') : String(state.builderEquitySar);
  el('builderDebtInput').value = drafts.has('builderDebtSar') ? drafts.get('builderDebtSar') : String(state.builderDebtSar);
  el('builderFixedInput').value = drafts.has('builderFixedSar') ? drafts.get('builderFixedSar') : String(state.builderFixedSar);
  el('rhqExemptBtn').setAttribute('aria-pressed', String(Boolean(state.rhqExempt)));
  el('whtAmountInput').value = drafts.has('whtAmountSar') ? drafts.get('whtAmountSar') : String(state.whtAmountSar);
  el('whtCategorySelect').value = state.whtCategory;
  el('whtPaymentDateInput').value = drafts.has('whtPaymentDate') ? drafts.get('whtPaymentDate') : state.whtPaymentDate;
  el('whtTreatyToggleBtn').setAttribute('aria-pressed', String(Boolean(state.whtTreatyEnabled)));
  el('whtTreatyRateSelect').value = String(state.whtTreatyRate);
}

function setBadgeText(prefix, numStr) {
  const badge = el('effectiveBadge');
  const bdi = document.createElement('bdi');
  bdi.dir = 'ltr';
  bdi.textContent = numStr;
  badge.replaceChildren(document.createTextNode(prefix + ' '), bdi);
}

function setMobileTab(tab) {
  mobileTab = tab === 'summary' ? 'summary' : 'inputs';
  el('mTabInputs').classList.toggle('is-active', mobileTab === 'inputs');
  el('mTabInputs').setAttribute('aria-selected', String(mobileTab === 'inputs'));
  el('mTabSummary').classList.toggle('is-active', mobileTab === 'summary');
  el('mTabSummary').setAttribute('aria-selected', String(mobileTab === 'summary'));
  el('panelInputs').classList.toggle('is-active', mobileTab === 'inputs');
  el('panelSummary').classList.toggle('is-active', mobileTab === 'summary');
  el('mobileResultStrip').hidden = (mobileTab === 'summary');
}

function render() {
  const t = messages[getLangCode()];
  const isWht = state.mode === 'wht';

  el('lawReviewBanner').hidden = !isLawReviewDue(Date.now());
  el('modeZakatCit').setAttribute('aria-selected', String(!isWht));
  el('modeWht').setAttribute('aria-selected', String(isWht));
  el('zakatInputsGroup').hidden = isWht;
  el('whtInputsGroup').hidden = !isWht;
  el('zakatBreakdownGrid').hidden = isWht;
  el('whtBreakdownGrid').hidden = !isWht;
  el('compareCard').hidden = isWht;

  if (!isWht) {
    for (const btn of document.querySelectorAll('[data-cal]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.cal === state.calendarMode));
    }
    el('customDatesRow').hidden = state.calendarMode !== 'custom';
  }

  const ev = evaluateState(getMergedEvalInput(), { activeModeOnly: true });
  lastEval = ev;

  if (!ev.ok) {
    updateErrorAlerts(t, ev.errorField, isWht);
    setActionsEnabled(false);
    retractSummaryOutputs(t, isWht);
    if (!isWht && ev.errorField && (ev.errorField === 'periodStart' || ev.errorField === 'periodEnd')) {
      el('periodDaysMeta').textContent = '—';
    }
    return;
  }

  updateErrorAlerts(t, null, isWht);
  setActionsEnabled(true);

  if (!isWht) {
    const res = ev.zakatCit;
    el('saudiPctLabel').textContent = `${res.saudiPct}%`;
    el('foreignPctLabel').textContent = `${res.foreignPct}%`;
    el('splitBarSaudi').style.width = `${res.saudiPct}%`;
    el('splitBarForeign').style.width = `${res.foreignPct}%`;

    for (const btn of document.querySelectorAll('[data-saudi-pct]')) {
      btn.classList.toggle('is-active', Number(btn.dataset.saudiPct) === res.saudiPct);
    }
    el('periodDaysMeta').textContent = `${t.periodDaysPrefix} ${res.days} ${t.daysUnit}`;

    el('heroLabel').textContent = t.heroZakatCitLabel;
    el('mSummaryLabel').textContent = t.heroZakatCitLabel;
    const burdenStr = `${res.effectiveBurdenPct.toFixed(2)}%`;
    setBadgeText(t.effectiveBurdenPrefix, burdenStr);
    el('mSummaryRate').textContent = burdenStr;

    const totalText = formatSar(res.totalDueHalalas);
    el('heroOutput').textContent = totalText;
    el('mSummaryVal').textContent = totalText;
    el('heroSub').textContent = `${t.bdZakatDueLabel}: ${formatSar(res.zakatDueHalalas)} + ${t.bdCitDueLabel}: ${formatSar(res.citDueHalalas)}`;

    el('bdSaudiBaseVal').textContent = formatSar(res.saudiZakatBaseHalalas);
    el('bdZakatRateSub').textContent = `(${res.effectiveZakatRatePct.toFixed(3)}%)`;
    el('bdZakatDueVal').textContent = formatSar(res.zakatDueHalalas);
    el('bdForeignProfitVal').textContent = formatSar(res.foreignProfitHalalas);
    el('bdCitRateSub').textContent = `(${res.effectiveCitRatePct}%)`;
    el('bdCitDueVal').textContent = formatSar(res.citDueHalalas);

    const maxCmp = Math.max(1, res.fullSaudiZakatHalalas, res.totalDueHalalas, res.fullForeignCitHalalas);
    el('cmpSaudiVal').textContent = formatSar(res.fullSaudiZakatHalalas);
    el('cmpMixVal').textContent = formatSar(res.totalDueHalalas);
    el('cmpForeignVal').textContent = formatSar(res.fullForeignCitHalalas);
    el('cmpSaudiBar').style.width = `${Math.round((res.fullSaudiZakatHalalas / maxCmp) * 100)}%`;
    el('cmpMixBar').style.width = `${Math.round((res.totalDueHalalas / maxCmp) * 100)}%`;
    el('cmpForeignBar').style.width = `${Math.round((res.fullForeignCitHalalas / maxCmp) * 100)}%`;
  } else {
    const res = ev.wht;
    const whtInputHalalas = parseSarToHalalas(state.whtAmountSar, -1, false);
    for (const btn of document.querySelectorAll('[data-wht-preset]')) {
      btn.classList.toggle('is-active', parseSarToHalalas(btn.dataset.whtPreset, -2, false) === whtInputHalalas);
    }
    for (const btn of document.querySelectorAll('[data-wht-dir]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.whtDir === res.dir));
    }
    el('whtDeadlineValue').textContent = res.deadlineIso;
    el('whtTreatyRateSelect').disabled = !res.treatyEnabled;

    el('heroLabel').textContent = t.heroWhtLabel;
    el('mSummaryLabel').textContent = t.heroWhtLabel;
    const rateStr = `${res.ratePct}%`;
    setBadgeText(t.effectiveWhtPrefix, rateStr);
    el('mSummaryRate').textContent = rateStr;

    const whtText = formatSar(res.whtHalalas);
    el('heroOutput').textContent = whtText;
    el('mSummaryVal').textContent = whtText;
    el('heroSub').textContent = `${t.bdGrossLabel}: ${formatSar(res.grossHalalas)} → ${t.bdNetLabel}: ${formatSar(res.netHalalas)}`;

    el('bdWhtGrossVal').textContent = formatSar(res.grossHalalas);
    el('bdWhtDueVal').textContent = whtText;
    el('bdWhtNetVal').textContent = formatSar(res.netHalalas);
    el('bdWhtDeadlineVal').textContent = res.deadlineIso;
  }
}

function handleFieldEdit(field, rawValue) {
  const candidate = { ...state, [field]: rawValue };
  const check = evaluateState(candidate, { activeModeOnly: true });
  if (!check.ok && check.errorField === field) {
    drafts.set(field, rawValue);
  } else {
    drafts.delete(field);
    state[field] = rawValue;
    if (field === 'saudiPct') {
      el('saudiPctRange').value = String(Math.round(clampPct(rawValue, 60)));
    }
    saveState();
  }
  render();
}

function buildSummaryText() {
  if (!lastEval || !lastEval.ok) return '';
  const t = messages[getLangCode()];
  if (state.mode === 'wht') {
    const r = lastEval.wht;
    return `${t.appTitle} (${t.modeWht})\n` +
      `${t.bdGrossLabel}: ${formatSar(r.grossHalalas)}\n` +
      `${t.bdWhtLabel} (${r.ratePct}%): ${formatSar(r.whtHalalas)}\n` +
      `${t.bdNetLabel}: ${formatSar(r.netHalalas)}\n` +
      `${t.bdDeadlineLabel}: ${r.deadlineIso}`;
  }
  const r = lastEval.zakatCit;
  return `${t.appTitle} (${r.saudiPct}% SA / ${r.foreignPct}% Foreign)\n` +
    `${t.bdZakatDueLabel} (${r.effectiveZakatRatePct.toFixed(3)}%): ${formatSar(r.zakatDueHalalas)}\n` +
    `${t.bdCitDueLabel} (${r.effectiveCitRatePct}%): ${formatSar(r.citDueHalalas)}\n` +
    `${t.heroZakatCitLabel}: ${formatSar(r.totalDueHalalas)}`;
}

async function copyTextSafe(text, okMsg) {
  if (!text) return;
  const t = messages[getLangCode()];
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      showToast(okMsg);
      return;
    } catch {}
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    showToast(ok ? okMsg : t.shareFailed);
  } catch {
    showToast(t.shareFailed);
  }
}

// Event bindings
language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(STORAGE_LANG, choice);
    else localStorage.removeItem(STORAGE_LANG);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};
window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => dialog.showModal();

el('modeZakatCit').onclick = () => { state.mode = 'zakatCit'; saveState(); render(); };
el('modeWht').onclick = () => { state.mode = 'wht'; saveState(); render(); };
el('mTabInputs').onclick = () => setMobileTab('inputs');
el('mTabSummary').onclick = () => setMobileTab('summary');

for (const btn of document.querySelectorAll('[data-saudi-pct]')) {
  btn.onclick = () => {
    drafts.delete('saudiPct');
    state.saudiPct = btn.dataset.saudiPct;
    syncInputsFromState();
    saveState();
    render();
  };
}

el('saudiPctRange').oninput = e => {
  drafts.delete('saudiPct');
  state.saudiPct = String(clampPct(e.target.value, 60));
  el('saudiPctInput').value = state.saudiPct;
  saveState();
  render();
};

el('saudiPctInput').oninput = e => handleFieldEdit('saudiPct', e.target.value);
el('netProfitInput').oninput = e => handleFieldEdit('netProfitSar', e.target.value);
el('zakatBaseInput').oninput = e => handleFieldEdit('zakatBaseSar', e.target.value);

for (const btn of document.querySelectorAll('[data-cal]')) {
  btn.onclick = () => {
    state.calendarMode = btn.dataset.cal;
    if (state.calendarMode !== 'custom') {
      drafts.delete('periodStart');
      drafts.delete('periodEnd');
    }
    saveState();
    render();
  };
}

el('periodStartInput').onchange = e => handleFieldEdit('periodStart', e.target.value);
el('periodEndInput').onchange = e => handleFieldEdit('periodEnd', e.target.value);

for (const [field, domId] of [
  ['builderEquitySar', 'builderEquityInput'],
  ['builderDebtSar', 'builderDebtInput'],
  ['builderFixedSar', 'builderFixedInput']
]) {
  el(domId).oninput = e => {
    const raw = e.target.value;
    const norm = normalizeNumberInput(raw);
    const ok = norm === '' || CalculatorKit.parseStrictInputNumber(norm, {
      digits: 2, decimal: '.', group: ',', allowGrouping: true, signed: false, min: 0n, max: BigInt(MAX_HALALAS)
    }).status === 'ok';
    if (!ok) {
      drafts.set(field, raw);
      showFieldError(domId, getFieldErrorText(messages[getLangCode()], field));
    } else {
      drafts.delete(field);
      state[field] = raw;
      clearFieldError(domId);
      saveState();
    }
  };
}

el('applyBaseBtn').onclick = () => {
  const eqRaw = drafts.has('builderEquitySar') ? drafts.get('builderEquitySar') : state.builderEquitySar;
  const dbRaw = drafts.has('builderDebtSar') ? drafts.get('builderDebtSar') : state.builderDebtSar;
  const fxRaw = drafts.has('builderFixedSar') ? drafts.get('builderFixedSar') : state.builderFixedSar;
  const npRaw = drafts.has('netProfitSar') ? drafts.get('netProfitSar') : state.netProfitSar;
  const built = buildZakatBaseHalalas(eqRaw, dbRaw, fxRaw, npRaw);
  if (!built.ok) {
    const errDomId = FIELD_DOM_MAP[built.errorField];
    if (errDomId) showFieldError(errDomId, getFieldErrorText(messages[getLangCode()], built.errorField));
    return;
  }
  drafts.delete('zakatBaseSar');
  drafts.delete('builderEquitySar');
  drafts.delete('builderDebtSar');
  drafts.delete('builderFixedSar');
  state.zakatBaseSar = built.effectiveBaseHalalas % 100 === 0
    ? String(built.effectiveBaseHalalas / 100)
    : (built.effectiveBaseHalalas / 100).toFixed(2);
  el('zakatBaseInput').value = state.zakatBaseSar;
  el('builderFloorHint').hidden = !built.floorApplied;
  saveState();
  render();
  showToast(messages[getLangCode()].baseApplied);
};

el('rhqExemptBtn').onclick = () => {
  state.rhqExempt = !state.rhqExempt;
  el('rhqExemptBtn').setAttribute('aria-pressed', String(state.rhqExempt));
  saveState();
  render();
};

for (const btn of document.querySelectorAll('[data-wht-dir]')) {
  btn.onclick = () => {
    state.whtDir = btn.dataset.whtDir;
    saveState();
    render();
  };
}

el('whtAmountInput').oninput = e => handleFieldEdit('whtAmountSar', e.target.value);
for (const btn of document.querySelectorAll('[data-wht-preset]')) {
  btn.onclick = () => {
    drafts.delete('whtAmountSar');
    state.whtAmountSar = btn.dataset.whtPreset;
    el('whtAmountInput').value = state.whtAmountSar;
    saveState();
    render();
  };
}
el('whtCategorySelect').onchange = e => { state.whtCategory = e.target.value; saveState(); render(); };
el('whtPaymentDateInput').onchange = e => handleFieldEdit('whtPaymentDate', e.target.value);
el('whtTreatyToggleBtn').onclick = () => {
  state.whtTreatyEnabled = !state.whtTreatyEnabled;
  el('whtTreatyToggleBtn').setAttribute('aria-pressed', String(state.whtTreatyEnabled));
  saveState();
  render();
};
el('whtTreatyRateSelect').onchange = e => { state.whtTreatyRate = Number(e.target.value); saveState(); render(); };

el('shareBtn').onclick = async () => {
  if (!lastEval || !lastEval.ok) return;
  const t = messages[getLangCode()];
  const hash = encodeStateHash(state);
  const baseUrl = /^https?:$/.test(location.protocol) ? location.origin + location.pathname + hash : '';
  const summary = buildSummaryText();
  const fullText = baseUrl ? `${summary}\n${baseUrl}` : summary;
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(baseUrl ? { title: t.appTitle, text: summary, url: baseUrl } : { title: t.appTitle, text: summary });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  await copyTextSafe(fullText, t.shareCopied);
};

el('copySummaryBtn').onclick = () => {
  if (!lastEval || !lastEval.ok) return;
  copyTextSafe(buildSummaryText(), messages[getLangCode()].copiedSummary);
};

el('exportCsvBtn').onclick = () => {
  if (!lastEval || !lastEval.ok) return;
  let rows;
  if (state.mode === 'wht') {
    const r = lastEval.wht;
    rows = [
      ['Mode', 'Direction', 'Category', 'Rate %', 'Gross (SAR)', 'WHT (SAR)', 'Net (SAR)', 'ZATCA Due Date'],
      ['WHT Art. 68', r.dir, r.category, r.ratePct, (r.grossHalalas / 100).toFixed(2), (r.whtHalalas / 100).toFixed(2), (r.netHalalas / 100).toFixed(2), r.deadlineIso]
    ];
  } else {
    const r = lastEval.zakatCit;
    rows = [
      ['Mode', 'Saudi/GCC %', 'Foreign %', 'Days', 'Zakat Base (SAR)', 'Net Profit (SAR)', 'Zakat Due (SAR)', 'CIT Due (SAR)', 'Total Due (SAR)'],
      ['Zakat vs CIT', r.saudiPct, r.foreignPct, r.days, (r.zakatBaseHalalas / 100).toFixed(2), (r.netProfitHalalas / 100).toFixed(2), (r.zakatDueHalalas / 100).toFixed(2), (r.citDueHalalas / 100).toFixed(2), (r.totalDueHalalas / 100).toFixed(2)]
    ];
  }
  const csv = '\uFEFF' + rows.map(row => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', `sa-zakat-cit-${state.mode}.csv`);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

el('printBtn').onclick = () => {
  if (!lastEval || !lastEval.ok) return;
  if (typeof window.print === 'function') window.print();
};

el('loadSampleBtn').onclick = () => {
  const prev = { ...state };
  const prevDrafts = new Map(drafts);
  drafts.clear();
  Object.assign(state, DEFAULT_STATE, { saudiPct: String(DEFAULT_STATE.saudiPct) });
  syncInputsFromState();
  saveState();
  render();
  showToast(messages[getLangCode()].sampleLoaded, 3200, () => {
    drafts.clear();
    for (const [k, v] of prevDrafts.entries()) drafts.set(k, v);
    Object.assign(state, prev);
    syncInputsFromState();
    saveState();
    render();
  });
};

el('resetBtn').onclick = () => {
  const prev = { ...state };
  const prevDrafts = new Map(drafts);
  drafts.clear();
  state.netProfitSar = '0';
  state.zakatBaseSar = '0';
  state.whtAmountSar = '0';
  state.rhqExempt = false;
  state.whtTreatyEnabled = false;
  syncInputsFromState();
  saveState();
  render();
  showToast(messages[getLangCode()].resetDone, 3200, () => {
    drafts.clear();
    for (const [k, v] of prevDrafts.entries()) drafts.set(k, v);
    Object.assign(state, prev);
    syncInputsFromState();
    saveState();
    render();
  });
};

loadInitialState();
syncInputsFromState();
translate();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    await copyTextSafe(u, messages[getLangCode()].shareCopied);
  });
})();

/* taione-share-result-v1 */
;(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  function getFields() {
    var form = document.querySelector('main form') || document.querySelector('form') || document.querySelector('main') || document.body;
    if (!form) return [];
    var out = [];
    var nodes = form.querySelectorAll('input, select');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el.id || el.id === 'langSelect' || el.id === 'manualCopyArea' || el.id === 'manualCopyInput') continue;
      if (el.type === 'hidden' || el.type === 'file' || el.type === 'button' || el.type === 'submit' || el.type === 'reset') continue;
      out.push(el);
    }
    return out;
  }
  function encodeState() {
    var fields = getFields();
    var obj = {};
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (el.type === 'checkbox') obj[el.id] = el.checked ? 1 : 0;
      else if (el.type === 'radio') { if (el.checked) obj[el.id] = 1; }
      else if (el.value !== '') obj[el.id] = el.value;
    }
    try { return encodeURIComponent(JSON.stringify(obj)); } catch (_) { return ''; }
  }
  function applyHashState() {
    var h = location.hash || '';
    if (h.indexOf('#s=') !== 0) return;
    var raw = h.slice(3);
    if (!raw || raw.length > 4096) return;
    var data;
    try { data = JSON.parse(decodeURIComponent(raw)); } catch (_) { return; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    var fields = getFields();
    var changed = false;
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (!Object.prototype.hasOwnProperty.call(data, el.id)) continue;
      var val = data[el.id];
      if (el.type === 'checkbox') {
        el.checked = Boolean(val);
        el.dispatchEvent(new Event('change', { bubbles: true }));
        changed = true;
      } else if (el.type === 'radio') {
        if (val) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); changed = true; }
      } else if (typeof val === 'string' || typeof val === 'number') {
        el.value = String(val);
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        changed = true;
      }
    }
    if (changed && typeof window.recalc === 'function') { try { window.recalc(); } catch (_) {} }
  }
  function buildSummary() {
    var lines = [document.title || 'TaiOne'];
    for (var i = 0; i < 4; i++) {
      var v = document.getElementById('kpi' + i + 'Val');
      if (!v) continue;
      var txt = (v.textContent || '').trim();
      if (!txt || txt === '—' || txt === '-') continue;
      var card = v.closest('.kpi, .kpi-card, .metric, div');
      var lblEl = card ? card.querySelector('.kpi-label, .label, dt, small, span') : null;
      var lbl = lblEl && lblEl !== v ? (lblEl.textContent || '').trim() : '';
      lines.push(lbl ? (lbl + ': ' + txt) : txt);
    }
    if (lines.length === 1) {
      var dts = document.querySelectorAll('main dt');
      for (var j = 0; j < Math.min(4, dts.length); j++) {
        var dd = dts[j].nextElementSibling;
        if (dd && dd.tagName === 'DD' && (dd.textContent || '').trim() && (dd.textContent || '').trim() !== '—') {
          lines.push((dts[j].textContent || '').trim() + ': ' + (dd.textContent || '').trim());
        }
      }
    }
    var isHttp = /^https?:$/.test(location.protocol);
    var url = '';
    if (isHttp) {
      var enc = encodeState();
      url = location.origin + location.pathname + (location.search || '') + (enc ? '#s=' + enc : '');
      lines.push(url);
    }
    return { title: document.title || 'TaiOne', text: lines.join('\n'), url: url };
  }
  function getMsg(key, fallback) {
    var lang = document.documentElement.lang || 'en';
    var M = (typeof messages === 'object' && messages) ? messages : (window.messages || null);
    if (M) {
      var d = M[lang] || M[lang.split('-')[0]] || M.en;
      if (d && d[key]) return d[key];
    }
    return fallback;
  }
  function initShareResult() {
    applyHashState();
    var btn = document.getElementById('shareResultBtn');
    if (!btn) return;
    var copyBtn = document.getElementById('copyBtn');
    if (copyBtn && typeof MutationObserver !== 'undefined') {
      btn.disabled = !!copyBtn.disabled;
      new MutationObserver(function () { btn.disabled = !!copyBtn.disabled; })
        .observe(copyBtn, { attributes: true, attributeFilter: ['disabled'] });
    }
    btn.addEventListener('click', function () {
      var payload = buildSummary();
      if (navigator.share) {
        var shareData = payload.url ? { title: payload.title, text: payload.text, url: payload.url } : { title: payload.title, text: payload.text };
        navigator.share(shareData).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          fallbackCopy(payload.text, btn);
        });
        return;
      }
      fallbackCopy(payload.text, btn);
    });
  }
  function fallbackCopy(text, btn) {
    var orig = btn.textContent;
    var okMsg = getMsg('shareCopied', 'Copied');
    var showOk = function () {
      btn.textContent = okMsg;
      setTimeout(function () { btn.textContent = getMsg('shareResult', orig); }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showOk).catch(function () { showManual(text); });
    } else {
      showManual(text);
    }
  }
  function showManual(text) {
    var box = document.getElementById('manualCopyBox');
    var area = document.getElementById('manualCopyArea') || document.getElementById('manualCopyInput');
    if (box && area) {
      area.value = text;
      box.hidden = false;
      area.focus();
      area.select();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(initShareResult, 0); });
  else setTimeout(initShareResult, 0);
})();
