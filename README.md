<div align="center">
  <img src="src/app/icon.svg" alt="Hearth 標誌" width="56" height="56" />
  <h1>Hearth</h1>
  <p>為個人與家庭打造的自架式記帳與行事曆空間。記錄每日收支、檢視支出分類、安排近期行程，資料保留在自己的本機 MongoDB。</p>
  <p>
    <a href="#介面預覽">介面預覽</a> |
    <a href="#產品特色">產品特色</a> |
    <a href="#設計系統">設計系統</a> |
    <a href="#系統架構">系統架構</a> |
    <a href="#快速開始">快速開始</a> |
    <a href="docs/self-hosting.md">部署指南</a>
  </p>
</div>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hearth-hero-dark.jpg" />
    <img src="docs/assets/hearth-hero-light.jpg" alt="Hearth 湖畔小屋插畫橫幅，會隨系統主題自動切換日間與夜間配色" width="100%" />
  </picture>
  <br />
  <sub>橫幅會隨系統與 GitHub 淺色／深色主題自動切換日夜場景</sub>
</p>

## 產品特色

Hearth 採用單機優先、無 Docker 的執行架構，介面建立在自訂五層 UI 元件庫與嚴格的視覺規範之上。可單人使用，也可由管理員在同一站台審核與管理多位成員。

| 面向 | 設計重點 |
| --- | --- |
| 日常記帳與總覽 | 個人收支摘要、每日收支趨勢圖、支出分類環形圖與收支明細整合於同一工作區，支援示範帳本（`/?demo=1`）獨立試用。 |
| 行程規劃與重複規則 | 提供日、週、月三種檢視、分類篩選、成員標註與自訂重複規則（間隔天數、每月指定日、每週指定星期），跨年與跨月邏輯由總覽與行事曆共用。 |
| 可自訂版面 | 總覽與系統管理支援拖曳或方向鍵排序、跨欄移動、調整寬高與隱藏模組，保留最近 30 次復原步驟；側欄與面板邊緣皆支援拖曳與鍵盤微調，設定跟隨帳號同步。 |
| 帳號安全與資料隔離 | `scrypt` 密碼雜湊、SHA-256 工作階段雜湊與 7 天 TTL、`authVersion` 即時撤銷、10 分鐘滑動視窗限流、PKCE S256 Google OAuth 綁定與信箱 OTP 註冊審核。收支與行程依帳號獨立存放於 MongoDB，以 `recordVersion` 做樂觀鎖保護；標註成員不會跨帳號分享行程。 |
| 本機守護與加密備份 | 透過 Windows 排程工作 `Hearth Local Host` 自動啟動與監看 Next.js 和 MongoDB，每日 03:00 產生 BSON 壓縮與 AES-256-GCM 加密備份，寫入後讀回驗證（保留最近 14 份自動、10 份手動）。 |

## 介面預覽

以下畫面取自專案的 Playwright 視覺回歸基準圖（`tests/ui/site.spec.ts-snapshots/`），皆為虛擬示範資料，涵蓋淺色桌面版與深色行動版。

### 總覽與個人收支

收支結餘、每日趨勢（長條／折線切換）、近期收支明細、月曆與支出分類並排呈現；行動版自動重排為單欄並切換為週次日期列。

<table>
  <tr>
    <td width="76%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/HouseholdDashboard-desktop-light-win32.png" alt="總覽與個人收支淺色桌面版" width="100%" />
    </td>
    <td width="24%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/HouseholdDashboard-mobile-dark-win32.png" alt="總覽與個人收支深色行動版" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>淺色桌面版：<code>HouseholdDashboard</code></sub></td>
    <td align="center"><sub>深色行動版</sub></td>
  </tr>
</table>

### 行事曆工作區

左側集中月曆、分類與參與者篩選，右側呈現時間軸與目前時刻線；窄螢幕將篩選收合並提供快速新增入口。

<table>
  <tr>
    <td width="76%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/CalendarWorkspace-desktop-light-win32.png" alt="行事曆工作區淺色桌面版" width="100%" />
    </td>
    <td width="24%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/CalendarWorkspace-mobile-dark-win32.png" alt="行事曆工作區深色行動版" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>淺色桌面版：<code>CalendarWorkspace</code></sub></td>
    <td align="center"><sub>深色行動版</sub></td>
  </tr>
</table>

### 設定工作區與 UI 元件庫

