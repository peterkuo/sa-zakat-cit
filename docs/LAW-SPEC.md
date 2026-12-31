# LAW-SPEC: Saudi Arabia 2026 Zakat (2.5% / 2.5777%) & Corporate Income Tax (20%) (`sa-zakat-cit`)

## 1. Metadata & Effective Window
- **App Slug**: `sa-zakat-cit`
- **Jurisdiction**: Saudi Arabia (SA — Zakat, Tax and Customs Authority / ZATCA)
- **Statute / Scheme**: Saudi Income Tax Law (Royal Decree M/1 — 20% CIT on Non-Saudi/Non-GCC Share of Adjusted Net Profit) & Zakat Implementing Regulations (MR 1007 / 2024–2026 — 2.5% Hijri / 2.5777% Gregorian Zakat on Saudi/GCC Share of Zakat Base; 120-Day Filing Window)
- **Active Law Window**: `2026-01-01` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: SAR (ر.س); rounded half-up to 2 decimal places (`r2`).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | ZATCA (zatca.gov.sa) | Zakat Implementing Regulations (MR 1007 — 2.5% Hijri / 2.5777% Gregorian Rate on Saudi/GCC Share; 120-Day Filing) | https://zatca.gov.sa/en/RulesRegulations/Taxes/Pages/Zakat.aspx |
| S2 | ZATCA (zatca.gov.sa) | Corporate Income Tax Law (20% Flat Rate on Non-Saudi/Non-GCC Share of Adjusted Net Profit; 25% Annual Loss Carryforward Cap) | https://zatca.gov.sa/en/RulesRegulations/Taxes/Pages/IncomeTax.aspx |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `saudiGccOwnershipPct` | number | `0..100` | `50` | Percentage owned by Saudi/GCC nationals (subject to Zakat); remainder (`100 - pct`) subject to `20%` CIT. |
| `zakatBaseSar` | number | `>= 0` | `1000000` | Computed Zakat base in SAR. |
| `adjustedNetProfitSar` | number | `any` | `1000000` | Adjusted taxable net profit in SAR (`<= 0` -> `SAR 0` CIT). |
| `fiscalYearType` | enum | `hijri` \| `gregorian` | `hijri` | `hijri` = `2.5%`; `gregorian` (365 days) = `2.5777%` (`2.5% × 365 / 354`). |

### 3.2 Core Statutory Rules (2026)
1. **Zakat**: **`2.5%`** (Hijri) or **`2.5777%`** (Gregorian 365-day year) on `zakatBase × (saudiGccOwnershipPct / 100)`.
2. **Corporate Income Tax (CIT)**: **`20%`** on `max(0, adjustedNetProfit) × ((100 - saudiGccOwnershipPct) / 100)`.
3. **Mixed Ownership**: Zakat and CIT apply proportionally to each shareholder group's ownership percentage.
4. **Filing Deadline**: Within **`120 days`** after fiscal year end.

### 3.3 Exact Calculation Algorithm
```text
zakatRate = (fiscalYearType == 'gregorian') ? (0.025 * 365 / 354) : 0.025
zakatSar = round2(max(0, zakatBaseSar) * (saudiGccOwnershipPct / 100) * zakatRate)
citSar = round2(max(0, adjustedNetProfitSar) * ((100 - saudiGccOwnershipPct) / 100) * 0.20)
totalDueSar = round2(zakatSar + citSar)
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (100% Saudi, Hijri Zakat base SAR 1,000,000 -> Zakat SAR 25,000.00, CIT SAR 0.00)**: `saudiGccOwnershipPct=100, zakatBaseSar=1000000, fiscalYearType=hijri, zakatSar=25000, citSar=0` (S1).
2. **Case 2 (100% Foreign, adjusted net profit SAR 1,000,000 -> CIT 20% = SAR 200,000.00, Zakat SAR 0.00)**: `saudiGccOwnershipPct=0, adjustedNetProfitSar=1000000, zakatSar=0, citSar=200000` (S2).
3. **Case 3 (50% Saudi / 50% Foreign JV, Hijri base SAR 1M, profit SAR 1M -> Zakat SAR 12,500 + CIT SAR 100,000 = SAR 112,500.00)**: `saudiGccOwnershipPct=50, zakatBaseSar=1000000, adjustedNetProfitSar=1000000, fiscalYearType=hijri, zakatSar=12500, citSar=100000, totalDueSar=112500` (S1, S2).
4. **Case 4 (100% Saudi, Gregorian 365-day base SAR 1,000,000 -> 2.5% × 365/354 = SAR 25,776.84)**: `saudiGccOwnershipPct=100, zakatBaseSar=1000000, fiscalYearType=gregorian, zakatSar=25776.84` (S1).
5. **Case 5 (100% Foreign with tax loss SAR -200,000 -> CIT SAR 0.00)**: `saudiGccOwnershipPct=0, adjustedNetProfitSar=-200000, citSar=0` (S2).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Independent R0 audit confirmed 2026 Zakat (2.5% Hijri / exact 2.5% × 365/354 Gregorian = SAR 25,776.84 on 1M) and 20% CIT match all 5 spot checks. | S1, S2 |
