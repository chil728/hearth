# Hearth

為家人打造的日常記帳與事件行事曆空間。

## 平台介紹

Hearth 集中整理家庭行事曆、日常收支、成員分工與空間偏好設定，提供一致的深色與淺色主題、響應式版面以及鍵盤無障礙操作。目前前端介面與互動流程皆以元件庫組合實作，尚未接入外部 API 或資料庫。

| 路由 | 說明 |
| --- | --- |
| `/` | 產品介紹與互動式家庭工作區預覽 |
| `/calendar` | 獨立內嵌側欄行事曆，支援日／週／月檢視、分類篩選、成員多選、自訂重複與通知中心 |
| `/settings` | 個人資料、外觀主題、家庭成員、行事曆與記帳偏好設定 |
| `/login` | 成員登入與邀請碼加入頁面 |
| `/ui` | 共用 UI 元件庫展示頁，支援分類瀏覽、快捷鍵搜尋與範例程式碼複製 |

## 技術棧

| 類別 | 採用項目 |
| --- | --- |
| 框架與語言 | Next.js 16.5.1 (App Router / Turbopack)、React 19.3.1、TypeScript 5.9.3 |
| 介面與無障礙 | CSS Modules、Design Tokens (`tokens.css`)、React Aria Components 1.23.0 |
| 日期與圖表 | `@internationalized/date` 3.12.4、Recharts 3.11.3 |
| 字型與圖示 | `@fontsource-variable/noto-sans-tc` 5.3.2、Google Material Symbols Rounded |
| 品質與工具 | Biome 2.6.11、自訂 UI 規範檢查 (`scripts/check-ui.mjs`) |
| 執行環境 | Node.js 22 以上、npm（本機直接執行，不使用 Docker） |

## 專案架構

```text
.
├── docs/
│   └── ui-spec.md           # 版面、排版、元件與無障礙規格
├── scripts/
│   └── check-ui.mjs         # 驗證頁面僅透過 @/components/ui 組合介面
├── src/
│   ├── app/
│   │   ├── tokens.css       # 淺色與深色主題語意色彩變數
│   │   ├── globals.css      # 全站基礎樣式與動態曲線
│   │   ├── calendar/        # 家庭行事曆正式頁面
│   │   ├── settings/        # 系統與空間設定頁面
│   │   ├── login/           # 登入與加入空間頁面
│   │   └── ui/              # UI 元件庫互動展示頁
│   └── components/ui/       # 專案共用 UI 元件庫與組合區塊
├── AGENTS.md                # 專案開發與 UI 協作約定
└── anti-slop-ai.md          # 全站最高層級 UI 設計原則
```

## 本機開發

需求：Node.js 22 以上與 npm。

```sh
npm ci
npm run dev
```

啟動後開啟 `http://127.0.0.1:3000`。

| 指令 | 用途 |
| --- | --- |
| `npm run dev` | 啟動本機開發伺服器 |
| `npm run lint` | 執行 Biome 靜態檢查與 `scripts/check-ui.mjs` |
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
