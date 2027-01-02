# UI 規格

[Anti-slop UI rules](anti-slop-ai.md) 決定全站 UI 的優先順序。

## 色彩

[tokens.css](../src/app/tokens.css) 是色值來源。淺色頁面底色為 `#FAFAFA`，深色為 `#141415`。預設跟隨裝置，選擇淺色或深色後由[根版面](../src/app/layout.tsx)讀取顯示偏好。[外觀設定](../src/features/workspace/appearance.ts)同步顯示偏好，元件預覽限於自己的容器。

天空藍 `#0EA5E9` 用於品牌與圖表。`tone` 表達用途，`variant` 區分強調程度。每組操作只有一個主要動作。按鈕、圖示按鈕、確認框、徽章及通知共用語意。選取與鍵盤焦點各自獨立。

| 用途 | 實心底與前景 | 範例 |
| --- | --- | --- |
| `info` | `#0369A1` 白字 | 儲存、建立行程 |
| `success` | `#15803D` 白字 | 核准加入 |
| `warning` | `#F97316` 配 `#18181B` | 覆寫草稿、捨棄並離開 |
| `danger` | `#DC2626` 白字 | 確認刪除 |
| `neutral` | 主題中性底與正文色 | 取消、返回 |

| Token | 用途 |
| --- | --- |
| `--color-bg` | 頁面背景 |
| `--color-surface` | 需要獨立表面的對話框、選單或自成一體的物件 |
| `--color-surface-subtle`、`--color-field-hover`、`--color-popup` | 欄位底色、移入回饋、浮層表面 |
| `--color-text`、`--color-text-muted` | 主要文字與有必要的次要資訊 |
| `--color-line`、`--color-control-border` | 偶爾使用的細分隔線與必須辨識的控制項邊界 |
| `--color-accent-primary`、`--color-accent-secondary` | 天空藍和柑橘橙的基準色 |
| `--color-accent-primary-text`、`--color-accent-secondary-text` | 適合目前主題背景的天空藍與柑橘橙文字色 |
| `--color-on-accent` | 橙底上的深色文字 |
| `--color-action`、`--color-on-action` | 主要操作深藍與白色前景 |
| `--color-focus` | 鍵盤焦點環 |
| `--color-segment-track`、`--color-segment-selected`、`--color-segment-text` | 分段軌道、單層選取面與前景 |
| `--color-switch-off`、`--color-switch-thumb` | 關閉軌道與開關滑塊 |
| `--tone-solid`、`--tone-on-solid`、`--tone-edge`、`--tone-soft`、`--tone-fg` | 由 `data-tone` 對應的實心底、前景、邊界、淺底及文字 |
| `--color-success`、`--color-warning`、`--color-danger` | 有文字標示的狀態 |

正文與必要的輔助文字以 4.5:1 為目標。大型文字、可操作控制項的必要邊界和焦點指示以 3:1 為目標。主要操作深藍與白色對比約為 5.93:1。狀態同時用文字或有無障礙名稱的圖示表達。

## 版面與排版

- 以單欄為窄螢幕預設。頁面左右留白從 16 px 增至 32 px，清單和圖表利用可用寬度，編輯區依內容限制欄寬。寬螢幕只有在並排能幫助理解或比較時才增加欄位。
- 間距以 4、8、12、16、24、32、48、64 px 為基準。同組內容靠近，跨組優先用留白。
- 使用隨專案提供的 Noto Sans TC Variable，以 Microsoft JhengHei 和系統無襯線字體為備援。程式碼用 Cascadia Mono、Consolas 或系統等寬字體。數字需要縱向比較時使用等寬數字。
- 使用語意化的頁面標題及區塊標題。標題用人看得懂的事項名稱，必要的數量或狀態放在最相關的位置。
- 頁面區塊外距 24–48 px。元件預覽左右內距 20 px，窄螢幕 16 px。標籤與欄位相隔 6 px，表單欄位相隔 16 px，分組相隔 24 px。側欄在 768 px 以下含 768 px 收入抽屜，預覽從 960 px 起可排兩欄。

