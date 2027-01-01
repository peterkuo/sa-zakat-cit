'use strict';

// Single-engine thin adapter backed by CalculatorKit + CalculatorDescriptor.
// Source of truth: tools/calculator-kit/descriptor.json -> calc-descriptor.js + calc-kit.js.
// Zero duplicated statutory formulas live in this file; all calculations run on the BigInt DAG engine.

(function (root) {
  const CK = (typeof module !== 'undefined' && module.exports)
    ? require('./calc-kit.js')
    : root.CalculatorKit;
  const DESC = (typeof module !== 'undefined' && module.exports)
    ? require('./calc-descriptor.js')
    : root.CalculatorDescriptor;

  if (!CK || !DESC) {
    throw new Error('sa-zakat-cit: calc-kit.js and calc-descriptor.js must be loaded before calc.js');
  }

  const engine = CK.createCalculatorEngine(DESC);

  const LAW_META = Object.freeze({
    region: DESC.LAW_META.region,
    taxYear: DESC.LAW_META.taxYear,
    effectiveFrom: DESC.LAW_META.effectiveFrom,
    reviewDue: DESC.LAW_META.reviewDue,
    authority: DESC.LAW_META.authority,
    officialUrl: DESC.LAW_META.officialUrl,
    timeZone: DESC.LAW_META.timeZone
  });

  const STORAGE_KEYS = Object.freeze({
    legacyState: 'sa-zakat-cit.state',
    stateV2: 'sa-zakat-cit.state.v2',
    lang: 'sa-zakat-cit.language'
  });

  const MAX_SAR = 10_000_000_000;
  const HALALAS_PER_SAR = 100;
  const MAX_HALALAS = MAX_SAR * HALALAS_PER_SAR;
  const HIJRI_YEAR_DAYS = 354;
  const GREGORIAN_YEAR_DAYS = 365;
  const CIT_RATE_PCT = 20;
  const WHT_RATES = Object.freeze([5, 15, 20]);
  const WHT_TREATY_RATES = Object.freeze([0, 5, 7, 10]);

  const WHT_CATEGORIES = Object.freeze([
    { id: 'consulting', rate: 5 },
    { id: 'rent', rate: 5 },
    { id: 'dividends', rate: 5 },
    { id: 'freight', rate: 5 },
    { id: 'royalties', rate: 15 },
    { id: 'headOffice', rate: 15 },
    { id: 'misc', rate: 15 },
    { id: 'management', rate: 20 }
  ]);

  const DEFAULT_STATE = Object.freeze({
    mode: 'zakatCit',
    saudiPct: 60,
    netProfitSar: '1200000',
    zakatBaseSar: '2500000',
    calendarMode: 'hijri',
    periodStart: '2025-01-01',
    periodEnd: '2025-12-31',
    rhqExempt: false,
    builderEquitySar: '2200000',
    builderDebtSar: '800000',
    builderFixedSar: '500000',
    whtAmountSar: '100000',
    whtDir: 'gross',
    whtCategory: 'consulting',
    whtPaymentDate: '2026-03-15',
    whtTreatyEnabled: false,
    whtTreatyRate: 5
  });

  const DEFAULT_EVAL_DATE = LAW_META.effectiveFrom;

  function toNumSafe(v, fallback = 0) {
    if (typeof v === 'bigint') {
      const n = Number(v);
      return Number.isSafeInteger(n) ? n : fallback;
    }
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  // Convert unambiguous Arabic-Indic digits & decimal/group marks to ASCII before strict parsing.
  function normalizeNumberInput(raw) {
    if (raw === undefined || raw === null) return '';
    return String(raw)
      .trim()
      .replace(/[\u0660-\u0669]/g, ch => String(ch.charCodeAt(0) - 0x0660))
      .replace(/\u066C/g, ',')
      .replace(/\u066B/g, '.');
  }

  function parseIsoUtc(iso) {
    const res = CK.parseStrictIsoDate(typeof iso === 'string' ? iso.trim() : '');
    if (res.status !== 'ok') return null;
    const { year: y, month, day: d } = res.value;
    const mo = month - 1;
    return { y, mo, d, ms: Date.UTC(y, mo, d) };
  }

  function formatUtcIso(ms) {
    const dt = new Date(ms);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dt.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // R130: Show review banner when system date >= reviewDue (keeps calculation open).
  function isLawReviewDue(nowMs = Date.now()) {
    const due = parseIsoUtc(LAW_META.reviewDue);
    if (!due) return false;
    return Number.isFinite(nowMs) && nowMs >= due.ms;
  }

  // Inclusive day count using CalculatorKit UTC date span (DST-immune).
  function diffDaysUtc(startIso, endIso, fallback = GREGORIAN_YEAR_DAYS) {
    const span = CK.computeDateSpan(startIso, endIso, { includeStart: true, includeEnd: true });
    if (span.status !== 'ok') return fallback;
    const days = toNumSafe(span.value.activeDays, 0);
    if (days < 1 || days > 730) return fallback === null ? null : Math.min(730, Math.max(1, days));
    return days;
  }

  // ZATCA Art. 68: WHT return & payment due by the 10th day of the month following payment (Date.UTC).
  function whtDeadlineUtc(paymentDateIso, strict = false) {
    const parsed = parseIsoUtc(paymentDateIso);
    if (!parsed) return strict ? null : '2026-04-10';
    return formatUtcIso(Date.UTC(parsed.y, parsed.mo + 1, 10));
  }

  function parseSarToHalalas(raw, fallbackHalalas = 0, allowNegative = false) {
    const norm = normalizeNumberInput(raw);
    if (!norm) return 0;
    const parsed = CK.parseStrictInputNumber(norm, {
      digits: 2,
      decimal: '.',
      group: ',',
      allowGrouping: true,
      signed: allowNegative,
      min: allowNegative ? BigInt(-MAX_HALALAS) : 0n,
      max: BigInt(MAX_HALALAS)
    });
    if (parsed.status !== 'ok') return fallbackHalalas;
    return toNumSafe(parsed.value, fallbackHalalas);
  }

  function clampPct(raw, fallback = 60) {
    const norm = normalizeNumberInput(raw);
    if (!norm) return fallback;
    const n = Number(norm.replace(/,/g, '.'));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(100, Math.max(0, Math.round(n * 10) / 10));
  }

  function getWhtCategoryRate(categoryId) {
    const found = WHT_CATEGORIES.find(c => c.id === categoryId);
    return found ? found.rate : 5;
  }

  function resolveFiscalDays(calendarMode, periodStart, periodEnd) {
    if (calendarMode === 'gregorian') return GREGORIAN_YEAR_DAYS;
    if (calendarMode === 'custom') return diffDaysUtc(periodStart, periodEnd, GREGORIAN_YEAR_DAYS);
    return HIJRI_YEAR_DAYS;
  }

  function toEngineInput(input = {}, activeModeOnly = false) {
    const mode = input.mode === 'wht' ? 'wht' : 'zakatCit';
    const isWht = mode === 'wht';
    const useZakat = !activeModeOnly || !isWht;
    const useWht = !activeModeOnly || isWht;

    return {
      mode,
      saudiPct: useZakat ? normalizeNumberInput(input.saudiPct ?? DEFAULT_STATE.saudiPct) : String(DEFAULT_STATE.saudiPct),
      netProfitSar: useZakat ? normalizeNumberInput(input.netProfitSar ?? DEFAULT_STATE.netProfitSar) : String(DEFAULT_STATE.netProfitSar),
      zakatBaseSar: useZakat ? normalizeNumberInput(input.zakatBaseSar ?? DEFAULT_STATE.zakatBaseSar) : String(DEFAULT_STATE.zakatBaseSar),
      calendarMode: useZakat ? String(input.calendarMode ?? DEFAULT_STATE.calendarMode) : DEFAULT_STATE.calendarMode,
      periodStart: useZakat ? String(input.periodStart ?? DEFAULT_STATE.periodStart).trim() : DEFAULT_STATE.periodStart,
      periodEnd: useZakat ? String(input.periodEnd ?? DEFAULT_STATE.periodEnd).trim() : DEFAULT_STATE.periodEnd,
      rhqExempt: Boolean(input.rhqExempt),
      builderEquitySar: normalizeNumberInput(input.builderEquitySar ?? DEFAULT_STATE.builderEquitySar),
      builderDebtSar: normalizeNumberInput(input.builderDebtSar ?? DEFAULT_STATE.builderDebtSar),
      builderFixedSar: normalizeNumberInput(input.builderFixedSar ?? DEFAULT_STATE.builderFixedSar),
      whtAmountSar: useWht ? normalizeNumberInput(input.whtAmountSar ?? DEFAULT_STATE.whtAmountSar) : String(DEFAULT_STATE.whtAmountSar),
      whtDir: useWht ? String(input.whtDir ?? DEFAULT_STATE.whtDir) : DEFAULT_STATE.whtDir,
      whtCategory: useWht ? String(input.whtCategory ?? DEFAULT_STATE.whtCategory) : DEFAULT_STATE.whtCategory,
      whtTreatyEnabled: Boolean(input.whtTreatyEnabled),
      whtTreatyRate: String(input.whtTreatyRate ?? DEFAULT_STATE.whtTreatyRate),
      whtPaymentDate: useWht ? String(input.whtPaymentDate ?? DEFAULT_STATE.whtPaymentDate).trim() : DEFAULT_STATE.whtPaymentDate
    };
  }

  function evaluateState(input = {}, options = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return { ok: false, status: 'invalid', errorField: 'saudiPct', reason: 'invalid-input', outputs: null, snapshot: null };
    }
    const evalInput = toEngineInput(input, Boolean(options.activeModeOnly));
    const evalDate = options.evaluationDate !== undefined ? options.evaluationDate : DEFAULT_EVAL_DATE;
    const res = engine.evaluate(evalInput, { evaluationDate: evalDate });

    if (!res || !res.actionsAllowed) {
      return {
        ok: false,
        status: res?.status || 'invalid',
        errorField: res?.errorField || null,
        reason: res?.reason || 'validation-error',
        outputs: null,
        snapshot: null
      };
    }

    const o = res.snapshot.outputs;
    const deadlineIso = whtDeadlineUtc(evalInput.whtPaymentDate, true);
    if (!deadlineIso) {
      return {
        ok: false,
        status: 'invalid',
        errorField: 'whtPaymentDate',
        reason: 'invalid-date',
        outputs: null,
        snapshot: null
      };
    }

    return {
      ok: true,
      status: 'ok',
      errorField: null,
      reason: null,
      ruleSetId: res.snapshot.ruleSetId,
      evaluationDate: res.snapshot.evaluationDate,
      snapshot: res.snapshot,
      outputs: o,
      zakatCit: {
        ok: true,
        saudiPct: toNumSafe(o.saudiPctTenths) / 10,
        foreignPct: toNumSafe(o.foreignPctTenths) / 10,
        calendarMode: evalInput.calendarMode,
        days: toNumSafe(o.fiscalDays),
        rhqExempt: evalInput.rhqExempt,
        netProfitHalalas: toNumSafe(CK.parseStrictInputNumber(evalInput.netProfitSar, { digits: 2, decimal: '.', group: ',', allowGrouping: true, signed: true }).value),
        zakatBaseHalalas: toNumSafe(CK.parseStrictInputNumber(evalInput.zakatBaseSar, { digits: 2, decimal: '.', group: ',', allowGrouping: true, signed: false }).value),
        saudiZakatBaseHalalas: toNumSafe(o.saudiZakatBaseHalalas),
        foreignZakatBaseHalalas: toNumSafe(o.foreignZakatBaseHalalas),
        saudiProfitHalalas: toNumSafe(o.saudiProfitHalalas),
        foreignProfitHalalas: toNumSafe(o.foreignProfitHalalas),
        effectiveZakatRatePct: (2.5 * toNumSafe(o.fiscalDays)) / HIJRI_YEAR_DAYS,
        zakatRateMilliPct: toNumSafe(o.zakatRateMilliPct),
        effectiveCitRatePct: toNumSafe(o.effectiveCitRatePct),
        zakatDueHalalas: toNumSafe(o.zakatDueHalalas),
        citDueHalalas: toNumSafe(o.citDueHalalas),
        totalDueHalalas: toNumSafe(o.totalDueHalalas),
        effectiveBurdenBps: toNumSafe(o.effectiveBurdenBps),
        effectiveBurdenPct: toNumSafe(o.effectiveBurdenBps) / 100,
        fullSaudiZakatHalalas: toNumSafe(o.fullSaudiZakatHalalas),
        fullForeignCitHalalas: toNumSafe(o.fullForeignCitHalalas),
        ownershipCompare: o.ownershipCompare
      },
      wht: {
        ok: true,
        category: evalInput.whtCategory,
        statutoryRatePct: toNumSafe(o.whtStatutoryRatePct),
        treatyEnabled: evalInput.whtTreatyEnabled,
        ratePct: toNumSafe(o.whtRatePct),
        dir: evalInput.whtDir === 'net' ? 'net' : 'gross',
        grossHalalas: toNumSafe(o.whtGrossHalalas),
        whtHalalas: toNumSafe(o.whtDueHalalas),
        netHalalas: toNumSafe(o.whtNetHalalas),
        deadlineIso
      }
    };
  }

  function calculateZakatCit(input = {}) {
    const merged = { ...DEFAULT_STATE, ...input, mode: 'zakatCit' };
    const ev = evaluateState(merged, { activeModeOnly: true });
    if (!ev.ok) {
      return { ok: false, status: ev.status, errorField: ev.errorField, reason: ev.reason };
    }
    return ev.zakatCit;
  }

  function calculateWht(input = {}) {
    const merged = { ...DEFAULT_STATE, ...input, mode: 'wht' };
    const ev = evaluateState(merged, { activeModeOnly: true });
    if (!ev.ok) {
      return { ok: false, status: ev.status, errorField: ev.errorField, reason: ev.reason };
    }
    return ev.wht;
  }

  function buildZakatBaseHalalas(equitySar, debtSar, fixedAssetsSar, netProfitSar) {
    const fields = [
      ['builderEquitySar', equitySar, false],
      ['builderDebtSar', debtSar, false],
      ['builderFixedSar', fixedAssetsSar, false],
      ['netProfitSar', netProfitSar, true]
    ];
    const parsed = {};
    for (const [id, raw, signed] of fields) {
      const norm = normalizeNumberInput(raw);
      const val = norm === '' && !signed
        ? { status: 'ok', value: 0n }
        : CK.parseStrictInputNumber(norm, {
          digits: 2,
          decimal: '.',
          group: ',',
          allowGrouping: true,
          signed,
          min: signed ? BigInt(-MAX_HALALAS) : 0n,
          max: BigInt(MAX_HALALAS)
        });
      if (val.status !== 'ok') {
        return { ok: false, errorField: id, reason: val.reason || 'invalid' };
      }
      parsed[id] = val.value;
    }
    const ev = engine.evaluate({
      ...toEngineInput(DEFAULT_STATE, false),
      builderEquitySar: normalizeNumberInput(equitySar) || '0',
      builderDebtSar: normalizeNumberInput(debtSar) || '0',
      builderFixedSar: normalizeNumberInput(fixedAssetsSar) || '0',
      netProfitSar: normalizeNumberInput(netProfitSar)
    }, { evaluationDate: DEFAULT_EVAL_DATE });
    if (!ev.actionsAllowed || ev.outputs.builderEffectiveBaseHalalas?.status !== 'ok') {
      return { ok: false, errorField: ev.errorField || 'builderEquitySar', reason: ev.reason || 'invalid' };
    }
    const o = ev.snapshot.outputs;
    return {
      ok: true,
      equityHalalas: toNumSafe(parsed.builderEquitySar),
      debtHalalas: toNumSafe(parsed.builderDebtSar),
      fixedHalalas: toNumSafe(parsed.builderFixedSar),
      rawBaseHalalas: toNumSafe(o.builderRawBaseHalalas),
      floorHalalas: toNumSafe(o.builderFloorHalalas),
      floorApplied: Boolean(o.builderFloorApplied),
      effectiveBaseHalalas: toNumSafe(o.builderEffectiveBaseHalalas)
    };
  }

  function escapeCsvCell(value) {
    const guarded = CK.formatCsvCell({ kind: 'text', value: String(value ?? '') });
    const unquoted = guarded.startsWith('"') && guarded.endsWith('"')
      ? guarded.slice(1, -1).replaceAll('""', '"')
      : guarded;
    return `"${unquoted.replaceAll('"', '""')}"`;
  }

  function encodeStateHash(state) {
    const s = state || DEFAULT_STATE;
    const p = new URLSearchParams();
    p.set('m', s.mode === 'wht' ? 'wht' : 'zakatCit');
    if (s.mode === 'wht') {
      p.set('wa', String(s.whtAmountSar ?? DEFAULT_STATE.whtAmountSar));
      p.set('wd', s.whtDir === 'net' ? 'net' : 'gross');
      p.set('wc', String(s.whtCategory ?? 'consulting'));
      p.set('wp', String(s.whtPaymentDate ?? DEFAULT_STATE.whtPaymentDate));
      if (s.whtTreatyEnabled) {
        p.set('wt', '1');
        p.set('wr', String(s.whtTreatyRate ?? 5));
      }
    } else {
      p.set('sp', String(s.saudiPct ?? DEFAULT_STATE.saudiPct));
      p.set('np', String(s.netProfitSar ?? DEFAULT_STATE.netProfitSar));
      p.set('zb', String(s.zakatBaseSar ?? DEFAULT_STATE.zakatBaseSar));
      p.set('cm', ['hijri', 'gregorian', 'custom'].includes(s.calendarMode) ? s.calendarMode : 'hijri');
      if (s.calendarMode === 'custom') {
        p.set('ps', String(s.periodStart ?? DEFAULT_STATE.periodStart));
        p.set('pe', String(s.periodEnd ?? DEFAULT_STATE.periodEnd));
      }
      if (s.rhqExempt) p.set('rhq', '1');
    }
    return '#' + p.toString();
  }

  function decodeStateHash(hashStr) {
    if (!hashStr || hashStr.length < 2) return null;
    const raw = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;
    if (!raw.includes('=')) return null;
    const p = new URLSearchParams(raw);
    const patch = {};
    if (p.has('m')) patch.mode = p.get('m') === 'wht' ? 'wht' : 'zakatCit';
    if (p.has('sp')) patch.saudiPct = normalizeNumberInput(p.get('sp')).slice(0, 10);
    if (p.has('np')) patch.netProfitSar = String(p.get('np')).slice(0, 20);
    if (p.has('zb')) patch.zakatBaseSar = String(p.get('zb')).slice(0, 20);
    if (p.has('cm') && ['hijri', 'gregorian', 'custom'].includes(p.get('cm'))) patch.calendarMode = p.get('cm');
    if (p.has('ps') && parseIsoUtc(p.get('ps'))) patch.periodStart = p.get('ps');
    if (p.has('pe') && parseIsoUtc(p.get('pe'))) patch.periodEnd = p.get('pe');
    patch.rhqExempt = p.get('rhq') === '1';
    if (p.has('wa')) patch.whtAmountSar = String(p.get('wa')).slice(0, 20);
    if (p.has('wd')) patch.whtDir = p.get('wd') === 'net' ? 'net' : 'gross';
    if (p.has('wc') && WHT_CATEGORIES.some(c => c.id === p.get('wc'))) patch.whtCategory = p.get('wc');
    if (p.has('wp') && parseIsoUtc(p.get('wp'))) patch.whtPaymentDate = p.get('wp');
    patch.whtTreatyEnabled = p.get('wt') === '1';
    if (p.has('wr') && WHT_TREATY_RATES.includes(Number(p.get('wr')))) patch.whtTreatyRate = Number(p.get('wr'));
    return Object.keys(patch).length > 2 ? patch : null;
  }

  function transformV1ToV2(v1) {
    if (!v1 || typeof v1 !== 'object' || Array.isArray(v1)) return null;
    return {
      schemaVersion: 2,
      mode: v1.mode === 'wht' ? 'wht' : 'zakatCit',
      saudiPct: String(v1.saudiPct ?? DEFAULT_STATE.saudiPct),
      netProfitSar: String(v1.netProfitSar ?? DEFAULT_STATE.netProfitSar),
      zakatBaseSar: String(v1.zakatBaseSar ?? DEFAULT_STATE.zakatBaseSar),
      calendarMode: ['hijri', 'gregorian', 'custom'].includes(v1.calendarMode) ? v1.calendarMode : 'hijri',
      periodStart: String(v1.periodStart ?? DEFAULT_STATE.periodStart),
      periodEnd: String(v1.periodEnd ?? DEFAULT_STATE.periodEnd),
      rhqExempt: Boolean(v1.rhqExempt),
      builderEquitySar: String(v1.builderEquitySar ?? DEFAULT_STATE.builderEquitySar),
      builderDebtSar: String(v1.builderDebtSar ?? DEFAULT_STATE.builderDebtSar),
      builderFixedSar: String(v1.builderFixedSar ?? DEFAULT_STATE.builderFixedSar),
      whtAmountSar: String(v1.whtAmountSar ?? DEFAULT_STATE.whtAmountSar),
      whtDir: v1.whtDir === 'net' ? 'net' : 'gross',
      whtCategory: WHT_CATEGORIES.some(c => c.id === v1.whtCategory) ? v1.whtCategory : 'consulting',
      whtPaymentDate: String(v1.whtPaymentDate ?? DEFAULT_STATE.whtPaymentDate),
      whtTreatyEnabled: Boolean(v1.whtTreatyEnabled),
      whtTreatyRate: WHT_TREATY_RATES.includes(Number(v1.whtTreatyRate)) ? Number(v1.whtTreatyRate) : 5
    };
  }

  function projectV2ToV1(v2) {
    if (!v2 || typeof v2 !== 'object') return { lossless: false, v1State: null };
    return {
      lossless: true,
      v1State: {
        mode: v2.mode === 'wht' ? 'wht' : 'zakatCit',
        saudiPct: Number(v2.saudiPct),
        netProfitSar: String(v2.netProfitSar),
        zakatBaseSar: String(v2.zakatBaseSar),
        calendarMode: v2.calendarMode,
        periodStart: String(v2.periodStart),
        periodEnd: String(v2.periodEnd),
        rhqExempt: Boolean(v2.rhqExempt),
        builderEquitySar: String(v2.builderEquitySar),
        builderDebtSar: String(v2.builderDebtSar),
        builderFixedSar: String(v2.builderFixedSar),
        whtAmountSar: String(v2.whtAmountSar),
        whtDir: v2.whtDir,
        whtCategory: v2.whtCategory,
        whtPaymentDate: String(v2.whtPaymentDate),
        whtTreatyEnabled: Boolean(v2.whtTreatyEnabled),
        whtTreatyRate: Number(v2.whtTreatyRate)
      }
    };
  }

  function isValidPersistedV2(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s) || s.schemaVersion !== 2) return false;
    return evaluateState(s, { activeModeOnly: false }).ok === true;
  }

  const exportsObj = {
    LAW_META,
    STORAGE_KEYS,
    MAX_SAR,
    HALALAS_PER_SAR,
    HIJRI_YEAR_DAYS,
    GREGORIAN_YEAR_DAYS,
    CIT_RATE_PCT,
    WHT_RATES,
    WHT_TREATY_RATES,
    WHT_CATEGORIES,
    DEFAULT_STATE,
    normalizeNumberInput,
    parseIsoUtc,
    formatUtcIso,
    isLawReviewDue,
    diffDaysUtc,
    whtDeadlineUtc,
    parseSarToHalalas,
    clampPct,
    buildZakatBaseHalalas,
    resolveFiscalDays,
    evaluateState,
    calculateZakatCit,
    getWhtCategoryRate,
    calculateWht,
    escapeCsvCell,
    encodeStateHash,
    decodeStateHash,
    transformV1ToV2,
    projectV2ToV1,
    isValidPersistedV2
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    Object.assign(root, exportsObj);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