設定頁集中個人資料、帳號安全、外觀主題、行事曆、記帳偏好與成員管理並支援關鍵字搜尋；`/ui` 展示頁收錄各分類元件，支援 `Ctrl + K` 搜尋、尺寸預覽與程式碼複製。

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/SettingsWorkspace-desktop-light-win32.png" alt="設定工作區淺色桌面版" width="100%" />
    </td>
    <td width="50%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/basics-desktop-light-win32.png" alt="UI 元件庫展示頁淺色桌面版" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>設定工作區：<code>SettingsWorkspace</code></sub></td>
    <td align="center"><sub>UI 元件庫展示頁：<code>/ui</code></sub></td>
  </tr>
</table>

### 登入與雙主題入口

登入頁結合即時切換主題的 `HearthLandscape` 插畫、帳號密碼與 Google OAuth 入口，並在行動版保留完整的觸控間距。

<table>
  <tr>
    <td width="76%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/login-desktop-light-win32.png" alt="Hearth 登入頁淺色桌面版與日間湖畔小屋插畫" width="100%" />
    </td>
    <td width="24%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/login-mobile-dark-win32.png" alt="Hearth 登入頁深色行動版與夜間湖畔小屋插畫" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>淺色桌面版登入頁：<code>/login</code></sub></td>
    <td align="center"><sub>深色行動版登入頁</sub></td>
  </tr>
</table>

## 設計系統

介面以 [anti-slop-ai.md](anti-slop-ai.md) 為最高原則，搭配 [UI 規格](docs/ui-spec.md) 與 [CSS 色彩變數](src/app/tokens.css)，避免裝飾性漸層、過度包裝的卡片與重複分隔線，讓排版與留白承擔資訊層級。

