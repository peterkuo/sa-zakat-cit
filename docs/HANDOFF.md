# sa-zakat-cit 接手紀錄

## 專案身分與發布狀態

- **專案名稱**：`sa-zakat-cit`（顯示名稱：`Saudi Zakat vs CIT & WHT` / 中文：`沙烏地 Zakat 2.5% vs CIT 20%`）
- **地區分類**：**(A) 類硬法規地區限定 App**，公開清單標記 `data-region="SA"`
- **目前版本**：`v001`（頁首低調顯示 `v001 · Beta by TaiOne`）
- **目前狀態**：已完成首發開發、硬防線全綠與獨立評審團 2.1 雙端審查達標並完成乾淨本機 `git commit`；**待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**。

## 驗收與評審團 2.1 紀錄（2026-12-28）

- **評審團 2.1 最終分數**：**92 / 100**（Round 2 複驗通過，**無 P0/P1**）
  - Round 1（88/100）：查出 1 項 P1（`@media print` 漏 `[hidden]` 規則導致列印顯露隱藏面板）與 2 項 P2（膠囊高度與手機 5 顆換行、WHT 預設高亮、手機結果頁重複條與 `#effectiveBadge` RTL 標記）→ 當場修繕並補跑 Round 2 複驗過關，並於複驗後再補齊 3 項 P2 細節（`#fragment` 分享還原隔離本機 `rhqExempt`/`whtTreatyEnabled`、Base Builder 保留小數、阿拉伯文 `\u2066...\u2069` 百分比 Bidi 隔離）。
- **自動化硬防線**（於最終修改後全數複驗通過）：
  - `node --test tools/verify.mjs`：20 / 20 通過（含 `LAW_META`、`Date.UTC()`、整數 Halala 零尾差守恆、CSV 公式注入防護、雙語 `[ar, en]` 回退、18 語 `directory-names.json`、SW／離線白名單）
  - `node ../webapp-kit/tools/stability-lint.mjs sa-zakat-cit --strict`：0 error / 0 warning
  - `node ../webapp-kit/tools/stability-smoke.mjs sa-zakat-cit`：8 / 8 gates 通過
- **雙端實機截圖指標**（`1280×800` 桌機、`390×844` 手機 EN 與 AR RTL）：
  - 桌機 `1280×800`：`shRatio = 1.000`、零水平溢位、頂列 `44px`
  - 手機 `390×844`（輸入分頁 EN / AR RTL）：`shRatio = 1.000`、頂列 `51px ≤ 56px`、零水平溢位
  - 手機 `390×844`（結果分頁 EN）：`shRatio = 1.114 ≤ 1.6`、頂列 `51px ≤ 56px`

## 法規與語系交接事項

- `LAW_META`（`calc.js`）：`{ region: 'SA', taxYear: '2025-2026', effectiveFrom: '2024-01-01', reviewDue: '2027-01-01', authority: 'ZATCA (Zakat, Tax and Customs Authority)', officialUrl: 'https://zatca.gov.sa/' }`。
- **Beta 轉正待辦**：目前為 `[ar, en]` 雙語 Beta；轉正式版前須依 `PERSONA-QA.md` 實測並補齊全部 18 語介面文案。
- **正式站瀏覽統計**：`site.js` 已配置 GoatCounter（路徑 `/sa-zakat-cit/`），僅於 `https://peterkuo.github.io/sa-zakat-cit/` 線上頂層瀏覽時計次，離線與本機預覽不計次。

## 18 語系公開清單一句話自然簡介草稿（R040）

