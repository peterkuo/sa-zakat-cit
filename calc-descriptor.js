'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "sa-zakat-cit",
  "revision": "2.0.0",
  "mode": "production",
  "templates": [
    "A",
    "B",
    "C",
    "E"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "SA",
    "jurisdiction": "SA-ZATCA",
    "taxYear": "2025-2026",
    "effectiveFrom": "2024-01-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-01",
    "authority": "ZATCA (Zakat, Tax and Customs Authority)",
    "officialUrl": "https://zatca.gov.sa/",
    "checkedAt": "2026-12-31",
    "timeZone": "Asia/Riyadh",
    "sources": [
      "S1: ZATCA Zakat Implementing Regulations (MR 1007, 2024-2026 — 2.5% Hijri 354d / proportional actual days / 354 on Saudi/GCC share of Zakat base; 120-day filing)",
      "S2: Saudi Income Tax Law (Royal Decree M/1 — 20% flat CIT on Non-Saudi/Non-GCC share of adjusted net profit; Article 68 WHT 5%/15%/20%)"
    ],
    "exclusions": [
      "Amounts are local estimates only and exclude ZATCA XML filing, loss carryforward caps (25%), and sector-specific exemptions beyond RHQ 0% CIT"
    ],
    "assumptions": [
      "All monetary values computed in integer halalas (1 SAR = 100 halalas) with complementary ownership basis points summing to 10,000 bps and HALF_UP rounding"
    ]
  },
  "ruleSets": [
    {
      "id": "sa-zatca-2024-2026",
      "from": "2024-01-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "sa2026"
    }
  ],
  "format": {
    "currency": "SAR",
    "moneyDigits": 2,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "mode",
      "type": "enum",
      "options": [
        "zakatCit",
        "wht"
      ],
      "default": "zakatCit",
      "privacy": "public",
      "required": true
    },
    {
      "id": "saudiPct",
      "type": "decimal",
      "scale": 1,
      "min": "0",
      "max": "1000",
      "default": "60",
      "allowGrouping": false,
      "slider": true,
      "privacy": "public",
      "required": true
    },
    {
      "id": "netProfitSar",
      "type": "money",
      "signed": true,
      "min": "-1000000000000",
      "max": "1000000000000",
      "default": "1200000",
      "allowGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "zakatBaseSar",
      "type": "money",
      "signed": false,
      "min": "0",
      "max": "1000000000000",
      "default": "2500000",
      "allowGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "calendarMode",
      "type": "enum",
      "options": [
        "hijri",
        "gregorian",
        "custom"
      ],
      "default": "hijri",
      "privacy": "public",
      "required": true
    },
    {
      "id": "periodStart",
      "type": "date",
      "default": "2025-01-01",
      "privacy": "public",
      "required": true
    },
    {
      "id": "periodEnd",
      "type": "date",
      "default": "2025-12-31",
      "privacy": "public",
      "required": true
    },
    {
      "id": "rhqExempt",
      "type": "boolean",
      "default": false,
      "privacy": "public",
      "required": true
    },
    {
      "id": "builderEquitySar",
      "type": "money",
      "signed": false,
      "min": "0",
      "max": "1000000000000",
      "default": "2200000",
      "emptyValue": "0",
      "allowGrouping": true,
      "privacy": "private",
      "required": false
    },
    {
      "id": "builderDebtSar",
      "type": "money",
      "signed": false,
      "min": "0",
      "max": "1000000000000",
      "default": "800000",
      "emptyValue": "0",
      "allowGrouping": true,
      "privacy": "private",
      "required": false
    },
    {
      "id": "builderFixedSar",
      "type": "money",
      "signed": false,
      "min": "0",
      "max": "1000000000000",
      "default": "500000",
      "emptyValue": "0",
      "allowGrouping": true,
      "privacy": "private",
      "required": false
    },
    {
      "id": "whtAmountSar",
      "type": "money",
      "signed": false,
      "min": "0",
      "max": "1000000000000",
      "default": "100000",
      "allowGrouping": true,
      "privacy": "private",
      "required": true
    },
    {
      "id": "whtDir",
      "type": "enum",
      "options": [
        "gross",
        "net"
      ],
      "default": "gross",
      "privacy": "public",
      "required": true
    },
    {
      "id": "whtCategory",
      "type": "enum",
      "options": [
        "consulting",
        "rent",
        "dividends",
        "freight",
        "royalties",
        "headOffice",
        "misc",
        "management"
      ],
      "default": "consulting",
      "privacy": "public",
      "required": true
    },
    {
      "id": "whtTreatyEnabled",
      "type": "boolean",
      "default": false,
      "privacy": "public",
      "required": true
    },
    {
      "id": "whtTreatyRate",
      "type": "enum",
      "options": [
        "0",
        "5",
        "7",
        "10"
      ],
      "default": "5",
      "privacy": "public",
      "required": true
    },
    {
      "id": "whtPaymentDate",
      "type": "date",
      "default": "2026-03-15",
      "privacy": "public",
      "required": true
    }
  ],
  "params": {
    "sa2026": {
      "hijriYearDays": "354",
      "gregorianYearDays": "365",
      "maxCustomDays": "730",
      "citRatePct": "20",
      "zakatBaseRateNum": "25",
      "zakatBaseRateDen": "354000",
      "whtCategoryRates": {
        "consulting": {
          "rate": "5"
        },
        "rent": {
          "rate": "5"
        },
        "dividends": {
          "rate": "5"
        },
        "freight": {
          "rate": "5"
        },
        "royalties": {
          "rate": "15"
        },
        "headOffice": {
          "rate": "15"
        },
        "misc": {
          "rate": "15"
        },
        "management": {
          "rate": "20"
        }
      },
      "whtTreatyRates": {
        "0": {
          "rate": "0"
        },
        "5": {
          "rate": "5"
        },
        "7": {
          "rate": "7"
        },
        "10": {
          "rate": "10"
        }
      }
    }
  },
  "nodes": [
    {
      "id": "saudiPctTenths",
      "op": "round.clamp",
      "args": [
        "$in.saudiPct"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": {
        "int": "1000"
      },
      "errorField": "saudiPct"
    },
    {
      "id": "foreignPctTenths",
      "op": "math.sub",
      "args": [
        {
          "int": "1000"
        },
        "$n.saudiPctTenths"
      ]
    },
    {
      "id": "saudiBps",
      "op": "math.mul",
      "args": [
        "$n.saudiPctTenths",
        {
          "int": "10"
        }
      ]
    },
    {
      "id": "foreignBps",
      "op": "math.sub",
      "args": [
        {
          "int": "10000"
        },
        "$n.saudiBps"
      ]
    },
    {
      "id": "isCalGregorian",
      "op": "logic.eq",
      "args": [
        "$in.calendarMode",
        {
          "literal": "gregorian"
        }
      ]
    },
    {
      "id": "isCalCustom",
      "op": "logic.eq",
      "args": [
        "$in.calendarMode",
        {
          "literal": "custom"
        }
      ]
    },
    {
      "id": "customSpan",
      "op": "date.days",
      "args": [
        "$in.periodStart",
        "$in.periodEnd"
      ],
      "includeStart": true,
      "includeEnd": true,
      "errorField": "periodEnd"
    },
    {
      "id": "customDaysChecked",
      "op": "round.clamp",
      "args": [
        "$n.customSpan.activeDays"
      ],
      "hardMin": {
        "int": "1"
      },
      "hardMax": "$p.maxCustomDays",
      "errorField": "periodEnd"
    },
    {
      "id": "stdDays",
      "op": "logic.if",
      "args": [
        "$n.isCalGregorian",
        "$p.gregorianYearDays",
        "$p.hijriYearDays"
      ]
    },
    {
      "id": "fiscalDays",
      "op": "logic.if",
      "args": [
        "$n.isCalCustom",
        "$n.customDaysChecked",
        "$n.stdDays"
      ]
    },
    {
      "id": "saudiZakatBaseHalalas",
      "op": "math.mulDivRound",
      "args": [
        "$in.zakatBaseSar",
        "$n.saudiBps",
        {
          "int": "10000"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "foreignZakatBaseHalalas",
      "op": "math.sub",
      "args": [
        "$in.zakatBaseSar",
        "$n.saudiZakatBaseHalalas"
      ]
    },
    {
      "id": "foreignProfitHalalas",
      "op": "math.mulDivRound",
      "args": [
        "$in.netProfitSar",
        "$n.foreignBps",
        {
          "int": "10000"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "saudiProfitHalalas",
      "op": "math.sub",
      "args": [
        "$in.netProfitSar",
        "$n.foreignProfitHalalas"
      ]
    },
    {
      "id": "zakatRateNum",
      "op": "math.mul",
      "args": [
        "$p.zakatBaseRateNum",
        "$n.fiscalDays"
      ]
    },
    {
      "id": "zakatRateMilliPct",
      "op": "math.mulDivRound",
      "args": [
        "$n.fiscalDays",
        {
          "int": "2500"
        },
        "$p.hijriYearDays"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "positiveSaudiBase",
      "op": "math.max",
      "args": [
        "$n.saudiZakatBaseHalalas",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "zakatDueHalalas",
      "op": "math.mulDivRound",
      "args": [
        "$n.positiveSaudiBase",
        "$n.zakatRateNum",
        "$p.zakatBaseRateDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "effectiveCitRatePct",
      "op": "logic.if",
      "args": [
        "$in.rhqExempt",
        {
          "int": "0"
        },
        "$p.citRatePct"
      ]
    },
    {
      "id": "positiveForeignProfit",
      "op": "math.max",
      "args": [
        "$n.foreignProfitHalalas",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "citDueHalalas",
      "op": "math.mulDivRound",
      "args": [
        "$n.positiveForeignProfit",
        "$n.effectiveCitRatePct",
        {
          "int": "100"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "totalDueHalalas",
      "op": "math.add",
      "args": [
        "$n.zakatDueHalalas",
        "$n.citDueHalalas"
      ]
    },
    {
      "id": "isProfitPositive",
      "op": "logic.gt",
      "args": [
        "$in.netProfitSar",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "safeProfitDen",
      "op": "logic.if",
      "args": [
        "$n.isProfitPositive",
        "$in.netProfitSar",
        {
          "int": "1"
        }
      ]
    },
    {
      "id": "rawBurdenBps",
      "op": "math.mulDivRound",
      "args": [
        "$n.totalDueHalalas",
        {
          "int": "10000"
        },
        "$n.safeProfitDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "effectiveBurdenBps",
      "op": "logic.if",
      "args": [
        "$n.isProfitPositive",
        "$n.rawBurdenBps",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "fullSaudiZakatHalalas",
      "op": "math.mulDivRound",
      "args": [
        "$in.zakatBaseSar",
        "$n.zakatRateNum",
        "$p.zakatBaseRateDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "positiveTotalProfit",
      "op": "math.max",
      "args": [
        "$in.netProfitSar",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "fullForeignCitHalalas",
      "op": "math.mulDivRound",
      "args": [
        "$n.positiveTotalProfit",
        "$n.effectiveCitRatePct",
        {
          "int": "100"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "ownershipCompare",
      "op": "compare.cost",
      "args": [
        "$n.fullSaudiZakatHalalas",
        "$n.totalDueHalalas",
        "$n.fullForeignCitHalalas"
      ],
      "planIds": [
        "fullSaudi",
        "currentMix",
        "fullForeign"
      ]
    },
    {
      "id": "builderSum",
      "op": "math.add",
      "args": [
        "$in.builderEquitySar",
        "$in.builderDebtSar"
      ]
    },
    {
      "id": "builderDiff",
      "op": "math.sub",
      "args": [
        "$n.builderSum",
        "$in.builderFixedSar"
      ]
    },
    {
      "id": "builderRawBaseHalalas",
      "op": "math.max",
      "args": [
        "$n.builderDiff",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "builderFloorHalalas",
      "op": "math.max",
      "args": [
        "$in.netProfitSar",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "builderFloorApplied",
      "op": "logic.gt",
      "args": [
        "$n.builderFloorHalalas",
        "$n.builderRawBaseHalalas"
      ]
    },
    {
      "id": "builderEffectiveBaseHalalas",
      "op": "math.max",
      "args": [
        "$n.builderRawBaseHalalas",
        "$n.builderFloorHalalas"
      ]
    },
    {
      "id": "whtStatutoryRatePct",
      "op": "lookup.exact",
      "args": [
        "$p.whtCategoryRates",
        "$in.whtCategory"
      ],
      "field": "rate"
    },
    {
      "id": "whtTreatyRateInt",
      "op": "lookup.exact",
      "args": [
        "$p.whtTreatyRates",
        "$in.whtTreatyRate"
      ],
      "field": "rate"
    },
    {
      "id": "whtRatePct",
      "op": "logic.if",
      "args": [
        "$in.whtTreatyEnabled",
        "$n.whtTreatyRateInt",
        "$n.whtStatutoryRatePct"
      ]
    },
    {
      "id": "isWhtNet",
      "op": "logic.eq",
      "args": [
        "$in.whtDir",
        {
          "literal": "net"
        }
      ]
    },
    {
      "id": "whtTaxFromGross",
      "op": "math.mulDivRound",
      "args": [
        "$in.whtAmountSar",
        "$n.whtRatePct",
        {
          "int": "100"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "whtNetFromGross",
      "op": "math.sub",
      "args": [
        "$in.whtAmountSar",
        "$n.whtTaxFromGross"
      ]
    },
    {
      "id": "whtNetDen",
      "op": "math.sub",
      "args": [
        {
          "int": "100"
        },
        "$n.whtRatePct"
      ]
    },
    {
      "id": "whtGrossFromNet",
      "op": "math.mulDivRound",
      "args": [
        "$in.whtAmountSar",
        {
          "int": "100"
        },
        "$n.whtNetDen"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "whtTaxFromNet",
      "op": "math.sub",
      "args": [
        "$n.whtGrossFromNet",
        "$in.whtAmountSar"
      ]
    },
    {
      "id": "whtGrossHalalas",
      "op": "logic.if",
      "args": [
        "$n.isWhtNet",
        "$n.whtGrossFromNet",
        "$in.whtAmountSar"
      ]
    },
    {
      "id": "whtDueHalalas",
      "op": "logic.if",
      "args": [
        "$n.isWhtNet",
        "$n.whtTaxFromNet",
        "$n.whtTaxFromGross"
      ]
    },
    {
      "id": "whtNetHalalas",
      "op": "logic.if",
      "args": [
        "$n.isWhtNet",
        "$in.whtAmountSar",
        "$n.whtNetFromGross"
      ]
    }
  ],
  "outputs": [
    {
      "id": "saudiPctTenths",
      "ref": "$n.saudiPctTenths",
      "type": "integer",
      "unit": "tenths-pct"
    },
    {
      "id": "foreignPctTenths",
      "ref": "$n.foreignPctTenths",
      "type": "integer",
      "unit": "tenths-pct"
    },
    {
      "id": "fiscalDays",
      "ref": "$n.fiscalDays",
      "type": "integer",
      "unit": "days"
    },
    {
      "id": "zakatRateMilliPct",
      "ref": "$n.zakatRateMilliPct",
      "type": "integer",
      "unit": "milli-pct"
    },
    {
      "id": "saudiZakatBaseHalalas",
      "ref": "$n.saudiZakatBaseHalalas",
      "type": "money"
    },
    {
      "id": "foreignZakatBaseHalalas",
      "ref": "$n.foreignZakatBaseHalalas",
      "type": "money"
    },
    {
      "id": "saudiProfitHalalas",
      "ref": "$n.saudiProfitHalalas",
      "type": "money"
    },
    {
      "id": "foreignProfitHalalas",
      "ref": "$n.foreignProfitHalalas",
      "type": "money"
    },
    {
      "id": "zakatDueHalalas",
      "ref": "$n.zakatDueHalalas",
      "type": "money"
    },
    {
      "id": "effectiveCitRatePct",
      "ref": "$n.effectiveCitRatePct",
      "type": "integer",
      "unit": "pct"
    },
    {
      "id": "citDueHalalas",
      "ref": "$n.citDueHalalas",
      "type": "money"
    },
    {
      "id": "totalDueHalalas",
      "ref": "$n.totalDueHalalas",
      "type": "money"
    },
    {
      "id": "effectiveBurdenBps",
      "ref": "$n.effectiveBurdenBps",
      "type": "integer",
      "unit": "bps"
    },
    {
      "id": "fullSaudiZakatHalalas",
      "ref": "$n.fullSaudiZakatHalalas",
      "type": "money"
    },
    {
      "id": "fullForeignCitHalalas",
      "ref": "$n.fullForeignCitHalalas",
      "type": "money"
    },
    {
      "id": "ownershipCompare",
      "ref": "$n.ownershipCompare",
      "type": "object"
    },
    {
      "id": "builderRawBaseHalalas",
      "ref": "$n.builderRawBaseHalalas",
      "type": "money",
      "required": false
    },
    {
      "id": "builderFloorHalalas",
      "ref": "$n.builderFloorHalalas",
      "type": "money",
      "required": false
    },
    {
      "id": "builderFloorApplied",
      "ref": "$n.builderFloorApplied",
      "type": "boolean",
      "required": false
    },
    {
      "id": "builderEffectiveBaseHalalas",
      "ref": "$n.builderEffectiveBaseHalalas",
      "type": "money",
      "required": false
    },
    {
      "id": "whtStatutoryRatePct",
      "ref": "$n.whtStatutoryRatePct",
      "type": "integer",
      "unit": "pct"
    },
    {
      "id": "whtRatePct",
      "ref": "$n.whtRatePct",
      "type": "integer",
      "unit": "pct"
    },
    {
      "id": "whtGrossHalalas",
      "ref": "$n.whtGrossHalalas",
      "type": "money"
    },
    {
      "id": "whtDueHalalas",
      "ref": "$n.whtDueHalalas",
      "type": "money"
    },
    {
      "id": "whtNetHalalas",
      "ref": "$n.whtNetHalalas",
      "type": "money"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "advanced"
      },
      {
        "type": "kpi",
        "refs": [
          "totalDueHalalas",
          "zakatDueHalalas",
          "citDueHalalas",
          "whtDueHalalas"
        ]
      },
      {
        "type": "breakdown"
      },
      {
        "type": "compare"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "inputs",
      "summary"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "allowlist",
    "shareFields": [
      "mode",
      "saudiPct",
      "calendarMode",
      "periodStart",
      "periodEnd",
      "rhqExempt",
      "whtDir",
      "whtCategory",
      "whtTreatyEnabled",
      "whtTreatyRate",
      "whtPaymentDate"
    ],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "SA-LAW-01-SAUDI100-HIJRI",
      "SA-LAW-02-FOREIGN100-CIT20",
      "SA-LAW-03-JV-50-50-HIJRI",
      "SA-LAW-04-SAUDI100-GREGORIAN-365D",
      "SA-LAW-05-FOREIGN100-LOSS",
      "SA-MIX-60-40-DEFAULT",
      "SA-WHT-15-ROYALTIES-GROSS",
      "SA-WHT-20-MGMT-GROSS-UP"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "comparison",
      "field",
      "slider"
    ],
    "deferredUiCapabilities": {
      "slider": "Verified via browser smoke and screenshot check on #saudiPctRange (0..100 step 1 synced bidirectionally with #saudiPctInput and presets)"
    },
    "print": true,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
