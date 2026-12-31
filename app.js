'use strict';

const el = id => document.getElementById(id);
const STORAGE_LANG = 'sa-zakat-cit.language';
const STORAGE_STATE = 'sa-zakat-cit.state';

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

const state = { ...DEFAULT_STATE };
let mobileTab = 'inputs';

function loadInitialState() {
  const fromHash = decodeStateHash(location.hash);
  if (fromHash) {
    Object.assign(state, DEFAULT_STATE, fromHash);
    return;
  }
  try {
    const saved = localStorage.getItem(STORAGE_STATE);
    if (saved) Object.assign(state, JSON.parse(saved));
  } catch {}
}

function saveState() {
  try { localStorage.setItem(STORAGE_STATE, JSON.stringify(state)); } catch {}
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
  el('saudiPctInput').value = String(state.saudiPct);
  el('netProfitInput').value = String(state.netProfitSar);
  el('zakatBaseInput').value = String(state.zakatBaseSar);
  el('periodStartInput').value = state.periodStart;
  el('periodEndInput').value = state.periodEnd;
  el('builderEquityInput').value = String(state.builderEquitySar);
  el('builderDebtInput').value = String(state.builderDebtSar);
  el('builderFixedInput').value = String(state.builderFixedSar);
  el('rhqExemptBtn').setAttribute('aria-pressed', String(Boolean(state.rhqExempt)));
  el('whtAmountInput').value = String(state.whtAmountSar);
  el('whtCategorySelect').value = state.whtCategory;
  el('whtPaymentDateInput').value = state.whtPaymentDate;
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
    const res = calculateZakatCit(state);
    el('saudiPctLabel').textContent = `${res.saudiPct}%`;
    el('foreignPctLabel').textContent = `${res.foreignPct}%`;
    el('splitBarSaudi').style.width = `${res.saudiPct}%`;
    el('splitBarForeign').style.width = `${res.foreignPct}%`;

    for (const btn of document.querySelectorAll('[data-saudi-pct]')) {
      btn.classList.toggle('is-active', Number(btn.dataset.saudiPct) === res.saudiPct);
    }
    for (const btn of document.querySelectorAll('[data-cal]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.cal === res.calendarMode));
    }
    el('customDatesRow').hidden = res.calendarMode !== 'custom';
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
    const res = calculateWht(state);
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

function buildSummaryText() {
  const t = messages[getLangCode()];
  if (state.mode === 'wht') {
    const r = calculateWht(state);
    return `${t.appTitle} (${t.modeWht})\n` +
      `${t.bdGrossLabel}: ${formatSar(r.grossHalalas)}\n` +
      `${t.bdWhtLabel} (${r.ratePct}%): ${formatSar(r.whtHalalas)}\n` +
      `${t.bdNetLabel}: ${formatSar(r.netHalalas)}\n` +
      `${t.bdDeadlineLabel}: ${r.deadlineIso}`;
  }
  const r = calculateZakatCit(state);
  return `${t.appTitle} (${r.saudiPct}% SA / ${r.foreignPct}% Foreign)\n` +
    `${t.bdZakatDueLabel} (${r.effectiveZakatRatePct.toFixed(3)}%): ${formatSar(r.zakatDueHalalas)}\n` +
    `${t.bdCitDueLabel} (${r.effectiveCitRatePct}%): ${formatSar(r.citDueHalalas)}\n` +
    `${t.heroZakatCitLabel}: ${formatSar(r.totalDueHalalas)}`;
}

async function copyTextSafe(text, okMsg) {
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
    state.saudiPct = Number(btn.dataset.saudiPct);
    syncInputsFromState();
    saveState();
    render();
  };
}

el('saudiPctRange').oninput = e => {
  state.saudiPct = clampPct(e.target.value, 60);
  el('saudiPctInput').value = String(state.saudiPct);
  saveState();
  render();
};

el('saudiPctInput').oninput = e => {
  state.saudiPct = clampPct(e.target.value, state.saudiPct);
  el('saudiPctRange').value = String(Math.round(state.saudiPct));
  saveState();
  render();
};

el('netProfitInput').oninput = e => { state.netProfitSar = e.target.value; saveState(); render(); };
el('zakatBaseInput').oninput = e => { state.zakatBaseSar = e.target.value; saveState(); render(); };

for (const btn of document.querySelectorAll('[data-cal]')) {
  btn.onclick = () => {
    state.calendarMode = btn.dataset.cal;
    saveState();
    render();
  };
}

el('periodStartInput').onchange = e => { state.periodStart = e.target.value || DEFAULT_STATE.periodStart; saveState(); render(); };
el('periodEndInput').onchange = e => { state.periodEnd = e.target.value || DEFAULT_STATE.periodEnd; saveState(); render(); };
el('builderEquityInput').oninput = e => { state.builderEquitySar = e.target.value; saveState(); };
el('builderDebtInput').oninput = e => { state.builderDebtSar = e.target.value; saveState(); };
el('builderFixedInput').oninput = e => { state.builderFixedSar = e.target.value; saveState(); };

el('applyBaseBtn').onclick = () => {
  const built = buildZakatBaseHalalas(state.builderEquitySar, state.builderDebtSar, state.builderFixedSar, state.netProfitSar);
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

el('whtAmountInput').oninput = e => { state.whtAmountSar = e.target.value; saveState(); render(); };
for (const btn of document.querySelectorAll('[data-wht-preset]')) {
  btn.onclick = () => {
    state.whtAmountSar = btn.dataset.whtPreset;
    el('whtAmountInput').value = state.whtAmountSar;
    saveState();
    render();
  };
}
el('whtCategorySelect').onchange = e => { state.whtCategory = e.target.value; saveState(); render(); };
el('whtPaymentDateInput').onchange = e => { state.whtPaymentDate = e.target.value || DEFAULT_STATE.whtPaymentDate; saveState(); render(); };
el('whtTreatyToggleBtn').onclick = () => {
  state.whtTreatyEnabled = !state.whtTreatyEnabled;
  el('whtTreatyToggleBtn').setAttribute('aria-pressed', String(state.whtTreatyEnabled));
  saveState();
  render();
};
el('whtTreatyRateSelect').onchange = e => { state.whtTreatyRate = Number(e.target.value); saveState(); render(); };

el('shareBtn').onclick = async () => {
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

el('copySummaryBtn').onclick = () => copyTextSafe(buildSummaryText(), messages[getLangCode()].copiedSummary);

el('exportCsvBtn').onclick = () => {
  const t = messages[getLangCode()];
  let rows;
  if (state.mode === 'wht') {
    const r = calculateWht(state);
    rows = [
      ['Mode', 'Direction', 'Category', 'Rate %', 'Gross (SAR)', 'WHT (SAR)', 'Net (SAR)', 'ZATCA Due Date'],
      ['WHT Art. 68', r.dir, r.category, r.ratePct, (r.grossHalalas / 100).toFixed(2), (r.whtHalalas / 100).toFixed(2), (r.netHalalas / 100).toFixed(2), r.deadlineIso]
    ];
  } else {
    const r = calculateZakatCit(state);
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
  if (typeof window.print === 'function') window.print();
};

el('loadSampleBtn').onclick = () => {
  const prev = { ...state };
  Object.assign(state, DEFAULT_STATE);
  syncInputsFromState();
  saveState();
  render();
  showToast(messages[getLangCode()].sampleLoaded, 3200, () => {
    Object.assign(state, prev);
    syncInputsFromState();
    saveState();
    render();
  });
};

el('resetBtn').onclick = () => {
  const prev = { ...state };
  state.netProfitSar = '0';
  state.zakatBaseSar = '0';
  state.whtAmountSar = '0';
  state.rhqExempt = false;
  state.whtTreatyEnabled = false;
  syncInputsFromState();
  saveState();
  render();
  showToast(messages[getLangCode()].resetDone, 3200, () => {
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
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