| 字體用途 | 字級 / 行高（px） | 字重 |
| --- | --- | --- |
| 頁面標題 | 32 / 40 | 700 |
| 區塊標題 | 20 / 28 | 600–700 |
| 正文 | 16 / 25.6 | 400 |
| 中型控制項 | 14 / 21 | 文字 400，操作 500–600 |
| 輔助文字、程式碼 | 14 / 22.4 | 400 |

| 單行尺寸 | 字級（px） | 最小高度（px） | 一般水平內距（px） |
| --- | --- | --- | --- |
| sm | 14 | 30 | 8 |
| md（預設） | 14 | 36 | 12 |
| lg | 16 | 44 | 16 |

窄螢幕（768 px 以下）按鈕與分段最小高度為 34／40／46 px，輸入框、日期、時間與欄位型選擇器為 38／44／48 px。文字放大時依行高及內距增加。觸控環境以透明熱區補足獨立按鈕的 44 px 點擊範圍。一般控制項圓角 8 px，面板 12 px，圖示按鈕、分段控制和滑桿使用全圓角。

## 元件分層

[公開入口](../src/components/ui/index.ts) 維持 `@/components/ui`。庫內用相對路徑直接引用實作，僅使用同層或表中更上方的檔案。層級依賴由 [ui.mjs](../scripts/check/ui.mjs) 檢查。

| 目錄 | 職責 | 例子 |
| --- | --- | --- |
| `foundations` | 共用樣式與工具 | 控制項底層樣式、圖示路徑、時間格式 |
| `primitives` | 基礎輸入及顯示 | Button、TextField、Switch、SearchField |
| `composites` | 可獨立使用的複合元件 | Dialog、DatePicker、Tabs、DataTable |
| `patterns` | 多個頁面共用的操作與版面 | WorkspaceShell、PageStatus、FormActions、ConfirmDialog、ModuleBoard |
| `workspaces` | 具體功能與資料呈現 | 總覽、行事曆、設定、系統管理、登入 |

[複合元件](../src/components/ui/composites) 依用途分為 `display`、`feedback`、`forms`、`layout`。[工作區](../src/components/ui/workspaces) 的 `account` 放登入、歡迎頁和初始設定，`household` 放總覽與行事曆，`management` 放偏好、設定和系統管理，`catalog` 放展示頁專用範例。

## 元件與互動

