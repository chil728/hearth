# 家庭平台交接紀錄

> **提醒**：本文件停留在 2026-12-13（接上資料庫與帳號系統之前），內容已過時；目前專案架構與操作方式請以 [README.md](../../README.md) 與 [docs/self-hosting.md](../../docs/self-hosting.md) 為準。

更新於 2026-12-13。交接時 `master` 尚無提交紀錄，以下以本機工作區的程式碼與驗證結果為準。

## 目前做到哪裡

已建好 Next.js App Router 專案、打磨完成的共用 UI 元件庫與互動展示頁。[首頁](../../src/app/%28public%29/page.tsx) 目前顯示「家庭平台」及通往 [`/ui`](http://127.0.0.1:3000/ui) 的連結。家庭行程、成員、清單與儀表板皆在展示頁內操作，尚未接入登入、權限、API 或資料庫；範例狀態由 React 在前端保存，重新整理後重設。

## 已完成的介面與流程

- **元件庫**共 9 類展示項目：基本元件（7）、表單輸入（16）、導覽元件（5）、頁面架構（10）、資料展示（8）、操作回饋（7）、圖表（21）、組合區塊 Blocks（16）與設計規範（6）。
- **全系統 Inset 側欄與開放式無嵌套版面**：
  - `AppShell`（[shell.tsx](../../src/components/ui/patterns/shell.tsx)）、`SidebarInsetBlock`、`SidebarTooltipBlock`（[sidebar-blocks.tsx](../../src/components/ui/patterns/sidebar-blocks.tsx)）、`DashboardBlock`（[dashboard.tsx](../../src/components/ui/workspaces/dashboard.tsx)）、`FamilyWorkspace`（[family-workspace.tsx](../../src/components/ui/workspaces/family-workspace.tsx)）與 `CalendarWorkspace`（[calendar-workspace.tsx](../../src/components/ui/workspaces/calendar-workspace.tsx)）全面統一為「外層底色無框線側欄 ＋ 右側單一圓角內嵌（inset）面板」。
  - 遵循反堆砌原則避免多層邊框嵌套：寬幅展示區、設定頁、清單、成員、表格與行程列表直接以留白與單一細線開放呈現，僅在獨立對象（KPI 指標卡、項目卡、登入卡）保留 `Card`；設定列（`SettingsBlock` 與 `FamilyWorkspace` 設定）採全寬左右分列（左標題、右控制項／`Switch hideLabel`）並以全寬水平分隔線區隔各項。
- **視覺質感與跨瀏覽器相容**：
  - [tokens.css](../../src/app/tokens.css) 改採標準 CSS 變數搭配 `@media (prefers-color-scheme: dark)` 與 `[data-theme]`（不再依賴 `light-dark()`），並由 [theme.tsx](../../src/components/ui/primitives/theme.tsx) 同步至 `document.documentElement`，相容 Chrome、Edge、Safari、Firefox。
  - 深色模式導入節制的光影與表面層次（頂部 1px 高光細線、內凹軌道陰影與微幅中性明暗階梯），淺色模式則以中性表面搭配天空藍重點點綴；收斂整體元件與頁面多餘留白，側邊欄桌面列高精簡為 32 px（觸控環境保留 44 px）。
- **流暢動態與拖拽互動**：
  - 全站統一減速與滑動曲線（`cubic-bezier(0.22, 1, 0.36, 1)`），皆遵從 `prefers-reduced-motion`。
  - [fields.tsx](../../src/components/ui/primitives/fields.tsx) 的 `SegmentedControl`（支援文字與純圖示模式）與 `Switch` 均支援指標拖曳拉扯、邊界微阻尼與平滑歸位；`Switch` 圓點精確置中。
  - [inputs.tsx](../../src/components/ui/components/inputs.tsx) 的 `Slider` 支援點擊軌道平滑位移、拖曳時即時 1:1 跟隨。
  - [feedback.tsx](../../src/components/ui/components/feedback.tsx) 的 `Drawer` 支援依開啟方向拖拽關閉與微阻尼回彈，`Toast` 支援下滑手勢關閉與平滑退場。
  - [sidebar.tsx](../../src/components/ui/components/sidebar.tsx) 與 [navigation.tsx](../../src/components/ui/components/navigation.tsx) 的 `Sidebar`、`Tabs` 具滑動選取指示器，`Disclosure` 採跨瀏覽器 CSS Grid 平滑展開收合。
- **瀏覽、搜尋與資料表**：
  - [search.tsx](../../src/components/ui/primitives/search.tsx) 支援 `Ctrl + K` / `⌘ + K`（保留 `/` 相容）與置中按鍵帽提示，按 `Esc` 清除搜尋。
  - [pickers.tsx](../../src/components/ui/components/pickers.tsx) 修正 `Calendar` 選取圓點比例與 SSR/Client 時區語系水合警告，`RangeCalendar` 以實心圓端點搭配不透明淺藍連續區間帶與列間距，消除跨週割裂感與重疊亮線。
  - [data.tsx](../../src/components/ui/components/data.tsx) 的 `DataTable` 提供 `default / striped / bordered / compact` 四種樣式、點擊欄位升／降序排序與「欄位」勾選顯示切換；`Progress` 改為平滑縮放進度條。
- **圖表（21 項）**：
  - 保留 5 個手寫 SVG 圖表（`LineChart`、`AreaChart`、`BarChart`、`RadialChart`、`DonutChart`），並完整接線與打磨 16 個源自 shadcn/ui 的 Recharts 圖表（[series.tsx](../../src/components/ui/components/charts.tsx)、[series-plot.tsx](../../src/components/ui/components/chart-plot.tsx)）：`ColumnChart`、`HorizontalBarChart`、`GroupedBarChart`、`StackedBarChart`、`DivergingBarChart`、`MultiLineChart`、`StepLineChart`、`StackedAreaChart`、`StepAreaChart`、`ComposedChart`、`Sparkline`、`PieChart`、`RadarChart`、`ScatterChart`、`RingChart`、`RadialGaugeChart`。所有範例數值均由 [2026 年日曆計算](../../src/app/ui/fixtures/weekends.ts) 與元件分類實測產出。

### 家庭情境組合區塊（16 項）

[`/ui?category=blocks`](http://127.0.0.1:3000/ui?category=blocks) 皆改以基本元件組合實作（[blocks.tsx](../../src/components/ui/patterns/blocks.tsx)、[sidebar-blocks.tsx](../../src/components/ui/patterns/sidebar-blocks.tsx)、[dashboard.tsx](../../src/components/ui/workspaces/dashboard.tsx) 等）：

| 區塊 | 可操作的流程 |
| --- | --- |
| `SidebarInsetBlock` 內嵌側欄版面 | 對應 shadcn `sidebar-inset-variant`，可收合側欄、展開子項目，並於內嵌面板互動切換行程卡片、清單進度與提醒開關。 |
| `SidebarTooltipBlock` 圖示收合與浮動選單 | 對應 shadcn `sidebar-with-tooltip-menu`，收合為圖示列時滑過或聚焦會展開右側浮動選單卡，右側採 inset 面板與項目卡片。 |
| `DashboardBlock` 儀表板預覽視窗 | 以基本元件完整重構的 6 頁互動儀表板（總覽、行事曆、物品清單、家庭成員、統計分析、空間設定）：支援收合側欄、全域即時搜尋、提醒 `Popover`、成員切換 `DropdownMenu`、新增行程 `Dialog`、點選行程展開右側編輯／移除 `Drawer`、邀請成員 `Dialog`、`ColumnChart`/`DonutChart`/`RadialChart`/`MiniChart`、`DataTable` 排序與欄位切換，以及操作 `Toast` 回饋。 |
| `StatsBlock` 年度指標總覽 | 以 `Card`、`Badge`、`MiniChart` 與等寬數字呈現 2026 年度日曆指標摘要與趨勢線。 |
| `ScheduleTableBlock` 行程資料表 | 開放式工具列整合 `SearchField`、狀態篩選、樣式切換與可排序、可切換欄位的 `DataTable`。 |
| `ComparisonChartBlock` 互動雙系列圖表 | 開放式標頭搭配 `Badge` 統計總計、期間範圍與純圖示面積／長條切換，即時驅動 `StackedAreaChart`／`GroupedBarChart`。 |
| `CalendarBlock` 行程月曆 | 左右開放式分割，整合 `Calendar`、`CardDateBadge`、`Timeline` 與可即時新增行程的 `Dialog`（`EventBlock`）。 |
| `ChartBlock` 日曆統計 | 開放式標頭切換上、下半年，檢視週末天數合計、`AreaChart` 與 `Disclosure` 可排序明細表。 |
| `ChecklistBlock` 物品清單 | 整合 `Progress`、狀態篩選（全部／待辦／已完成）、批次清除已完成、`Badge` 狀態標記與新增／移除物品。 |
| `MembersBlock` 家庭成員 | 整合 `SearchField`、身分篩選 `SegmentedControl`、開放式成員列與 `DropdownMenu` 身分切換。 |
| `EventBlock` 行程編輯 | 修改名稱、顏色、日期、時間與選填地點，驗證後套用或重設。 |
| `SettingsBlock` 空間偏好設定 | 開放式全寬左右分列與水平分隔線，整合名稱、每週起始日、通知管道、提前提醒 `Slider` 與 `Switch`，支援重設與儲存回饋。 |
| `AuthCardBlock` 成員登入卡片 | 單一獨立浮起 `Card` 內建 `Tabs`，支援「成員登入」與「邀請碼加入」雙分頁表單驗證。 |
| `CalendarWorkspace`／`FamilyWorkspace`／`LoginScreen` | 完整工作區與登入頁組合，側欄工作區皆對齊統一的 inset 版面與開放式設定列。 |

## 專案沿用的開發流程

- 本機使用 Node.js 22 以上和 npm。首次安裝執行 `npm ci`，以 `npm run dev` 啟動 [本機網站](http://127.0.0.1:3000)。直接依賴固定版本並同步更新鎖檔，不使用 Docker。
- 開發規則見 [AGENTS.md](../../AGENTS.md)。Next.js 以安裝版本的 `node_modules/next/dist/docs/` 為準。UI 以 [anti-slop-ai.md](../../anti-slop-ai.md) 優先，版面與互動依 [UI 規格](../../docs/ui-spec.md)，色彩取自 [tokens.css](../../src/app/tokens.css)。
- 頁面只從 [`@/components/ui`](../../src/components/ui/index.ts) 匯入 UI，透過公開 props 組合。[check-ui.mjs](../../scripts/check-ui.mjs) 會檢查庫外的原生 JSX、直接匯入與樣式覆寫。

## 本次驗證與已知限制

- `npm run check` 已零錯誤、零警告通過（涵蓋 Biome、UI 規則檢查、Next.js 路由型別產生、TypeScript 與正式建置）。
- 已透過瀏覽器進行深色／淺色主題、窄螢幕（390×844 與抽屜導覽）、鍵盤操作（`Ctrl+K`、`Esc`、焦點環）與模擬拖拽／排序／欄位切換／圖表／浮動選單卡視覺驗收，零水合錯誤與主控台報錯。
- [UI 規格](../../docs/ui-spec.md) 將品牌天空藍與操作深藍分開，操作底色 `#0369A1` 配白字的對比約為 5.93:1。
