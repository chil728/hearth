# Hearth 專案架構

執行指令與環境需求見 [README](../README.md)。部署、憑證和備份見[本機部署](self-hosting.md)。

## 程式分工

| 位置 | 職責 | 新功能放置方式 |
| --- | --- | --- |
| [app](../src/app) | 路由、權限入口、版面和 API | 路由專用的畫面放在對應的 `page.tsx` 旁，HTTP 入口放在 `api/*/route.ts` |
| [features](../src/features) | 跨頁資料流程及功能組合 | Google 登入在 `auth`，總覽和示範帳本在 `overview`，導覽、預設值、外觀和讀寫在 `workspace` |
| [components/ui](../src/components/ui) | 可重用介面、互動與樣式 | 使用[元件分層](ui-spec.md#元件分層)，從公開入口匯出，在 [examples.tsx](../src/app/ui/examples.tsx) 加入範例 |
| [domain](../src/domain) | 前後端共用資料規則 | 帳號欄位驗證、偏好格式、模組配置，只依賴本層與外部套件 |
| [server](../src/server) | 身份驗證、授權、資料庫和備份 | 在伺服器檢查權限與輸入，僅回傳畫面需要的資料 |

[靜態檢查](../scripts/check-ui.mjs) 隨 `npm run lint` 執行。UI 和伺服器各自可引用 domain，兩者互不依賴。features 可使用 UI、domain 與伺服器匯出的型別，透過 HTTP 讀寫資料。展示專用的成員、行程與圖表樣本集中在 [ui/fixtures](../src/app/ui/fixtures)。

## 從請求到畫面

1. [根版面](../src/app/layout.tsx) 讀取外觀偏好。`(public)` 頁面共用載入畫面。`(protected)` 頁面在串流回應前各自檢查登入狀態及權限，保留 HTTP 狀態碼。群組名稱只用於檔案分類，不會出現在網址中。
2. [系統管理](../src/app/%28protected%29/system/page.tsx) 將未登入訪客導向登入頁，已登入且完成設定的一般成員收到 403。權限由[管理 API](../src/server/system.ts) 再次驗證。未知路由回傳 404。可直接開啟 `/403` 和 `/404` 檢視畫面。
3. [useWorkspace](../src/features/workspace/use-workspace.ts) 向 [workspace API](../src/app/api/workspace/route.ts) 讀取個人資料。首次讀取時顯示載入或重試，取得資料後交給工作區元件。寫入由[伺服器](../src/server/workspace.ts) 驗證並保存。
4. 路由錯誤使用 [error.tsx](../src/app/error.tsx)，找不到頁面和權限不足分別由 [not-found.tsx](../src/app/not-found.tsx) 和 [forbidden.tsx](../src/app/forbidden.tsx) 處理。升級 Next.js 時確認 `authInterrupts` 支援情況，並驗證 HTTP 狀態碼與畫面。

## 驗收與維運

- `npm run check` 執行程式與樣式檢查、型別檢查及建置。已經有服務使用本機建置時，請在獨立目錄驗收。
- [瀏覽器測試](../tests/ui) 用 `npm run test:ui`，登入測試的隔離環境見[UI 規格](ui-spec.md#登入後的回歸測試)。[伺服器測試](../tests/server) 使用 `npm run test:backups` 或[本機 HTTPS 整合測試](self-hosting.md#本機-https-整合測試)。
- [scripts](../scripts) 保存資料庫、管理員、備份與主機指令。[deploy](../deploy) 保存反向代理設定。執行期憑證、資料庫及備份留在專案外的資料目錄。
