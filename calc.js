'use strict';

// Saudi Arabia (ZATCA) Zakat (2.5% Hijri / proportional Gregorian) vs
// Corporate Income Tax (CIT 20%) for mixed Saudi/GCC & Foreign ownership +
// Article 68 Withholding Tax (WHT 5% / 15% / 20%).
// All monetary amounts are computed in integer halalas (1 SAR = 100 halalas)
// to prevent floating-point drift.

const LAW_META = Object.freeze({
  region: 'SA',
  taxYear: '2025-2026',
  effectiveFrom: '2024-01-01',
  reviewDue: '2027-01-01',
  authority: 'ZATCA (Zakat, Tax and Customs Authority)',
  officialUrl: 'https://zatca.gov.sa/'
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

function parseIsoUtc(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const ms = Date.UTC(y, mo, d);
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo || dt.getUTCDate() !== d) return null;
  return { y, mo, d, ms };
}

function formatUtcIso(ms) {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isLawReviewDue(nowMs = Date.now()) {
  const due = parseIsoUtc(LAW_META.reviewDue);
  if (!due) return false;
  return Number.isFinite(nowMs) && nowMs >= due.ms;
}

// Inclusive day count using Date.UTC() so DST never shifts days by +/-1.
function diffDaysUtc(startIso, endIso, fallback = GREGORIAN_YEAR_DAYS) {
  const s = parseIsoUtc(startIso);
  const e = parseIsoUtc(endIso);
  if (!s || !e || e.ms < s.ms) return fallback;
  const days = Math.round((e.ms - s.ms) / 86_400_000) + 1;
  return Math.min(730, Math.max(1, days));
}

// ZATCA Art. 68: WHT return & payment due by the 10th day of the month following payment.
function whtDeadlineUtc(paymentDateIso) {
  const parsed = parseIsoUtc(paymentDateIso);
  if (!parsed) return '2026-04-10';
  const deadlineMs = Date.UTC(parsed.y, parsed.mo + 1, 10);
  return formatUtcIso(deadlineMs);
}

function parseSarToHalalas(raw, fallbackHalalas = 0, allowNegative = false) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return fallbackHalalas;
    const h = Math.round(raw * HALALAS_PER_SAR);
    const min = allowNegative ? -MAX_HALALAS : 0;
    return Math.min(MAX_HALALAS, Math.max(min, h));
  }
  const clean = String(raw ?? '').replace(/[\s,_'\u066C]/g, '').replace(/\u066B/g, '.');
  if (!clean) return 0;
  const n = Number(clean);
  if (!Number.isFinite(n)) return fallbackHalalas;
  const h = Math.round(n * HALALAS_PER_SAR);
  const min = allowNegative ? -MAX_HALALAS : 0;
  return Math.min(MAX_HALALAS, Math.max(min, h));
}

function clampPct(raw, fallback = 60) {
  const n = Number(String(raw ?? '').replace(/,/g, '.'));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(100, Math.max(0, Math.round(n * 10) / 10));
}

function buildZakatBaseHalalas(equitySar, debtSar, fixedAssetsSar, netProfitSar) {
  const equity = parseSarToHalalas(equitySar, 0, false);
  const debt = parseSarToHalalas(debtSar, 0, false);
  const fixed = parseSarToHalalas(fixedAssetsSar, 0, false);
  const profit = parseSarToHalalas(netProfitSar, 0, true);
  const rawBase = Math.max(0, equity + debt - fixed);
  const floor = Math.max(0, profit);
  const effectiveBase = Math.max(rawBase, floor);
  return {
    equityHalalas: equity,
    debtHalalas: debt,
    fixedHalalas: fixed,
    rawBaseHalalas: rawBase,
    floorHalalas: floor,
    floorApplied: floor > rawBase,
    effectiveBaseHalalas: effectiveBase
  };
}

function resolveFiscalDays(calendarMode, periodStart, periodEnd) {
  if (calendarMode === 'gregorian') return GREGORIAN_YEAR_DAYS;
  if (calendarMode === 'custom') return diffDaysUtc(periodStart, periodEnd, GREGORIAN_YEAR_DAYS);
  return HIJRI_YEAR_DAYS;
}

function calculateZakatCit(input = {}) {
  const saudiPct = clampPct(input.saudiPct, DEFAULT_STATE.saudiPct);
  const foreignPct = Math.round((100 - saudiPct) * 10) / 10;
  const saudiBps = Math.round(saudiPct * 100); // out of 10,000
  const foreignBps = 10000 - saudiBps;

  const netProfitHalalas = parseSarToHalalas(input.netProfitSar, 0, true);
  const zakatBaseHalalas = parseSarToHalalas(input.zakatBaseSar, 0, false);
  const calendarMode = ['hijri', 'gregorian', 'custom'].includes(input.calendarMode)
    ? input.calendarMode : 'hijri';
  const days = resolveFiscalDays(calendarMode, input.periodStart, input.periodEnd);
  const rhqExempt = Boolean(input.rhqExempt);

  // Split bases and profits using complementary basis points so parts sum identically to whole.
  const saudiZakatBaseHalalas = Math.round((zakatBaseHalalas * saudiBps) / 10000);
  const foreignZakatBaseHalalas = zakatBaseHalalas - saudiZakatBaseHalalas;

  const foreignProfitHalalas = Math.round((netProfitHalalas * foreignBps) / 10000);
  const saudiProfitHalalas = netProfitHalalas - foreignProfitHalalas;

  // Zakat: 2.5% * (days / 354) on positive Saudi/GCC share of Zakat base.
  const effectiveZakatRatePct = (2.5 * days) / HIJRI_YEAR_DAYS;
  const zakatDueHalalas = saudiZakatBaseHalalas > 0
    ? Math.round((saudiZakatBaseHalalas * 25 * days) / (1000 * HIJRI_YEAR_DAYS))
    : 0;

  // CIT: 20% (or 0% if RHQ incentive applies) on positive Foreign share of Adjusted Net Profit.
  const effectiveCitRatePct = rhqExempt ? 0 : CIT_RATE_PCT;
  const citDueHalalas = foreignProfitHalalas > 0
    ? Math.round((foreignProfitHalalas * effectiveCitRatePct) / 100)
    : 0;

  const totalDueHalalas = zakatDueHalalas + citDueHalalas;
  const effectiveBurdenPct = netProfitHalalas > 0
    ? (totalDueHalalas / netProfitHalalas) * 100
    : 0;

  // 100% Saudi vs 100% Foreign pure scenarios for instant side-by-side insight.
  const fullSaudiZakatHalalas = zakatBaseHalalas > 0
    ? Math.round((zakatBaseHalalas * 25 * days) / (1000 * HIJRI_YEAR_DAYS))
    : 0;
  const fullForeignCitHalalas = netProfitHalalas > 0
    ? Math.round((netProfitHalalas * effectiveCitRatePct) / 100)
    : 0;

  return {
    saudiPct,
    foreignPct,
    calendarMode,
    days,
    rhqExempt,
    netProfitHalalas,
    zakatBaseHalalas,
    saudiZakatBaseHalalas,
    foreignZakatBaseHalalas,
    saudiProfitHalalas,
    foreignProfitHalalas,
    effectiveZakatRatePct,
    effectiveCitRatePct,
    zakatDueHalalas,
    citDueHalalas,
    totalDueHalalas,
    effectiveBurdenPct,
    fullSaudiZakatHalalas,
    fullForeignCitHalalas
  };
}

function getWhtCategoryRate(categoryId) {
  const found = WHT_CATEGORIES.find(c => c.id === categoryId);
  return found ? found.rate : 5;
}

function calculateWht(input = {}) {
  const category = WHT_CATEGORIES.some(c => c.id === input.whtCategory)
    ? input.whtCategory : 'consulting';
  const statutoryRatePct = getWhtCategoryRate(category);
  const treatyEnabled = Boolean(input.whtTreatyEnabled);
  const treatyRate = WHT_TREATY_RATES.includes(Number(input.whtTreatyRate))
    ? Number(input.whtTreatyRate) : 5;
  const ratePct = treatyEnabled ? treatyRate : statutoryRatePct;
  const dir = input.whtDir === 'net' ? 'net' : 'gross';
  const amountHalalas = parseSarToHalalas(input.whtAmountSar, 0, false);

  let grossHalalas = 0;
  let whtHalalas = 0;
  let netHalalas = 0;

  if (dir === 'gross') {
    grossHalalas = amountHalalas;
    whtHalalas = Math.round((grossHalalas * ratePct) / 100);
    netHalalas = grossHalalas - whtHalalas;
  } else {
    netHalalas = amountHalalas;
    grossHalalas = ratePct < 100
      ? Math.round((netHalalas * 100) / (100 - ratePct))
      : netHalalas;
    whtHalalas = grossHalalas - netHalalas;
  }

  const deadlineIso = whtDeadlineUtc(input.whtPaymentDate);

  return {
    category,
    statutoryRatePct,
    treatyEnabled,
    ratePct,
    dir,
    grossHalalas,
    whtHalalas,
    netHalalas,
    deadlineIso
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replaceAll('"', '""')}"`;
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
    p.set('sp', String(clampPct(s.saudiPct, 60)));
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
  if (p.has('sp')) patch.saudiPct = clampPct(p.get('sp'), DEFAULT_STATE.saudiPct);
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

if (typeof module !== 'undefined') {
  module.exports = {
    LAW_META,
    MAX_SAR,
    HALALAS_PER_SAR,
    HIJRI_YEAR_DAYS,
    GREGORIAN_YEAR_DAYS,
    CIT_RATE_PCT,
    WHT_RATES,
    WHT_TREATY_RATES,
    WHT_CATEGORIES,
    DEFAULT_STATE,
    parseIsoUtc,
    formatUtcIso,
    isLawReviewDue,
    diffDaysUtc,
    whtDeadlineUtc,
    parseSarToHalalas,
    clampPct,
    buildZakatBaseHalalas,
    resolveFiscalDays,
    calculateZakatCit,
    getWhtCategoryRate,
    calculateWht,
    escapeCsvCell,
    encodeStateHash,
    decodeStateHash
  };
}
