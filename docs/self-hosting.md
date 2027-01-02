# Hearth 本機部署

每個站台可供個人或多位成員使用。Windows 上的 Next.js 只監聽迴圈位址，資料庫可選用 MongoDB Atlas 或本機 MongoDB。平時可用 [本機登入頁](http://127.0.0.1:3000/login)。公網部署另由 Caddy 接收 HTTPS，需手動啟用。

## MongoDB Atlas

本站已切換至 MongoDB Atlas。網站、背景服務、管理員指令和加密備份共用同一份設定。管理員可在[系統管理](http://127.0.0.1:3000/system)的「服務狀態」確認實際連線。網站仍由 Windows 主機執行。

- 設定放在 `%LOCALAPPDATA%\Hearth`，指定 `HEARTH_DATA_DIR` 時改用該目錄。`database.json` 內容為 `{"provider":"atlas"}`，`atlas.env` 只存放伺服器端的 `MONGODB_URI`。兩個檔案都留在受保護的資料目錄。設定更新後須重新啟動背景服務和網站。
- 連線使用 TLS，資料庫為 `hearth`，應用帳號只需該資料庫的 `readWrite`。本站使用標準三節點連線字串。如果公網出口 IP 改變，需更新 Atlas 的 IP 存取清單。如果 Atlas 節點位址改變，需同步更新連線字串。
- `npm run db:start` 檢查 Atlas 連線，`npm run db:stop` 會直接結束。兩者都不啟停雲端叢集。`npm run db:schema` 會略過未變更的驗證規則。若日後要修改既有集合的規則，請由具備 `collMod` 權限的維護帳號套用。
- 連線中斷時不會自動切回本機。遷移前的資料檔不包含切換後的更新。若要回復，先停站並備份 Atlas 的最新資料，在獨立目錄依下方程序還原及驗證，再更換資料來源。切換設定本身不會同步資料。
- 本機模式使用 `{"provider":"local"}`。全新測試與還原目錄沒有上述兩個設定檔時會使用本機模式。請勿將正式站的憑證複製到測試目錄。可用 `node tests/server/database.mjs` 離線測試連線設定和隔離行為。

## 安裝與啟動

在專案目錄使用 PowerShell。需要 Node.js 22 以上及 npm。本機資料庫模式另需 MongoDB Community Server。這台主機已安裝 MongoDB 8.2，`mongod.exe` 可從 PATH 執行。原有 27017 服務與 Hearth 相互獨立。

```powershell
npm ci
npm run db:start
npm run check
npm start
```

- 這台主機的管理員已建立。全新安裝才需在資料庫啟動後執行一次 `npm run admin -- you@example.com`。將範例換為本人的登入信箱。
- 指令顯示初始密碼檔的路徑。首次登入後至「設定 → 帳號與安全 → 變更登入密碼」修改，並刪除該檔。管理員忘記密碼時可在主機執行 `npm run admin -- you@example.com --reset`。會產生新的檔案並使舊工作階段失效。
- 管理員在「設定 → 空間與成員」建立成員，私下交付初始密碼。密碼長度為 8 到 256 個字元，需包含至少 1 個大寫英文字母與 1 個數字，且僅限英文字母、數字與英文半形符號。停用成員會立即撤銷存取權，資料和信箱保留。管理員直接新增的帳號已核准，首次登入仍須設定基本資料。
- 以上指令用於首次建置或未安裝開機工作的環境。這台電腦已安裝下方開機工作。開發或更新正式版時，先依下方步驟暫停自動啟動。
- 在啟動網站的終端按 Ctrl+C 可停站。`npm run db:stop` 正常關閉專用資料庫，使用前先停站。`npm run db:schema` 可重新套用驗證規則及索引。

## 註冊和 Google 登入

將[空白設定範本](../config/site.env.example)填入專案外的 `%LOCALAPPDATA%\Hearth\site.env`。若指定 `HEARTH_DATA_DIR`，改用該資料夾內的 `site.env`。資料夾只授權執行網站的帳戶與 SYSTEM。請勿將 OAuth 下載檔、密鑰或 `.env.local` 放進專案。

`npm start` 和 `npm run dev` 啟動時載入網站設定。已設定的程序環境變數優先。缺少檔案時仍可使用密碼登入和管理員建帳。更改設定後重新啟動服務。舊站更新前先備份，在下節的維護窗口中執行 `npm ci`、`npm run db:schema` 和 `npm run check`。

1. 本機 HTTP 測試讓 `HEARTH_ORIGIN` 留空，以 `http://127.0.0.1:3000` 開站。正式站使用 HTTPS 網域，例如 `https://home.example.com`，末尾不加斜線。反向代理須保留 Host 並覆寫 X-Real-IP。
2. 前往 [Google Cloud](https://console.cloud.google.com/auth/clients) 選取專案，在 Google Auth Platform 設定品牌、支援信箱和目標對象。Hearth 登入只要求 openid 和 email 兩項權限，依 [Google 測試模式例外規則](https://support.google.com/cloud/answer/15549945?hl=zh-Hant) 可略過測試使用者名單。在「用戶端」建立網頁應用程式 OAuth 用戶端，授權重新導向 URI 填入站台來源加 `/api/google`。本機範例為 `http://127.0.0.1:3000/api/google`。將用戶端 ID 和密鑰填入 `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`。[Google OAuth 說明](https://developers.google.com/identity/protocols/oauth2/web-server)
3. 向郵件供應商取得 `SMTP_HOST`、`SMTP_PORT`（465 直接 TLS 或 587 STARTTLS）、`SMTP_USER`、`SMTP_PASSWORD` 與核准的寄件信箱 `SMTP_FROM`。例如 Gmail 可用 `smtp.gmail.com`、465、完整 Gmail 地址和[應用程式密碼](https://support.google.com/accounts/answer/185833?hl=zh-Hant)。須先啟用兩步驟驗證，部分帳號無法建立應用程式密碼。
4. 自助註冊時驗證碼為六位數，十分鐘內最多試五次。重寄後使用最新驗證碼。管理員到「設定 → 空間與成員 → 成員管理」核准或拒絕。拒絕會刪除待審申請，可重新申請。
5. 首次以信箱及密碼登入後，新舊帳號都要設定用戶名、性別及年齡。用戶名經 NFKC 正規化及轉小寫後檢查唯一性，性別可選不透露。自助註冊的初始顯示名稱沿用用戶名，可另改顯示名稱。登入信箱不能直接修改。
6. 在「設定 → 帳號與安全 → 綁定 Google」選擇與登入信箱相同的 Google 帳號。之後用 Google 登入會比對已綁定的 Google 識別碼。未綁定、未核准或停用的帳號無法藉此進入。

## Windows 開機與維護

`Hearth Local Host` 由工作排程器在開機時觸發。宿主以目前使用者的一般權限執行，使用 [S4U](https://learn.microsoft.com/en-us/windows/win32/api/taskschd/ne-taskschd-task_logon_type)，不儲存 Windows 密碼。每 20 秒檢查資料庫連線與網站的 3000 埠。Atlas 模式會直接連線至雲端，僅本機模式會啟動 127.0.0.1 的 27018 服務。若連接埠被其他程式占用，請先查明原因。背景工作不會強制結束其他程式。

首次安裝時先完成建置、初始化資料庫與管理員。以下只需在新主機執行一次。請選擇全新的本機目錄。另以同一帳戶開啟系統管理員 PowerShell，執行最後一行以登記[開機觸發器](https://learn.microsoft.com/en-us/windows/win32/taskschd/boottrigger)。

```powershell
npm run backup:setup -- -Destination 'D:\Hearth-Backups'
npm run backup
npm run host:install
```

在 [系統管理](http://127.0.0.1:3000/system) 查看執行狀態。頁面每分鐘讀取一次，最近 75 秒沒有收到背景工作更新時會標示未偵測到服務。網站與資料庫都無法登入時，請直接查閱 `%LOCALAPPDATA%\Hearth\host.log`、`mongo.log` 與 Windows 工作排程器。背景程序異常退出時排程器每分鐘嘗試重啟。

更新前先執行 `npm run backup`。使用有權管理該工作的 PowerShell 在專案根目錄操作。

```powershell
Stop-ScheduledTask -TaskName 'Hearth Local Host'
Get-NetTCPConnection -State Listen -LocalPort 3000,27018 -ErrorAction SilentlyContinue
```

確認舊網站已停，若是手動開啟的終端請按 Ctrl+C。需要停止仍在執行的專用資料庫時，使用 `npm run db:stop`。一般更新可保留資料庫，若已停止則先用 `npm run db:start`。變更程式後執行以下指令。

```powershell
npm run db:schema
npm run check
if ($LASTEXITCODE -eq 0) { Start-ScheduledTask -TaskName 'Hearth Local Host' }
```

移動專案路徑、Node.js 或 mongod.exe 時須重新登記工作。長期停用時，可在工作排程器中停用並結束這項工作。

## 備份與還原

升級既有站台時，先執行 `npm run db:schema` 以允許新版面欄位與「一般」行程分類的顏色和篩選偏好。舊帳號無須搬移資料。總覽和系統管理的排列、寬高、隱藏項目分別存入 `users.preferences.overviewLayout` 與 `systemLayout`。主導覽和面板寬度獨立儲存。這些設定會隨帳號一起備份，編輯版面不會上傳記帳及行程內容。操作方法見 [UI 規格](ui-spec.md#可調整的版面)。

- 依 Windows 本機時區每天 03:00 建立自動備份。錯過時補做最近一個時段一次。失敗後每五分鐘重試。手動備份獨立計算，網頁按鈕每帳號每十分鐘最多使用五次。
- 這台主機的備份目錄為 `D:\Hearth-Backups`，金鑰為 `%LOCALAPPDATA%\Hearth\backup.key`。**請另存一份金鑰至安全的離線位置。** 若 C 槽損壞且無其他金鑰，D 槽備份無法解密。同機第二顆磁碟無法防止整機失竊或所有磁碟一起損壞。
- [備份程式](../src/server/services/backups.mjs) 使用 MongoDB 驅動讀取 `users` 和 `households`，包括停用帳號、待審申請、Google 綁定、密碼雜湊、個人收支、行程與偏好。這是應用資料的邏輯備份，兩個集合分開讀取，沒有跨集合交易保證。排除登入工作階段、嘗試次數、資料庫服務帳號及瀏覽器資料。索引與驗證規則由初始化指令重建。單份解壓後的資料上限為 64 MiB。
- BSON 壓縮後以 AES-256-GCM 加密。寫入暫存檔後讀回驗證，才正式命名並保留最近 14 份自動、10 份手動備份。失敗與損壞檔不計入汰換配額。檔名中的數字為 Unix 毫秒時間。可用 `npm run backup:verify` 重驗，頁面的「通過」表示檔案通過解密與內容檢查。還原演練另行執行。
- 僅管理員可使用 `GET /api/system` 和 `POST /api/system`。頁面不提供還原、刪除、任意路徑存取或金鑰下載。

### 在獨立資料庫演練還原

另開 PowerShell，選擇未使用的連接埠與全新的資料目錄。還原指令會拒絕覆寫既有帳號、登入工作階段、嘗試紀錄或已修改的空間。正式資料庫保持原狀。

```powershell
$base = Join-Path $env:LOCALAPPDATA 'Hearth'
$env:HEARTH_DATA_DIR = Join-Path $base ('recovery-' + [guid]::NewGuid().ToString('N'))
$env:HEARTH_MONGO_PORT = '27020'
$archive = Get-ChildItem -LiteralPath 'D:\Hearth-Backups' -Filter '*.hearth' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$key = Join-Path $base 'backup.key'
npm run db:start
if ($LASTEXITCODE -ne 0) { throw 'Database setup failed' }
npm run backup:restore -- $archive.FullName $key
if ($LASTEXITCODE -ne 0) { throw 'Restore failed' }
npm start -- --port 3200
```

在 [還原站](http://127.0.0.1:3200) 以該備份當時的帳號登入，核對成員和偏好。完成後按 Ctrl+C，於同一終端執行 `npm run db:stop`。確認是本次演練目錄再清理，並關閉測試終端。若需災難復原，先保留舊資料，在新主機或全新專用資料目錄進行上述還原。驗證成功後重新設定備份目的地並安裝開機工作。

## 資料與權限

預設資料夾為 `%LOCALAPPDATA%\Hearth`。資料在 `db`，MongoDB 記錄在 `mongo.log`。保護好 `mongo.json`，裡面含資料庫管理與應用程式兩組憑證。應用程式使用限於 hearth 資料庫的 readWrite 身分。此目錄初次建立時只允許目前 Windows 使用者與 SYSTEM 存取。主機帳戶有權讀取所有資料，請保護 Windows 登入。離線備份前先停站、停資料庫，再將整個受限資料夾複製到加密備份儲存裝置。還原時保留相同的權限與憑證，先驗證備份可用。設定頁的 JSON 匯出只含設定資料。

[MongoDB 文件驗證](../scripts/db/collections.mjs) 和 [索引初始化](../scripts/db/provision.mjs) 會在新實例啟動時套用。[API 資料格式](../src/server/db/schema.ts) 另限制信箱、欄位長度、頭像、時區和偏好值。

| 集合 | 主要欄位與用途 | 索引 |
| --- | --- | --- |
| users | 個人資料、角色、啟用狀態、scrypt 雜湊、帳號偏好、version 與 authVersion | profile.email 唯一，details.username、googleId 各自有稀疏唯一索引 |
| codes | OTP 驗證摘要、剩餘次數及到期時間 | expiresAt TTL |
| households | 單筆 home，含名稱、時區與 version | _id 唯一 |
| sessions | 工作階段識別碼、tokenHash、userId、authVersion、裝置、建立與到期時間 | tokenHash 唯一、userId、expiresAt TTL |
| attempts | 時間窗與來源或帳號的雜湊鍵、嘗試次數、到期時間 | _id 唯一、expiresAt TTL |

- `POST /api/session` 以信箱或用戶名驗證密碼，`DELETE /api/session` 登出。登入次數以十分鐘為一個時間窗，每個帳號最多 10 次，每個來源最多 40 次。工作階段有效七天，過期時 API 立即拒絕，MongoDB 再以 TTL 清理。
- `GET /api/workspace` 傳回目前帳號、成員、空間和自己的工作階段。若尚無空間資料，工作區使用預設名稱和 Asia/Taipei 時區。一般成員看不到其他人的電子郵件。備註、年齡和性別僅供本人查看。
- `PATCH /api/workspace` 接收 records、review、user、preferences、home、addMember、removeMember、password、revoke 其中一種操作。空間名稱與時區為個人設定。只有管理員能審核或增減成員。身分取自伺服器工作階段，X-Hearth-User 只用來確認分頁上的帳號仍相同。更新個人資料與空間時以 version 檢查衝突。密碼更換或帳號停用會增加 authVersion。
- `preferences` 只更新當前帳號的 `users.preferences`，依[偏好格式](../src/domain/preferences.ts)按欄位寫入，互不覆蓋其他欄位。行事曆和記帳偏好由新版介面在寫入時附帶原始值 `expected`，尚未儲存的組別傳 `null`。伺服器在同一次條件更新檢查原始值，任一組不符就回傳 409，該次請求不寫入。介面重新讀取並合併未改欄位，同欄衝突先核對。其他偏好與未附帶原始值的舊版請求仍以最後一次成功寫入為準。外觀、側欄、導覽與日期語言、時間格式、總覽期間及圖表、行事曆檢視、分類篩選及色彩即時儲存。設定頁的記帳與行事曆表單需按「儲存變更」。本機舊版帳號已有的偏好僅在伺服器缺少該組設定時匯入。更新舊部署時先執行 `npm run db:schema`。
- 登入前的外觀及元件庫的預覽尺寸以本機 Cookie 保留。登入後以帳號為準。英文選項套用於導覽與部分日期格式，操作文字保留繁體中文。
- 收支和行程存於登入者的 users.records，每次按 recordVersion 檢查更新，整份寫入上限為 2 MiB。同一帳號的其他裝置重新載入後可見。標註成員不分享資料。管理員介面也看不到其他人的紀錄，擁有主機或備份金鑰的人仍能存取底層資料。
- 舊版 localStorage 的明文資料仍可能被同一瀏覽器設定檔的使用者讀取。請在原裝置與原網址用本人帳號登入，在總覽選擇匯入。確認後上傳到帳號，成功後移除相符的舊副本。若有重複識別碼，保留原資料並停止匯入。

## 日後以公網 IPv4 存取

目前僅備妥設定。以下步驟會讓網站對外提供服務，確定要開放後才執行。先改掉初始密碼、備份及更新主機，檢查路由器是否已存在舊的連接埠映射、DMZ 或遠端管理規則。

1. 確認路由器 WAN 擁有可從外部連入的公網 IPv4。若經過電信商 CGNAT，先向電信商申請可入站的公網 IP。為這台電腦保留固定內網位址。
2. 本機 Caddy 2.11.9 路徑在下方。另一台電腦可從 [Caddy 官方發行頁](https://github.com/caddyserver/caddy/releases) 取得相符版本。先停止原先的本機 Next.js。在同一個 PowerShell 設定實際 IP，使用純 IPv4 數字，無協定和路徑。

   ```powershell
   $env:HEARTH_PUBLIC_IP = Read-Host 'Public IPv4'
   $env:HEARTH_ORIGIN = "https://$env:HEARTH_PUBLIC_IP"
   $caddy = Join-Path $env:LOCALAPPDATA 'Hearth\caddy\caddy.exe'
   & $caddy validate --config config/Caddyfile --adapter caddyfile
   npm run db:start
   npm start
   ```

3. 路由器只映射 TCP 80 到主機 80，以及 TCP 443 到主機 443。Windows 防火牆只允許 Caddy 接收這兩個埠。不要映射 3000、2019、27017、27018 或測試埠，也不要設定 DMZ。80 供 HTTP-01 驗證及 HTTPS 轉址使用，續期也需要它。
4. 另開一個 PowerShell，在專案目錄輸入同一個 IP，再啟動 Caddy。

   ```powershell
   $env:HEARTH_PUBLIC_IP = Read-Host 'Public IPv4'
   & "$env:LOCALAPPDATA\Hearth\caddy\caddy.exe" run --config config/Caddyfile --adapter caddyfile
   ```

5. 用手機行動網路開啟 `https://公網IPv4/login`，確認瀏覽器信任憑證且 IP 相符，再登入。此模式只允許設定的 HTTPS 來源呼叫 API。家中使用同一個 IP 需要路由器支援 NAT loopback。若公網 IP 改變，更新兩個終端的設定並重啟服務，重新確認憑證及書籤。停用對外服務時也要撤掉路由器和防火牆規則。

[公網 Caddyfile](../config/Caddyfile) 指定 [Let's Encrypt 的 shortlived IP 憑證](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability)，有效 160 小時。讓 Caddy 持續運行、保留資料目錄並監看續期紀錄。[default_sni](https://caddyserver.com/docs/caddyfile/options#default-sni) 讓路由器轉送後、未提供 SNI 的 IP 連線選用公網 IP 憑證。公網設定擋下 /ui，並只轉交網站請求到 127.0.0.1:3000。

## 本機 HTTPS 整合測試

先完成 `npm run check`，確認測試用的 3101、8443 和 27019 可用。在專案目錄開兩個 PowerShell。第一個只執行本機測試代理，監聽 127.0.0.1:8443，使用內部憑證，不修改系統信任清單。

```powershell
& "$env:LOCALAPPDATA\Hearth\caddy\caddy.exe" run --config config/Caddyfile.local --adapter caddyfile
```

第二個使用全新的暫存資料夾與本機 MongoDB。[整合測試](../tests/server/backend.mjs) 會自行加上 `integration` 子目錄，因此執行測試時指定上一層路徑。

```powershell
$testRoot = Join-Path $env:TEMP ('hearth-test-' + [guid]::NewGuid().ToString('N'))
$env:HEARTH_DATA_DIR = Join-Path $testRoot 'integration'
$env:HEARTH_MONGO_PORT = '27019'
$env:NODE_EXTRA_CA_CERTS = Join-Path $env:APPDATA 'Caddy\pki\authorities\local\root.crt'
npm run db:start
if ($LASTEXITCODE) { throw '測試資料庫啟動失敗' }
try {
  npm run admin -- test-admin@example.com
  if ($LASTEXITCODE) { throw '測試帳號建立失敗' }
  $env:HEARTH_DATA_DIR = $testRoot
  npm run test:backend
} finally {
  $env:HEARTH_DATA_DIR = Join-Path $testRoot 'integration'
  npm run db:stop
}
```

確認測試資料庫已停止，刪除本次建立的 `$testRoot`，再關閉兩個測試終端。
