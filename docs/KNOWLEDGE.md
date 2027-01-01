# sa-zakat-cit 專案知識庫

> 最後壓縮日期：2026-12-28
> 本檔為 `sa-zakat-cit` 專案專屬知識（純標準 Markdown、隨專案 Git 保存，換任何 AI 皆可無痛接手；壓縮後建議 ≤ 150 行）。完整規則見 `../webapp-kit/docs/KNOWLEDGE.md`。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 為沙烏地阿拉伯（ZATCA）混合股權企業、外資子公司與跨境付款方，提供一套零上傳、離線單檔可用的即時試算工具，把「沙烏地/海灣股權 2.5% Zakat vs 非沙烏地股權 20% CIT」與「第 68 條 5%/15%/20% 預扣稅及次月 10 日申報截止日」算清楚。

### 🏛️ 不可動憲法原則
- **(A) 類硬法規地區限定**：`data-region="SA"`，純邏輯檔導出 `LAW_META` 並於超過 `reviewDue` 時顯示黃條警示且保持開放試算；結果區與「？」齊備免責三要素。
- **整數 Halala 精算與 UTC 日期基準**：所有金額以整數 Halala（1 SAR = 100 halalas）運算並以互補基點（`saudiBps + foreignBps === 10000`）拆帳，確保加總零尾差；天期與 WHT 次月 10 日申報截止日一律採 `Date.UTC()`。
- **R127 / R110 / R053 導流與雙語 RTL**：Beta 期 `[ar, en]`，`#language` 收進「？」頂端（手機 `<header> ≤ 56px`）；`#moreApps` 只放「？」底部；`#shareBtn` 置於主結果高動機處；阿拉伯文介面全面啟用 `dir="rtl"` 且數字維持 `dir="ltr"`。

### 🗣️ 真人關鍵原話摘錄
- `2026-12-27`：「真人比評審團更貴。減少真人的介入」（出廠前於 AI 內部完成硬防線＋獨立評審團 2.1 ≥ 90 分閉環）。

## 💡 第二層：給人看的技術真相與決策依據（消滅 AI 黑盒）

- `2026-12-28`｜Zakat 陽曆（Gregorian）調整率｜ZATCA 規範以伊曆 354 天為 2.5% 基準，採用西曆 365 天財年時法定折算為 `2.5% × (實際天數 / 354)` ≈ `2.578%`。本工具預設伊曆 354 天（2.500% 直觀好懂），並於收折選單提供西曆 365 天與自訂 UTC 起訖日切換。
- `2026-12-28`｜Zakat Base Builder 採收折輔助｜ZATCA 2024 實施細則之 Zakat Base 涉及權益、長期負債、淨固定資產與「不得低於調整後淨利」下限，為守住首屏 80/20 極簡，主區直接提供「調整後淨利」與「Zakat Base」輸入，將三項明細建構器與 RHQ 0% CIT 免稅收折於 `<details>` 中。

## ⭐ 第三層：核心決策與踩坑解法

### 關鍵決策
- `2026-12-28`｜手機 2 分頁＋置頂即時結果條｜將手機視圖拆為「Inputs」與「Breakdown & Export」，僅在 Inputs 分頁頂端顯示 `#mobileResultStrip`，消滅調整股權滑桿看不到結果的盲拖痛點，同時避免 Summary 分頁重複顯示、壓低 `shRatio = 1.114`。
- `2026-12-28`｜`#panelInputs`／`#panelSummary` 改用 `.is-active` 切換｜不對主欄面板使用 `[hidden]`，使 `[hidden] { display: none !important; }` 可在 `@media screen` 與 `@media print` 全域生效，避免列印時誤印出對側模式的 `[hidden]` 卡片或未到期的 `#lawReviewBanner`。

### 踩坑與解法
- `2026-12-28`｜分享連結 `#fragment` 還原會混入接收端本機布林偏好｜`encodeStateHash` 省略 `false` 布林旗標，若接收端本機曾開啟 `rhqExempt` 或 `whtTreatyEnabled`，直接 `Object.assign(state, fromHash)` 會殘留舊 `true`｜解法：`decodeStateHash` 明確補齊 `rhqExempt`/`whtTreatyEnabled` 為 `false`，且 `loadInitialState` 偵測到有效 hash 時以 `DEFAULT_STATE` 為底不與 `localStorage` 混併。`[promote:global]`
- `2026-12-28`｜阿拉伯文 RTL 下 `5/15/20%` 與 `60 / 40` 視覺反序｜在 RTL 上下文未隔離的百分比會讓 `%` 跳到左側｜解法：阿拉伯文標籤中數字／百分比組合使用 Unicode LRI/PDI（`\u2066...\u2069`）或 `<bdi dir="ltr">` 隔離。
- `2027-01-01`｜同位取代 `calculator-kit` 保留雙引擎一致性與 `SA-ZAKAT-CIT-P1-001`｜舊版 `clampPct` 靜默把持股 `110%` 夾為 `100%` 且 JS `Math.round` 對負數 `.5` 朝 `+∞` 進位；另 `origin/main` 併入之 `#helpShareApp` 回退用了禁用 `window.prompt()`｜解法：改以 `tools/calculator-kit/descriptor.json` 單一 BigInt DAG 引擎（`calc-kit.js` + `calc-descriptor.js`）驅動精簡適配層 `calc.js`，嚴格拒絕越界輸入並以 `copyTextSafe()` 取代 `window.prompt()`；保留 `sa-zakat-cit.state` ↔ `.state.v2` 雙向無損回退鏡像。`[promote:global]`
- `2027-01-01`｜`LAW_META.reviewDue` 判定差異｜`R130` 規定系統日 `≥ reviewDue` 顯示黃條，`calculator-kit/runtime/calendar.mjs` 的 `checkLawReviewDue` 採嚴格 `>`｜解法：`calc.js` 之 `isLawReviewDue()` 保留 `nowMs >= due.ms` 契約，並以 `audit.mjs submit` 回報共規母版。

### 🚫 故意不做／已否決方案
- `2026-12-28`｜暫不內建 ZATCA XML/XSD 申報檔匯出｜定位為高頻試算與股權對比工具，改提供 BOM+防注入 CSV 與 A4 工作底稿列印，維持單檔零依賴輕量化。

## 📥 第四層：近期討論收件區（待壓縮）

（已於 2026-12-28 完成初次整理）
