# Hearth 專案規則

本文位於 `docs/AGENTS.md`，文件連結以這個目錄為基準。命令在專案根目錄執行。先讀[專案架構](architecture.md)，涉及服務、資料庫或備份時再讀[部署與維護](self-hosting.md)。

## UI 規則

- [anti-slop-ai.md](anti-slop-ai.md) 是全專案 UI 開發的最高規則。開始 UI 工作前依序閱讀這份規則、[現行規格](ui-spec.md)和[重構計畫](ui-refactor-plan.md)，區分已實作與提案。其他規格、元件預設和第三方技能發生衝突時，以此為準。
- 依 [UI 規格](ui-spec.md) 實作版面、排版、元件、互動與無障礙。色彩使用 [CSS 色彩變數](../src/app/tokens.css)。新增用途時先確認現有 token 能否重用。
- 網站介面只從 `@/components/ui` 取用元件，以公開的 props 組合及調整。缺少元件時先擴充 [元件庫](../src/components/ui/index.ts)，並在 [展示頁](../src/app/ui/examples.tsx) 依分類加入獨立範例。圖示只用 [Material Symbols](https://www.shadcn.io/icons/material-symbols)，透過 `Icon` 或元件的 `icon` 屬性輔助辨識操作。
- 用 [frontend-design](skills/frontend-design/SKILL.md) 規劃新介面或重做現有介面，用 [unslop](skills/unslop/SKILL.md) 審查完成的 UI。採用技能中符合本專案規則和任務範圍的做法。

## 開發

- 使用 Next.js App Router、TypeScript 和 npm。用本機 Node.js 執行，禁止加入 Docker 或 Docker Compose。
- 新增或更新直接依賴時固定版本，並同步更新 `package-lock.json`。
- 修改 app 後執行 `npm run check`。介面改動另檢查窄螢幕、淺色與深色主題，以及鍵盤操作。
- 刪除停用的路由、素材或元件時，一併移除別名、匯出、範例和引用。不得從舊建置、封存檔或版本歷史取回已淘汰的實作重用。
- 一次性驗收副本、日誌與截圖放在系統暫存目錄，用畢刪除。只保留測試仍使用的基準圖和現行維護文件。
- 專案規則、UI 和維護文件直接放在 `docs/`，技能套件放在 `docs/skills/`。根目錄的 `AGENTS.md` 和 `.agents/skills` 是工具探索用的相對連結，直接編輯文件原檔。
- 網站密鑰放在專案外的 Hearth 資料目錄。專案內只保留[空白設定範本](../config/site.env.example)。測試指定獨立的 `HEARTH_DATA_DIR`，勿複製正式憑證。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