| 項目 | 規格 |
| --- | --- |
| 頁面底色 | 淺色 `#FAFAFA`，深色 `#141415`（中性石墨，跟隨裝置主題或帳號偏好） |
| 品牌與操作色 | 天空藍 `#0EA5E9` 用於品牌與圖表；深藍 `#0369A1` 用於主要操作與實心選取狀態（與白色前景對比約 `5.93:1`）；柑橘橙 `#F97316` 用於重點提示與 `:focus-visible` 鍵盤焦點環 |
| 字體 | 隨專案提供 `Noto Sans TC Variable`，搭配 Microsoft JhengHei 與系統無襯線字體備援；縱向比較數字採用等寬數字 |
| 圖示 | Google Material Symbols Rounded（由 [shadcn.io](https://www.shadcn.io/icons/material-symbols) 擷取 SVG 路徑集中於 [symbols.ts](src/components/ui/foundations/symbols.ts)） |
| 插畫 | [HearthLandscape](src/components/ui/primitives/hearth-landscape.tsx) 依主題切換日夜色彩，僅回應指標與觸控並尊重 `prefers-reduced-motion` |
| 無障礙 | 基於 React Aria Components，所有表單、選單、日期時間選擇器與對話框保留完整鍵盤操作與焦點回復，並以 `@axe-core/playwright` 持續掃描 |

### 五層元件庫架構

網站頁面一律從公開入口 [`@/components/ui`](src/components/ui/index.ts) 匯入元件，並透過 [`scripts/check-ui.mjs`](scripts/check-ui.mjs) 在 `npm run lint` 階段強制檢查跨層依賴與原生 JSX 邊界。

```text
foundations  →  primitives  →  components  →  patterns  →  workspaces
共用樣式與工具    基礎輸入顯示     獨立複合元件     跨頁操作版面   完整功能工作區
```

## 系統架構

```mermaid
flowchart LR
  Browser["瀏覽器 / 行動裝置"]
  subgraph Next["Next.js App Router (127.0.0.1:3000)"]
    Pages["頁面工作區<br/>/  /calendar  /settings  /system<br/>/welcome  /login  /register  /setup  /ui"]
    API["Route Handlers<br/>/api/session  /api/workspace  /api/system<br/>/api/google  /api/register  /api/setup"]
  end
  subgraph Local["本機服務 (無 Docker)"]
    Mongo["MongoDB (127.0.0.1:27018)<br/>users / households / sessions<br/>codes / attempts"]
    Host["Hearth Local Host<br/>程序守護與每日 03:00 備份"]
    Backup["AES-256-GCM 加密備份<br/>(.hearth 檔)"]
  end
  subgraph Optional["選用外部服務"]
    Google["Google OAuth 2.0<br/>(PKCE S256)"]
    SMTP["SMTP 郵件服務<br/>(OTP 驗證碼)"]
  end

  Browser --> Pages
  Browser --> API
  Pages --> API
  API --> Mongo
  API -. "選用" .-> Google
  API -. "選用" .-> SMTP
  Host --> Next
  Host --> Mongo
  Host --> Backup
  Mongo --> Backup
```

> 若日後需對外開放 HTTPS，可手動啟用 [deploy/Caddyfile](deploy/Caddyfile) 反向代理；步驟見[本機部署指南](docs/self-hosting.md#日後以公網-ipv4-存取)。

## 路由總覽

| 路由 | 說明 |
| --- | --- |
| `/` | 總覽，提供個人收支統計、記帳、分類圖表、明細與近期行程 |
| `/?demo=1` | 示範帳本，使用獨立的虛構交易並於切換後重設 |
| `/welcome` | 產品歡迎頁與視覺入口 |
| `/calendar` | 行事曆，支援日／週／月檢視、分類篩選、成員標註與自訂重複 |
| `/settings` | 個人資料、外觀主題、帳號安全、成員管理、行事曆與記帳偏好 |
| `/system` | 管理員查看服務狀態、資料庫容量、備份紀錄及驗證結果，或手動觸發備份 |
| `/login` | 使用電子郵件、用戶名或已綁定的 Google 帳號登入 |
| `/register` | 信箱 OTP 驗證後提交註冊申請，等待管理員審核 |
| `/setup` | 首次登入設定唯一用戶名、性別與年齡 |
| `/ui` | 共用 UI 元件庫互動展示頁，支援分類瀏覽、快捷鍵搜尋與程式碼複製 |

## 技術棧

| 類別 | 採用版本與工具 |
| --- | --- |
| 框架與語言 | Next.js `16.5.1`（App Router / Turbopack）、React `19.3.1`、TypeScript `5.9.3` |
| 介面與無障礙 | CSS Modules、Design Tokens（`tokens.css`）、React Aria Components `1.23.0` |
| 資料視覺化與日期 | Recharts `3.11.3`、`@internationalized/date` `3.12.4` |
| 字型與圖示 | `@fontsource-variable/noto-sans-tc` `5.3.2`、Google Material Symbols Rounded |
| 後端與驗證 | Next.js Route Handlers、MongoDB Node.js Driver `7.10.1`、Zod `4.6.7`、`google-auth-library` `11.4.1`、`nodemailer` `11.4.1` |
| 品質與測試 | Biome `2.6.11`、Stylelint `17.16.0`、Playwright `1.66.1`、`@axe-core/playwright` `4.14.1`、[check-ui.mjs](scripts/check-ui.mjs) |
| 執行環境 | Node.js 22 以上、npm、MongoDB Community Server（本機直接執行，不使用 Docker） |

## 專案結構

```text
.
├── deploy/                 # 本機與公網 HTTPS 的 Caddy 設定範本
├── docs/
│   ├── assets/             # README 日夜雙主題橫幅插畫
│   ├── self-hosting.md     # 初次安裝、OAuth/SMTP、Windows 守護與加密備份還原
│   ├── ui-spec.md          # 色彩、排版、元件分層、版面編輯與驗收規格
│   └── ui-audit.md         # 介面稽核紀錄與隔離環境回歸測試步驟
├── public/ui/              # 範例頭像與圖示授權檔案
├── scripts/
│   ├── admin.mjs           # 建立或重設管理員帳號
│   ├── backup.mjs          # 建立、驗證與還原加密備份
│   ├── check-ui.mjs        # 靜態檢查元件邊界與層級依賴
│   ├── collections.mjs     # MongoDB JSON Schema 驗證規則
│   ├── host.mjs            # Windows 背景守護與每日備份排程
│   ├── mongo.mjs           # 資料庫索引與初始空間設定
│   ├── test-backend.mjs    # 後端 API、權限、註冊與資料驗證測試
│   └── test-backups.mjs    # 備份保留、互斥與失敗處理測試
├── src/
│   ├── account-fields.ts   # 共用信箱、用戶名與基本資料驗證規則
│   ├── boards.ts           # 可調整版面模組定義與預設配置
│   ├── preferences.ts      # 帳號偏好設定 Zod schema
│   ├── server/             # 驗證、權限、工作區資料存取、備份與加密
│   ├── app/
│   │   ├── api/            # session / workspace / household(相容) / system / google / register / setup
│   │   ├── calendar/       # 行事曆工作區頁面
│   │   ├── settings/       # 設定與成員管理頁面
│   │   ├── system/         # 系統狀態與備份管理頁面
│   │   ├── login/          # 登入頁面
│   │   ├── register/       # 信箱 OTP 註冊頁面
│   │   ├── setup/          # 首次登入基本資料設定頁面
│   │   ├── welcome/        # 歡迎頁面
│   │   ├── ui/             # UI 元件庫展示頁
│   │   └── tokens.css      # 淺色與深色語意色彩變數
│   └── components/ui/      # 五層共用 UI 元件庫（公開入口 index.ts）
├── tests/ui/               # Playwright 功能、主題、重複規則與視覺回歸測試
├── .env.example            # 選用外部服務環境變數範本
├── AGENTS.md               # 專案開發與 UI 協作規範
└── anti-slop-ai.md         # 全站最高層級 UI 設計原則
```

## 快速開始

> **本機已安裝正式背景服務的環境**：Windows 排程工作 `Hearth Local Host` 會在開機時啟動網站與資料庫，並於每天 03:00 執行加密備份。修改程式碼或進行更新前，請先閱讀[維護與還原流程](docs/self-hosting.md#windows-開機與維護)，避免與正式站共用連接埠或覆寫建置產物。

全新 Windows 環境需準備 Node.js 22 以上、npm、PowerShell 與可從 `PATH` 執行的 `mongod.exe`。選用 Google 登入或自助註冊時，將 [.env.example](.env.example) 複製為 `.env.local` 並填入憑證；留空仍可使用密碼登入與管理員建帳。

```powershell
npm ci
npm run db:start
npm run admin -- you@example.com
npm run dev
```

啟動後開啟 `http://127.0.0.1:3000`。

### 常用指令

| 指令 | 用途 |
| --- | --- |
| `npm run db:start` | 啟動或檢查專用 MongoDB（預設埠 `27018`） |
| `npm run db:stop` | 正常關閉專用 MongoDB（先停站） |
| `npm run db:schema` | 套用 MongoDB 文件驗證規則與索引 |
| `npm run admin -- <email>` | 建立管理員帳號並輸出初始密碼檔路徑（加 `--reset` 重設） |
| `npm run host:install` | 以系統管理員權限登記 Windows 開機守護工作 |
| `npm run backup` | 建立並驗證一份手動加密備份 |
| `npm run backup:verify` | 重新驗證現有備份檔案 |
| `npm run backup:restore -- <file> <key>` | 將備份還原至全新空資料庫 |
| `npm run dev` | 啟動本機開發伺服器 |
| `npm run lint` | 執行 Biome、元件邊界檢查（`check-ui.mjs`）與 Stylelint |
| `npm run typecheck` | 產生 Next.js 路由型別並執行 TypeScript 檢查 |
| `npm run build` | 建立正式環境建置產物 |
| `npm run check` | 依序執行 `lint`、`typecheck` 與 `build` |
| `npm run test:ui` | 以 Chromium 執行介面回歸、主題與無障礙檢查（詳見[驗收方式](docs/ui-spec.md#介面驗收)） |
| `npm run test:backend` | 驗證後端 API、權限、註冊與資料衝突處理 |
| `npm run test:backups` | 在臨時目錄測試備份保留配額、互斥鎖與失敗處理 |

## 文件與開發規範

- [本機部署與維護指南](docs/self-hosting.md)：安裝、Google OAuth 與 SMTP 設定、Windows 排程、備份還原與 Caddy HTTPS
- [UI 規格](docs/ui-spec.md)：色彩變數、字級間距、元件分層、版面編輯與驗收標準
- [介面稽核紀錄](docs/ui-audit.md)：操作路徑檢查、隔離環境登入後測試與邊界說明
- [anti-slop-ai.md](anti-slop-ai.md)：全站最高層級 UI 設計原則
- [AGENTS.md](AGENTS.md)：專案協作約定與元件邊界規則
- [src/app/tokens.css](src/app/tokens.css)：淺色與深色主題語意色彩變數

## 授權條款

本專案採用 [Apache License 2.0](LICENSE) 授權。

專案內附與採用的第三方資源保留其原始授權：

- Google Material Symbols Rounded：授權見 [material-symbols-LICENSE.txt](public/ui/material-symbols-LICENSE.txt)（Apache 2.0）
- 範例頭像：[Open Peeps](https://www.dicebear.com/styles/open-peeps/) by Pablo Stanley（CC0）
- [unslop](.agents/skills/unslop/SKILL.md)：源自 [heydamir/unslop](https://github.com/heydamir/unslop/tree/896748a3220f50b16070b065941d9abba9e9b4f3/skills/unslop)（CC BY 4.0）
- [frontend-design](.agents/skills/frontend-design/SKILL.md)：源自 [anthropics/skills](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design)，授權見 [LICENSE.txt](.agents/skills/frontend-design/LICENSE.txt)
