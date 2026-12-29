# Hearth

記錄每日收支，查看支出分類與近期行程。

## 平台介紹

Hearth 用本機 MongoDB 保存帳號、空間、個人資料、帳號偏好與登入工作階段。可單人使用，也可在「設定」的「空間與成員」管理其他帳號。外觀、導覽與日期語言、記帳及行事曆的顯示偏好跟隨帳號。收支與行程依帳號儲存在 MongoDB。成員名單可見，標註成員不會分享行程。舊版瀏覽器紀錄可在總覽確認匯入。

新增行程預設使用「一般」分類，也能選擇「家庭」。總覽預設隱藏成員名單，可從「編輯版面」的「模組」選單加回。既有自訂版面維持原樣。

首次設定、完整 schema 索引與公網 IP 的 HTTPS 部署方式請見[本機部署指南](docs/self-hosting.md)。

| 路由 | 說明 |
| --- | --- |
| `/` | 總覽，提供個人收支統計、記帳、分類圖表、明細與近期行程 |
| `/?demo=1` | 示範帳本使用獨立的虛構交易，切換帳本後重設。行事曆沿用同一份資料 |
| `/calendar` | 試用行事曆，支援日／週／月檢視、分類篩選、成員多選與自訂重複 |
| `/settings` | 個人資料、外觀主題、成員、行事曆與記帳偏好設定 |
| `/system` | 管理員查看服務、資料庫容量、備份紀錄及驗證結果，或立即備份 |
| `/login` | 使用信箱、用戶名或已綁定的 Google 帳號登入 |
| `/register` | 信箱 OTP 驗證後等待管理員審核 |
| `/setup` | 首次登入設定用戶名、性別及年齡 |
| `/ui` | 共用 UI 元件庫展示頁，支援分類瀏覽、快捷鍵搜尋與範例程式碼複製 |

## 技術棧

| 類別 | 採用項目 |
| --- | --- |
| 框架與語言 | Next.js 16.5.1 (App Router / Turbopack)、React 19.3.1、TypeScript 5.9.3 |
| 介面與無障礙 | CSS Modules、Design Tokens (`tokens.css`)、React Aria Components 1.23.0 |
| 日期與圖表 | `@internationalized/date` 3.12.4、Recharts 3.11.3 |
| 字型與圖示 | `@fontsource-variable/noto-sans-tc` 5.3.2、Google Material Symbols Rounded |
| 品質與工具 | Biome 2.6.11、Stylelint、Playwright、axe-core、自訂 UI 規範檢查 (`scripts/check-ui.mjs`) |
| 後端 | Next.js Route Handlers、本機 MongoDB、MongoDB Node.js Driver、Zod |
| 執行環境 | Node.js 22 以上、npm（本機直接執行，不使用 Docker） |

## 專案架構

```text
.
├── docs/
│   └── ui-spec.md           # 版面、排版、元件與無障礙規格
├── scripts/
│   └── check-ui.mjs         # 驗證頁面僅透過 @/components/ui 組合介面
├── src/
│   ├── server/             # 驗證、資料存取、帳號與成員權限
│   ├── app/
│   │   ├── api/             # 登入工作階段與工作區 API
│   │   ├── tokens.css       # 淺色與深色主題語意色彩變數
│   │   ├── globals.css      # 全站基礎樣式與動態曲線
│   │   ├── calendar/        # 行事曆正式頁面
│   │   ├── settings/        # 系統與空間設定頁面
│   │   ├── login/           # 成員登入頁面
│   │   └── ui/              # UI 元件庫互動展示頁
│   └── components/ui/       # 專案共用 UI 元件庫與組合區塊
├── AGENTS.md                # 專案開發與 UI 協作約定
└── anti-slop-ai.md          # 全站最高層級 UI 設計原則
```

## 本機開發

本機已安裝 Windows 排程工作 `Hearth Local Host`。會在開機時啟動網站和資料庫，每天 03:00 執行加密備份。請先閱讀[維護與還原流程](docs/self-hosting.md)，避免與正式版共用連接埠或覆寫建置產物。

Windows 需備妥 Node.js 22 以上、npm、PowerShell 與可從 PATH 執行的 mongod.exe。首次安裝請依[指南](docs/self-hosting.md)建立管理員。

```sh
npm ci
npm run db:start
npm run dev
```

啟動後開啟 `http://127.0.0.1:3000`。

| 指令 | 用途 |
| --- | --- |
| `npm run db:start` | 啟動或檢查專用 MongoDB |
| `npm run db:schema` | 套用 MongoDB 驗證規則與索引 |
| `npm run host:install` | 以系統管理員權限安裝開機工作，日常使用一般權限執行 |
| `npm run backup` | 建立並驗證手動備份 |
| `npm run backup:verify` | 驗證現有備份檔 |
| `npm run test:backups` | 在臨時目錄測試保留、驗證、互斥及失敗處理 |
| `npm run dev` | 啟動本機開發伺服器 |
| `npm run lint` | 執行 Biome、元件邊界檢查與 Stylelint |
| `npm run test:ui` | 使用 Chromium 比對畫面、操作流程及無障礙規則，詳見[驗收方式](docs/ui-spec.md#介面驗收) |
| `npm run typecheck` | 產生 Next.js 路由型別並執行 TypeScript 型別檢查 |
| `npm run build` | 建立正式環境建置產物 |
| `npm run check` | 依序執行 `lint`、`typecheck` 與 `build` |

## 設計與開發規範

- 介面設計最高原則：[anti-slop-ai.md](anti-slop-ai.md)
- 版面與元件規格：[docs/ui-spec.md](docs/ui-spec.md)
- 色彩變數定義：[src/app/tokens.css](src/app/tokens.css)
- 協作與元件邊界規則：[AGENTS.md](AGENTS.md)

頁面一律從 `@/components/ui` 公開入口匯入元件，並透過公開 props 組合調整，禁止在元件庫外撰寫獨立樣式檔或原生介面元素。

## 授權條款

本專案採用 [Apache License 2.0](LICENSE) 授權。

專案內附之第三方開發技能保留其原始授權：

- [unslop](.agents/skills/unslop/SKILL.md)：源自 [heydamir/unslop](https://github.com/heydamir/unslop/tree/896748a3220f50b16070b065941d9abba9e9b4f3/skills/unslop)，採用 CC BY 4.0。
- [frontend-design](.agents/skills/frontend-design/SKILL.md)：源自 [anthropics/skills](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design)，授權條款見 [LICENSE.txt](.agents/skills/frontend-design/LICENSE.txt)。
