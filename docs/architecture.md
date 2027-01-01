# Hearth 專案架構

執行指令與環境需求見 [README](../README.md)。協作規則從 [AGENTS.md](AGENTS.md) 開始。部署、憑證和備份見[本機部署](self-hosting.md)。

## 程式分工

| 位置 | 職責 | 新功能放置方式 |
| --- | --- | --- |
| [app](../src/app) | 路由、權限入口、版面和 API | 路由專用的畫面放在對應的 `page.tsx` 旁，HTTP 入口放在 `api/*/route.ts` |
| [features](../src/features) | 跨頁資料流程及功能組合 | Google 登入在 `auth`，總覽和示範帳本在 `overview`，導覽、預設值、外觀和讀寫在 `workspace` |
| [components/ui](../src/components/ui) | 可重用介面、互動與樣式 | 使用[元件分層](ui-spec.md#元件分層)，從公開入口匯出，在 [examples.tsx](../src/app/ui/examples.tsx) 加入範例 |
| [domain](../src/domain) | 前後端共用資料規則 | 帳號驗證、偏好、板面配置、行程週期和記帳計算。純函式只依賴本層與外部套件 |
| [server](../src/server) | 身分驗證、授權、資料庫和備份 | [http.ts](../src/server/http.ts) 處理來源、請求上限與錯誤。[config.mjs](../src/server/config.mjs) 決定資料目錄和啟動設定 |

[靜態檢查](../scripts/check/ui.mjs) 隨 `npm run lint` 執行。UI 和伺服器各自可引用 domain，兩者互不依賴。features 可使用 UI、domain 與伺服器匯出的型別，透過 HTTP 讀寫資料。展示專用的成員、行程與圖表樣本集中在 [ui/fixtures](../src/app/ui/fixtures)。

## 新增功能時

先找現有功能的入口，只建立這次會用到的檔案。相同功能跨頁共用的資料流程放在 `src/features/<功能>/`。單一路由使用的畫面放在該頁旁。元件與對應的 `.module.css` 放在同一個資料夾。

以行事曆為例，[頁面](../src/app/%28protected%29/calendar/page.tsx)檢查登入，[畫面](../src/app/%28protected%29/calendar/calendar-view.tsx)串接資料，[行事曆元件](../src/components/ui/workspaces/household/calendar-workspace.tsx)負責呈現和操作。總覽和行事曆共用[週期計算](../src/domain/calendar.ts)，日期邊界由[規則測試](../tests/domain/calendar.spec.ts)覆蓋。

伺服器端由 [API](../src/app/api) 呼叫 [services](../src/server/services) 處理工作區、系統與備份。服務可用 [auth](../src/server/auth) 檢查身分，兩者均可使用 [db](../src/server/db) 的連線、集合和欄位規則。資料庫層不依賴驗證流程或上層服務。

## 從請求到畫面

1. [根版面](../src/app/layout.tsx) 讀取外觀偏好。`(public)` 頁面共用載入畫面。`(protected)` 頁面在串流回應前各自檢查登入狀態及權限，保留 HTTP 狀態碼。群組名稱只用於檔案分類，不會出現在網址中。
2. [系統管理](../src/app/%28protected%29/system/page.tsx) 將未登入訪客導向登入頁，已登入且完成設定的一般成員收到 403。權限由[管理 API](../src/server/services/system.ts) 再次驗證。未知路由回傳 404。可直接開啟 `/403` 和 `/404` 檢視畫面。
3. [useWorkspace](../src/features/workspace/use-workspace.ts) 向 [workspace API](../src/app/api/workspace/route.ts) 讀取個人資料。首次讀取時顯示載入或重試，取得資料後交給工作區元件。寫入由[伺服器](../src/server/services/workspace.ts) 驗證並保存。
4. 路由錯誤使用 [error.tsx](../src/app/error.tsx)，找不到頁面和權限不足分別由 [not-found.tsx](../src/app/not-found.tsx) 和 [forbidden.tsx](../src/app/forbidden.tsx) 處理。升級 Next.js 時確認 `authInterrupts` 支援情況，並驗證 HTTP 狀態碼與畫面。

## 驗收與維運

- `npm run check` 執行程式與樣式檢查、型別檢查及建置。已經有服務使用本機建置時，請在獨立目錄驗收。
- [瀏覽器測試](../tests/ui) 用 `npm run test:ui`，登入測試的隔離環境見[UI 規格](ui-spec.md#登入後的回歸測試)。[伺服器測試](../tests/server) 使用 `npm run test:backups` 或[本機 HTTPS 整合測試](self-hosting.md#本機-https-整合測試)。
- [規則測試](../tests/domain) 涵蓋週期和帳期。畫面基準圖只放在 [baselines](../tests/ui/baselines)。[專案檢查](../scripts/check/project.mjs) 會掃描未納入 Git 的檔案、密鑰檔名、日誌與文件連結。
- [scripts](../scripts) 的 `db/` 管理資料庫與管理員，`backup/` 處理備份及還原，`check/` 執行靜態檢查。Windows 排程使用的 `host.mjs` 和安裝程式留在該目錄第一層。
- [config](../config) 集中放置 Caddy、Playwright、Stylelint 設定和網站環境變數範本。執行期憑證、資料庫及備份留在專案外的資料目錄。
