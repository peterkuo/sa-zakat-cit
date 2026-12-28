# sa-zakat-cit 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新。已登記時從共用庫執行 `node tools/audit.mjs changes sa-zakat-cit`，核對收件匣和適用範圍。無可靠基準時重讀完整原文。再按固定順序查本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（**必先完整讀完第一層「願景／憲法／真人原話」與第二層「給人看的技術真相」，絕不擅改真人原話與憲法**）、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。保留既有修改。
- 討論定案、出現隱性技術取捨、解坑或換題時依共用庫 `docs/KNOWLEDGE.md` 自動記錄重點並定期壓縮；使用者說「`收尾`」時依共用庫標準收尾 SOP 一次完成交接、知識更新、未提交盤點、釋鎖與共通規範建議。
- App 交付內容修改後執行 `node tools/prepare-preview.mjs` 編版並建置 `offline.html`，再跑 `node --test tools/verify.mjs`、`node ../webapp-kit/tools/stability-lint.mjs sa-zakat-cit --strict` 與 `node ../webapp-kit/tools/stability-smoke.mjs sa-zakat-cit`。
- **新 App 首發 GH 單線解耦**：首發建倉、推送、啟用 GitHub Pages 與投遞 `directory-queue` 統一交常駐「**GH 發布員**」單線辦理；既有遠端倉日常改版依 `R162` 完成驗收後直推並投遞 `directory-queue`。

## 本專案特有需求

- **分類與適用地區**：**(A) 類硬法規／硬格式地區限定 App**，ISO 3166-1 alpha-2 `data-region="SA"`（沙烏地阿拉伯 / Saudi Arabia ZATCA 稅務與天課法規）。
- **語系豁免與 R127**：`Beta` 期採雙語 `['ar', 'en']`（含完整 `dir="rtl"` 支援，首選不支援回退 `en`）；`#language` 收折於「？」彈窗頂端，嚴禁置於 `<header>`。摘除 `Beta` 轉正式版前必補齊全 18 語介面文案；`tools/directory-names.json` 已填齊全部 18 語系公開名稱並附適用地區標註。
- **法規常數與跨年度機制（R130）**：`calc.js` 導出 `LAW_META`（`region: 'SA'`, `taxYear: '2025-2026'`, `reviewDue: '2027-01-01'`）。當系統日期 ≥ `reviewDue` 時顯示 `#lawReviewBanner` 黃條提醒查核最新 ZATCA 公告，仍維持開放試算。
- **精算與時間基準（R132）**：所有金額以整數 **Halala**（1 SAR = 100 halalas）運算確保零尾差與合股守恆；天期與 WHT 次月 10 日截止日採 `Date.UTC()` 計算免疫 DST 誤差。