- 網頁只從 [元件庫](../src/components/ui/index.ts) 的公開入口 `@/components/ui` 取用 UI。頁面負責資料與組合，尺寸用 `size="sm" | "md" | "lg"`，版面用 `Stack`、`Grid` 等元件的間距選項。缺少樣式或行為時先在庫內擴充，再加入 [/ui 範例](../src/app/ui/examples.tsx)。
- `npm run lint` 會檢查庫外的原生 JSX、樣式覆寫和直接匯入。根版面的 `html`、`body`、字體與全站 CSS 保留在 `src/app`。
- 使用 [shadcn.io 的 Google Material Symbols](https://www.shadcn.io/icons/material-symbols) 圓角版。只取需要的 SVG 路徑，加入 [圖示表](../src/components/ui/foundations/symbols.ts)，保留 [Apache 2.0 授權](licenses/material-symbols-LICENSE.txt)。圖示用來辨識導覽和操作，避免在每個標題或段落加圖示。範例頭像取自 Pablo Stanley 的 [Open Peeps](https://www.dicebear.com/styles/open-peeps/)（CC0）。
- 圖表接受標籤唯一的 `{ label, value }` 陣列，數值為非負數，缺值傳 `null`。折線在缺值處中斷，環形圖在缺少任何一項時隱藏占比。
- 輸入框、搜尋、選單與選擇器採用共用的無框中性底色，彈出面板用陰影區隔。鍵盤焦點保留 2 px 橙色指示和 3 px 預設外距。強制色彩模式保留辨識控制項所需的系統邊界。
- 表單保留語意與鍵盤行為。選單、日期、時間、色彩、數字步進、驗證與提示皆由庫內元件呈現，避免觸發瀏覽器內建選擇器或提示框。日期用年、月、日，時間採 24 小時制。
- 個人資料等以閱讀為主的頁面，先顯示資料摘要。進入編輯才呈現可調欄位。標籤放在欄位上方，說明與錯誤和欄位共用一個格子。日期與時間等成對欄位在空間不足時依序疊排。二元設定用開關，少量互斥選項用分段，文字才用輸入框。
- `SegmentedControl` 用中性軌道和內縮 2 px 的單層選取面，淺色用 `#34343C`、深色用 `#E4E4E7`，無雙框與投影。帳本和日週月使用相同的 sm 規格。`Switch` 中型 40 × 22 px、大型 44 × 24 px，滑塊四周 3 px。關閉使用中性軌道，開啟使用操作色。
- `SearchField` 沿用欄位的 8 px 圓角和內距。鍵盤快捷鍵合為一組，觸控隱藏。輸入文字後改用清除鍵，Esc 清除並保留焦點。中文組字和彈窗期間不攔截快捷鍵。
- 單選鈕選取後為藍環白心。滑桿軌道 8 px，把手 18 px，拖曳範圍保留整個控制項高度。色相把手與彩帶中心對齊。數字欄位將加減鍵收在數字兩側。
- 通知分一般、成功、警告、錯誤，預設顯示 4 秒，滑鼠停留或取得焦點時暫停。對話框確認後將結果交給 Toast，欄位錯誤保留在輸入處。Drawer 可由左、右或底部進入，Popover 放置與觸發處有關的簡短資訊。
- 主要按鈕使用實色底和動詞標籤。次要動作視上下文使用文字按鈕或連結。連結以底線等可辨識的方式呈現。
- 同類控制項維持一致的視覺與鍵盤操作。一般觸控操作以 44 × 44 px 為目標。使用 `:focus-visible` 顯示焦點，並給圖示按鈕可讀的名稱。
- 表單欄位有可見且與輸入框關聯的標籤。錯誤就近說明怎樣修正，並提供給輔助技術。對話框開啟後將焦點放入其中，關閉後返回觸發控制項。
- 以列表和區塊處理一般內容。只有需要辨識單一物件時才用卡片。反覆出現的結構先用對齊和間距。
- 載入、空白和失敗狀態用簡短文字表明當前狀況，有可執行的下一步時才顯示操作。資料缺失用 `—`，數值確定為零才顯示 `0`。
- 動畫限於解釋操作結果或位置變化。移入、按壓約 140 ms，分段切換、抽屜約 220 ms。位移、縮放與透明度優先，拖曳時不延遲位置。遵從 `prefers-reduced-motion`，頁面內容進入視窗時直接可見。

## 工作區與插畫

- 總覽、行事曆、設定與系統管理共用頂欄和主導覽。一般頂欄高度 64 px，窄版為 56 px。目前主導覽項目以中性底、主文字和藍色圖示標示。
- 登入頁、空帳本、403 和 404 使用 [HearthLandscape](../src/components/ui/primitives/hearth-landscape.tsx)。插畫跟隨全站主題，雲、山、樹、窗燈與湖面只回應指標或觸控。減少動態效果時保留日夜配色並停止位移、炊煙與漣漪。插畫不承載操作或必要資訊。
- [公開素材](../public/ui) 由元件或樣式直接引用。`npm run lint` 會檢查遺失或未使用的素材。文件圖片和授權聲明分別放在 [assets](assets) 和 [licenses](licenses)。

## 可調整的版面

- 總覽與系統管理分別使用 `ModuleBoard`。總覽預設先顯示帳期和收支摘要，再並列近期收支和行程。系統管理將可用備份、排程、更新時間與手動備份放在頂部。自訂過的排序與欄位沿用帳號設定。
- 按「編輯版面」才顯示模組把手、位置選單和尺寸控制。編輯時暫時收起主導覽並暫停模組內的操作，以免拖曳時改動資料。
- 拖曳標題排序，或依次點選兩個標題交換位置。標題取得鍵盤焦點時，上下鍵排序，左右鍵換欄。位置選單可以將模組移到頂部或底部，也能設為半欄寬、填滿欄寬或自動高度。「模組」選單可以加回隱藏項目。至少保留一個模組。
- 左右欄的比例以及模組寬度隨可用空間縮放。工作區小於 720 px 時以單欄顯示，隱藏調寬及左右移欄。排序時保留桌機的欄位配置。每個模組高度預設跟隨內容，指定高度後可以在模組內捲動。「復原」逐步撤回最近 30 次編輯，「還原預設」重排目前頁面。按「儲存版面」才會寫入帳號。版面有改動時，取消會詢問要不要保留草稿。
- 主導覽、設定分類、月曆與篩選、行程詳情可直接拉動邊緣，放開即儲存。所有尺寸把手可用方向鍵微調，按 Shift 加大步幅，Home 和 End 跳到上下限，雙擊或按 Enter 還原。按 Esc 可取消進行中的拖曳。

## 載入、空白與錯誤

- 在 [/ui 的操作回饋分類](http://127.0.0.1:3000/ui?category=feedback) 比對整頁和局部狀態。用 `PageStatus` 顯示等待中的頁面名稱，失敗時提供 `message` 與重試操作。工作區初次讀取失敗可重新載入，局部失敗只重試該區。已經有資料時保留可用內容。
- 可預期版面的首次載入用 `PageStatus` 的 `skeleton` 或局部 `Skeleton`，選擇 `list`、`calendar`、`chart`、`profile` 或 `summary`。骨架先保留空間，160 ms 後才顯示，內容就緒即替換。單一 `role="status"` 說明載入範圍，造型略過讀屏。其他等待用 `Loading`，不要同時放兩種指示。
- `EmptyState` 的 `message` 說明現況，`description` 提供建議，`action` 放下一步。行程等小區域使用 `compact`，讀取失敗使用 `error`。搜尋或篩選沒有結果時提供清除操作。圖表和表格沒有資料列時顯示空狀態，個別數值缺失仍用 `—`。
- `PageStatus code={404}` 與 `PageStatus code={403}` 將代碼放在湖畔小屋上空，標題也會朗讀代碼。點擊或觸碰插畫不觸發導覽，鍵盤可直接使用「回到首頁」。

## 共同操作流程

- 工作區使用 `WorkspaceShell` 提供導覽和標題，頁面傳入搜尋與操作。整頁載入、失敗或找不到內容使用 `PageStatus`。局部沒有資料使用 `EmptyState`，可解除篩選時提供清除操作。
- 收支、行程、成員和設定的編輯在對話框或抽屜內完成。開啟時焦點進入操作區，取消後回到原處。設定先顯示已儲存的內容，編輯時可從「其他設定」切換欄位，送出前顯示一併儲存的範圍。
- 有變更時，按取消、關閉、Esc、手勢關閉或離開工作區會先詢問「繼續編輯」、「捨棄並離開」或「儲存草稿」。未改動可直接退出。瀏覽器重新載入或關閉分頁使用原生離開提示。
- [草稿](../src/components/ui/patterns/unsaved-changes.tsx)按登入階段、帳號和編輯項目分開。明確儲存後只放在目前分頁的 `sessionStorage`。再次開啟同一編輯項目可接續，成功送出、刪除或明確捨棄後移除。登出或切換帳號會清除工作區草稿。密碼不可暫存，新增成員只保留名稱與電子郵件。若瀏覽器拒絕儲存，保留編輯內容並顯示錯誤。
- `FormActions` 將取消與送出靠右排列，刪除獨立靠左。放在表單之外時用 `form` 指向表單，直接執行動作則使用 `onConfirm`。等待寫入時顯示進度並停用重複操作。
- 相依的收支或行程以同一版號寫入。回應中斷先讀回比對，結果不明時不可自動重送。空間、偏好與個人資料是獨立操作，逐項更新已儲存的基準，失敗保持未完成草稿。其他分頁改到同一欄時先核對。登出或切換帳號直接清除原工作區。
- 送出後在欄位附近顯示錯誤，將焦點移至首個錯誤欄位。登入和設定以 [共用規則](../src/domain/account-fields.ts) 檢查電子郵件。
- 刪除行程、收支或移除成員時，使用 `ConfirmDialog` 指明對象和後果。取消或按 Esc 返回原操作，保留編輯草稿。行程刪除後可在通知中復原。

## 介面驗收

1. 在獨立開發目錄執行 `npm ci` 和 `npx playwright install chromium --only-shell`。若本機已架設正式站，請保留原站的 `.next`，依[部署指南](self-hosting.md)分開開發與正式建置。
2. 執行 `npm run check`。[Stylelint](../config/stylelint.config.mjs) 會檢查元件 CSS 的直接色碼、字級、圓角、陰影和工作區硬編碼高度，分層檢查限制跨元件選擇器。新增樣式優先重用 [tokens.css](../src/app/tokens.css)。
3. 執行 `npm run test:ui`。Playwright 從剛完成的建置啟動 127.0.0.1 的 3177 埠，測試後自動關閉。也可將 `UI_BASE_URL` 指向已啟動的本機測試站。測試使用登入頁和 `/ui` 的範例資料，不需要正式帳號。
4. [瀏覽器測試](../tests/ui/site.spec.ts) 使用桌機淺色與手機深色，並檢查平板側欄、鍵盤焦點、表單和刪除流程。axe 掃描涵蓋登入頁及九個展示分類。[控制項測試](../tests/ui/controls.spec.ts) 涵蓋 320、375、768、1366 px、三段字體尺寸、200% 文字、強制色彩與按鈕對比。螢幕閱讀器朗讀與觸控手感仍需人工驗收。
5. 在相同作業系統與瀏覽器版本比對截圖。先檢視系統暫存目錄中 `hearth-playwright-3177/` 的差異，確認預期變更後才使用 `npm run test:ui -- --update-snapshots` 更新[基準圖](../tests/ui/baselines)。完成後清除本次測試輸出。

### 登入後的回歸測試

[登入測試](../tests/ui/authenticated.spec.ts) 會更改初始密碼、建立收支和週期行程，並模擬部分失敗、慢回應與寫入成功後的斷線。另有[正式頁與展示頁對照](../tests/ui/control-checks.ts)及[管理頁恢復流程](../tests/ui/system-checks.ts)。每種螢幕尺寸各用一個全新資料目錄。在已建置的獨立開發目錄開啟 PowerShell，確認 3187 和 27029 埠可用。Playwright 會自動啟停測試站。

```powershell
$env:HEARTH_DATA_DIR = Join-Path $env:TEMP ('ui-audit-' + [guid]::NewGuid().ToString('N'))
$env:HEARTH_MONGO_PORT = '27029'
$env:HEARTH_ORIGIN = ''
$env:UI_BASE_URL = ''
$env:HEARTH_UI_AUDIT = '1'
npm run db:start
if ($LASTEXITCODE) { throw '測試資料庫啟動失敗' }
try {
  npm run admin -- audit-admin@example.com
  if ($LASTEXITCODE) { throw '測試帳號建立失敗' }
  npm run test:ui -- authenticated.spec.ts --project=desktop-light
} finally {
  npm run db:stop
}
```

確認資料庫已停止後，刪除這次建立的暫存目錄和測試輸出，關閉測試終端。驗收手機深色版時，將 `desktop-light` 換成 `mobile-dark`，從頭執行。