- `en`: Calculate Saudi ZATCA mixed-ownership Zakat (2.5%), Foreign CIT (20%), and Article 68 Withholding Tax (5%/15%/20%) offline in integer halalas. (Saudi Arabia)
- `zh-TW`: 沙烏地阿拉伯（ZATCA）混合股權企業 Zakat 2.5% 與外資營所稅 CIT 20% 分攤暨 5%/15%/20% 預扣稅離線試算（適用沙烏地阿拉伯）。
- `zh-CN`: 沙特阿拉伯（ZATCA）混合股权企业 Zakat 2.5% 与外资企业所得税 CIT 20% 分摊及 5%/15%/20% 预扣税离线试算（适用沙特阿拉伯）。
- `ja`: サウジアラビア（ZATCA）の混合出資企業向けザカート 2.5%・法人所得税 20% 按分および源泉徴収税 5%/15%/20% のオフライン試算ツール（サウジアラビア専用）。
- `ko`: 사우디아라비아(ZATCA) 혼합 지분 기업의 자카트 2.5%, 외국인 법인세 20% 및 원천세(5/15/20%) 오프라인 계산기(사우디아라비아 전용).
- `es`: Calculadora sin conexión de Zakat (2,5 %), Impuesto de Sociedades (20 %) y retenciones (5 %/15 %/20 %) según la normativa ZATCA de Arabia Saudita.
- `pt`: Calculadora offline de Zakat (2,5%), Imposto Corporativo (20%) e retenções na fonte (5%/15%/20%) conforme as regras da ZATCA na Arábia Saudita.
- `fr`: Calculateur hors ligne de la Zakat (2,5 %), de l'impôt sur les sociétés (20 %) et des retenues à la source (5/15/20 %) selon la ZATCA (Arabie saoudite).
- `de`: Offline-Rechner für Zakat (2,5 %), Körperschaftsteuer (20 %) und Quellensteuer (5/15/20 %) für Mischunternehmen nach ZATCA-Recht in Saudi-Arabien.
- `it`: Calcolatore offline di Zakat (2,5%), IRES estera (20%) e ritenute alla fonte (5/15/20%) secondo le norme ZATCA dell'Arabia Saudita.
- `ru`: Офлайн-калькулятор закята (2,5%), налога на прибыль иностранной доли (20%) и налога у источника (5/15/20%) по правилам ZATCA Саудовской Аравии.
- `tr`: Suudi Arabistan (ZATCA) karma ortaklıklarda Zekât (%2,5), Kurumlar Vergisi (%20) ve Stopaj (%5/%15/%20) çevrimdışı hesaplayıcısı.
- `ar`: حاسبة محلية دون اتصال للزكاة (2.5%) وضريبة الدخل للشركات المختلطة (20%) وضريبة الاستقطاع (5/15/20%) وفق أنظمة هيئة الزكاة والضريبة والجمارك السعودية.
- `hi`: सऊदी अरब (ZATCA) मिश्रित स्वामित्व के लिए ज़कात (2.5%), विदेशी कॉर्पोरेट कर (20%) और विदहोल्डिंग टैक्स (5/15/20%) का ऑफ़लाइन कैलकुलेटर।
- `bn`: সৌদি আরবের (ZATCA) মিশ্র মালিকানাধীন প্রতিষ্ঠানের জাকাত (২.৫%), কর্পোरेट কর (২০%) ও উইথহোল্ডিং কর (৫/১৫/২০%) অফলাইন ক্যালকুলেটর।
- `id`: Kalkulator luring Zakat (2,5%), Pajak Korporasi asing (20%), dan Pajak Potong (5%/15%/20%) sesuai aturan ZATCA Arab Saudi.
- `vi`: Công cụ tính ngoại tuyến Zakat (2,5%), thuế TNDN vốn ngoại (20%) và thuế nhà thầu (5/15/20%) theo quy định ZATCA Ả Rập Xê Út.
- `th`: เครื่องมือคำนวณออฟไลน์สำหรับซะกาต (2.5%), ภาษีเงินได้นิติบุคคลต่างชาติ (20%) และภาษีหัก ณ ที่จ่าย (5/15/20%) ตามกฎ ZATCA ซาอุดีอาระเบีย

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-28T03:36:20.727Z
- **GitHub 儲存庫**：https://github.com/peterkuo/sa-zakat-cit（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/sa-zakat-cit/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs sa-zakat-cit --sync --queue` 投遞至 `webApps` 待合批收錄。

## v003 `calculator-kit` 同位取代紀錄（2027-01-01）

