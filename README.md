# Saudi Zakat vs CIT & WHT (`sa-zakat-cit`)

An offline-first, single-file-capable calculator for **Saudi Arabia (ZATCA)** mixed-ownership **Zakat (2.5%) vs Corporate Income Tax (CIT 20%)** and **Article 68 Withholding Tax (5% / 15% / 20%)**.

- **Applicable Region**: Saudi Arabia (`SA`) — ZATCA 2025–2026 rules
- **Languages**: Bilingual `English` & `العربية` (with full RTL layout and automatic fallback to `en`)
- **Privacy**: 100% local integer-halala calculations (`1 SAR = 100 halalas`); zero uploads, zero external runtime dependencies.

## Features

1. **Mixed-Ownership Zakat vs CIT (`2.5%` vs `20%`)**:
   - Interactive Saudi/GCC vs Foreign ownership split (`0%–100%` slider + quick presets `100% SA/GCC`, `75/25`, `60/40`, `50/50`, `100% Foreign`).
   - Exact proportional halala split: Saudi/GCC share of the Zakat Base taxed at `2.5%` (Hijri 354-day standard, or proportional Gregorian `365/354` and custom `Date.UTC` fiscal periods); non-Saudi share of Adjusted Net Profit taxed at `20%` CIT.
   - Collapsible **Zakat Base Builder** (Equity + Long-Term Debt − Net Fixed Assets, with ZATCA net-profit floor check) and **RHQ 0% CIT Incentive** toggle.
   - Side-by-side comparison showing `100% Saudi/GCC` vs `Current Mix` vs `100% Foreign` on the same base & profit.
2. **Withholding Tax (`5% / 15% / 20%`, Art. 68)**:
   - Supports both **Gross Contract → Deduct WHT** and **Net Target → Gross-up** calculations with zero-drift halala conservation.
   - Covers statutory ZATCA categories (5% technical/consulting, rent, dividends, freight; 15% royalties, head office/related party, misc.; 20% management fees) plus collapsible Double Taxation Treaty override.
   - Computes exact **ZATCA monthly filing deadline** (10th day of the following month via `Date.UTC()`).
3. **Export, Share & Print**:
   - One-tap share summary with `#fragment` state URL, clipboard breakdown copy, UTF-8 BOM formula-guarded CSV export, and clean A4 print layout.
   - Reset & Load Sample actions backed by top-layer `popover="manual"` Undo toast.

## Public Directory

Listed in [TaiOne Web Apps](https://peterkuo.github.io/webApps/) (marked `data-region="SA"`).

## Development

Use Node.js 22.15+ or 24+ and Git from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node ../webapp-kit/tools/stability-lint.mjs sa-zakat-cit --strict
node ../webapp-kit/tools/stability-smoke.mjs sa-zakat-cit
```

## Author and License

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