- **版本進版與遠端整合**：先以無衝突 merge（`c57b900`）完整併入 `origin/main` 已發布之 `v002`（`3f54308`「？」彈窗 `#helpShareApp`、`0bb35d3` `history/v001.html` 封存索引），再依 `CALCULATOR-KIT-MIGRATION.md` 12 步 SOP 升級為 **`v003`** 並以 `calculator-kit` 單引擎（`calc-kit.js` + `calc-descriptor.js` + 精簡適配層 `calc.js`）同位取代。
- **零功能閹割與缺陷根治**：
  - 完整保留雙模式（`Zakat 2.5% vs CIT 20%`／`Art. 68 WHT 5%/15%/20%`）、混合股權滑桿與 5 預設、伊曆 354d／西曆 365d／自訂 `Date.UTC` 起訖日（`1..730` 天）、收折 Zakat Base Builder（含淨利下限）、RHQ 0% CIT、100% 股權對比條、雙向 WHT＋租稅協定、`[ar, en]` 雙語 RTL、`#fragment` 分享網址隔離、CSV 防注入、A4 列印與 Undo Toast。
  - **根治 `SA-ZAKAT-CIT-P1-001`**：`saudiPct` 於 `descriptor.json` 嚴格限定 `0.0..100.0`（`decimal` scale 1），輸入 `110`／負數／空白／字母／超小數即撤回全部結果為 `—`、停用 `#shareBtn/#copySummaryBtn/#exportCsvBtn/#printBtn`、顯示雙語 `role="alert"` 行內提示且不汙染 `localStorage`；切換至 WHT 分頁不受影響，點擊預設／拖動滑桿／重設立即恢復。
  - **R099 修復**：將 `origin/main` `3f54308` 中 `#helpShareApp` 回退的禁用 `window.prompt()` 改接既有 `copyTextSafe()` + Toast，通過 `stability-lint --strict`。
  - **AR RTL BiDi 修正**：補齊 `lawReviewWarn` 內 `\u20662025–2026\u2069` 與 `\u20662027-01-01\u2069` 隔離，消除阿拉伯文黃條日期反序。
  - **負半角差修正（`corrected`）**：`foreignProfitHalalas` 在負數 `.5` 哈拉拉半途平手時（如 `-450221453.5`），由舊版 JS `Math.round`（朝 `+∞` 偏置）修正為 `calculator-kit` 對稱 `HALF_UP`（`-450221454`）；因虧損 `CIT = 0` 且互補加總嚴格守恆，對應納稅額零影響。
- **儲存鍵無損遷移與雙向回退**：`CalculatorKit.createRevisionSafeStorage` 自動將既有 `sa-zakat-cit.state` 無損遷移至 `sa-zakat-cit.state.v2` 並維持鏡像寫回，實測「v1→v2 升級→修改→退回 v1 編輯→重升 v2」零遺失。
- **三方對拍與硬防線**：
  - 獨立引擎對拍 `1,213` 組（含 `LAW-SPEC` 全 5 筆手算＋14 筆獨立 Oracle）：`1,211` 全同、`2` 筆負半角差修正、`0` 退步、`0` 守恆失敗、`13` 筆異常撤回全過、雙向回退演練通過。
  - 最終 `calc.js` 適配層對拍 `1,050` 組：`1,050 / 1,050` 應納稅額全同（`1` 筆負半角差修正、`0` 失敗）。
  - `check-law-spec.mjs sa-zakat-cit --require-r0-verified`：`R0-VERIFIED`（2 官方來源、5 筆手算）。
  - `node --test tools/verify.mjs`：`21 / 21` 通過。
  - `verify-calc-app.mjs sa-zakat-cit --require-law-spec --smoke`：`oracleCount: 14`、`r230Checks: 8`、`stability-lint --strict` `0 error / 0 warn`、`stability-smoke` `8/8 gates`。
  - **雙端 Chrome CDP 實機截圖複核**（含 `#lawReviewBanner` 顯示態、無效 `110` 態、WHT 態、`file://offline.html`）：桌機 `1280×800` `shRatio=1.000`、`topbar=44px`；手機 `390×844` EN `Inputs` `1.036`／`Summary` `1.218`／AR RTL `1.068`、`topbar=51px`、零水平溢位、0 console/pageerror；評審團 2.1 自評 **95 / 100（0 P0 / 0 P1）**。
