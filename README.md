<div align="center">
  <img src="src/app/icon.svg" alt="Hearth logo" width="56" height="56" />
  <h1>Hearth</h1>
  <p>A self-hosted personal and household ledger and calendar space. Track daily income and expenses, inspect spending categories, and plan upcoming schedules with data stored in MongoDB Atlas or a local MongoDB instance.</p>
  <p>
    <a href="#previews">Previews</a> |
    <a href="#highlights">Highlights</a> |
    <a href="#design-system">Design System</a> |
    <a href="#architecture">Architecture</a> |
    <a href="#quick-start">Quick Start</a> |
    <a href="docs/self-hosting.md">Self-Hosting Guide</a>
  </p>
</div>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hearth-hero-dark.jpg" />
    <img src="docs/assets/hearth-hero-light.jpg" alt="Hearth lakeside cabin banner that adapts between daylight and nighttime themes" width="100%" />
  </picture>
  <br />
  <sub>The banner switches between daylight and nighttime artwork based on your system and GitHub theme</sub>
</p>

> **Language note**: The application UI and operational docs under `docs/` are primarily written in Traditional Chinese, with an English option for navigation labels and selected date formats in account preferences.

## Highlights

Hearth runs directly on Node.js with [MongoDB Atlas](docs/self-hosting.md#mongodb-atlas) or a local MongoDB instance. Its interface is built on an internal five-layer component library governed by explicit visual and accessibility rules. A single instance supports solo use or multiple admin-approved member accounts.

| Area | What Hearth Provides |
| --- | --- |
| Ledger and Overview | Income and expense summaries, daily cash-flow charts (bar and line toggle), category donut breakdown, and transaction entries in one workspace, plus an isolated demo ledger (`/?demo=1`). |
| Calendar and Recurrence | Day, week, and month views with category filtering, member tagging, and custom recurrence rules (day intervals, specific days of the month, specific weekdays). Shared logic keeps cross-month and cross-year dates consistent between Overview and Calendar. |
| Editable Board Layouts | Drag-and-drop or arrow-key reordering, cross-column moves, resizing, module visibility toggles, and a 30-step undo stack on Overview and System views. Sidebar and panel splitters support both pointer drag and keyboard nudging, synced per account. |
| Auth and Data Isolation | `scrypt` password hashing, SHA-256 session token hashes with 7-day TTL, instant revocation via `authVersion`, 10-minute sliding-window rate limiting, PKCE S256 Google OAuth linking, and email OTP registration with admin approval. Records are stored per account in MongoDB with `recordVersion` optimistic locking; tagging members does not share private events across accounts. |
| Local Supervisor and Backups | A Windows scheduled task (`Hearth Local Host`) supervises Next.js, checks the selected database and runs daily 03:00 BSON-compressed, AES-256-GCM encrypted backups. Every archive is read back and verified after writing (retaining the latest 14 daily and 10 manual archives). |
| Onboarding and Status Pages | The `/setup` flow pairs a seven-step wizard with the interactive [`LakeJourney`](src/components/ui/primitives/lake-journey.tsx) lakeside scene (advancing a boat toward the cabin, lighting the windows and chimney on arrival, and showing the user's initial on the sail). Loading, empty, error, `403`, and `404` states share [`PageStatus`](src/components/ui/patterns/page-status.tsx), `Loading`, and `EmptyState`, preserving true HTTP `403`/`404` status codes and honoring `prefers-reduced-motion`. |

## Previews

The screenshots below come from the repository's Playwright visual regression suite (`tests/ui/site.spec.ts-snapshots/`) using sample data across light desktop and dark mobile viewports.

### Overview and Personal Ledger

Balance summary, daily trend chart, recent transactions, mini calendar, and spending breakdown appear side by side on desktop and reflow into a single column with a weekly date strip on mobile.

<table>
  <tr>
    <td width="76%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/HouseholdDashboard-desktop-light-win32.png" alt="Overview and personal ledger on light desktop" width="100%" />
    </td>
    <td width="24%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/HouseholdDashboard-mobile-dark-win32.png" alt="Overview and personal ledger on dark mobile" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>Light desktop: <code>HouseholdDashboard</code></sub></td>
    <td align="center"><sub>Dark mobile</sub></td>
  </tr>
</table>

### Calendar Workspace

Month navigation, category toggles, and participant filters sit alongside the schedule grid and current-time line. On narrow screens, filters collapse and quick event creation stays reachable.

<table>
  <tr>
    <td width="76%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/CalendarWorkspace-desktop-light-win32.png" alt="Calendar workspace on light desktop" width="100%" />
    </td>
    <td width="24%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/CalendarWorkspace-mobile-dark-win32.png" alt="Calendar workspace on dark mobile" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>Light desktop: <code>CalendarWorkspace</code></sub></td>
    <td align="center"><sub>Dark mobile</sub></td>
  </tr>
</table>

### Settings Workspace and UI Component Showcase

Settings groups profile, security, appearance, calendar, accounting, and member management with keyword search. The `/ui` route documents every component category with `Ctrl + K` search, viewport preview toggles, and copyable code examples.

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/SettingsWorkspace-desktop-light-win32.png" alt="Settings workspace on light desktop" width="100%" />
    </td>
    <td width="50%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/basics-desktop-light-win32.png" alt="UI component showcase on light desktop" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>Settings workspace: <code>SettingsWorkspace</code></sub></td>
    <td align="center"><sub>Component showcase: <code>/ui</code></sub></td>
  </tr>
</table>

### Sign-In and Theme-Aware Entry

The sign-in screen pairs the interactive `HearthLandscape` illustration with password and optional Google OAuth login, keeping generous touch spacing on mobile.

<table>
  <tr>
    <td width="76%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/login-desktop-light-win32.png" alt="Hearth sign-in page on light desktop with daylight lakeside cabin illustration" width="100%" />
    </td>
    <td width="24%" align="center" valign="top">
      <img src="tests/ui/site.spec.ts-snapshots/login-mobile-dark-win32.png" alt="Hearth sign-in page on dark mobile with nighttime lakeside cabin illustration" width="100%" />
    </td>
  </tr>
  <tr>
    <td align="center"><sub>Light desktop sign-in: <code>/login</code></sub></td>
    <td align="center"><sub>Dark mobile sign-in</sub></td>
  </tr>
</table>

## Design System

Visual decisions follow [anti-slop-ai.md](docs/anti-slop-ai.md), the [UI specification](docs/ui-spec.md), and semantic tokens in [tokens.css](src/app/tokens.css). Hierarchy relies on spacing, alignment, and flat neutral surfaces instead of decorative gradients, nested borders, or extra chrome.

| Aspect | Specification |
| --- | --- |
| Surfaces | Flat neutral graphite: `#FAFAFA` in light mode and `#141415` in dark mode, following OS or account preference |
| Brand and Actions | Sky blue `#0EA5E9` for brand marks and charts; deep blue `#0369A1` for primary actions and solid active states (approx. `5.93:1` contrast with white text); tangerine `#F97316` for highlights and `:focus-visible` rings |
| Typography | Bundled `Noto Sans TC Variable` with Microsoft JhengHei and system sans-serif fallbacks; tabular numerals for vertical comparisons |
| Icons | Google Material Symbols Rounded SVG paths sourced via [shadcn.io](https://www.shadcn.io/icons/material-symbols) and maintained in [symbols.ts](src/components/ui/foundations/symbols.ts) |
| Illustration | [HearthLandscape](src/components/ui/primitives/hearth-landscape.tsx) (sign-in, empty ledger, `403`, and `404`) and [LakeJourney](src/components/ui/primitives/lake-journey.tsx) (`/setup` onboarding, paired with `lake-day.webp` and `lake-night.webp`) switch daylight and nighttime palettes by theme, respond only to pointer or touch interaction, and honor `prefers-reduced-motion` |
| Accessibility | Built on React Aria Components with full keyboard navigation, focus restoration, and automated `@axe-core/playwright` checks |

### Five-Layer Component Architecture

Pages must import UI solely from the public entry point [`@/components/ui`](src/components/ui/index.ts). During `npm run lint`, [`scripts/check/ui.mjs`](scripts/check/ui.mjs) enforces layer direction and blocks raw JSX or ad-hoc style overrides outside the library.

```text
foundations  ->  primitives  ->  composites  ->  patterns  ->  workspaces
tokens/helpers   basic inputs    standalone UI   shared flows  full screens
```

## Architecture

```mermaid
flowchart LR
  Browser["Browser / Mobile"]
  subgraph Next["Next.js App Router (127.0.0.1:3000)"]
    Pages["Workspace Routes<br/>/  /calendar  /settings  /system<br/>/welcome  /login  /register  /setup<br/>/ui  /403  not-found (404)"]
    API["Route Handlers<br/>/api/session  /api/workspace  /api/system<br/>/api/google  /api/register  /api/setup"]
  end
  Mongo["MongoDB Atlas or local MongoDB<br/>users / households / sessions<br/>codes / attempts"]
  subgraph Local["Local Host (No Docker)"]
    Host["Hearth Local Host<br/>supervisor and daily 03:00 backup"]
    Backup["AES-256-GCM Backups<br/>(.hearth archives)"]
  end
  subgraph Optional["Optional External Services"]
    Google["Google OAuth 2.0<br/>(PKCE S256)"]
    SMTP["SMTP Mail Server<br/>(OTP verification)"]
  end

  Browser --> Pages
  Browser --> API
  Pages --> API
  API --> Mongo
  API -. "optional" .-> Google
  API -. "optional" .-> SMTP
  Host --> Next
  Host --> Mongo
  Host --> Backup
  Mongo --> Backup
```

> Public HTTPS exposure is optional and disabled by default. A reverse-proxy template is provided in [config/Caddyfile](config/Caddyfile); see the [self-hosting guide](docs/self-hosting.md#日後以公網-ipv4-存取) for setup steps.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Overview with personal balance summary, quick entry, category chart, transaction list, and upcoming schedule |
| `/?demo=1` | Isolated demo ledger using fictional entries that reset when switching back |
| `/welcome` | Welcome landing page and visual entry point |
| `/calendar` | Calendar workspace with day, week, and month views, category filters, member tagging, and custom recurrence |
| `/settings` | Profile, appearance, account security, member management, calendar, and accounting preferences |
| `/system` | Admin view for service status, database storage, backup history, verification results, and manual backups (redirects guests to `/login`, returns HTTP `403` for non-admin members) |
| `/login` | Sign in with email, username, or a linked Google account |
| `/register` | Email OTP verification followed by pending admin approval |
| `/setup` | Guided onboarding (initial password change if required, unique username, age wheel picker, gender, optional Google linking, calendar and accounting preferences) with admin preview mode |
| `/ui` | Interactive UI component catalog with category browsing, shortcut search, and copyable examples |
| `/403` | Permission-denied status page (`forbidden.tsx`, HTTP `403`) with interactive `HearthLandscape` artwork |
| `/*` (unmatched) | Not-found status page (`not-found.tsx`, HTTP `404`) with interactive `HearthLandscape` artwork |

## Tech Stack

| Category | Stack and Pinned Versions |
| --- | --- |
| Framework and Language | Next.js `16.5.1` (App Router / Turbopack), React `19.3.1`, TypeScript `5.9.3` |
| UI and Accessibility | CSS Modules, Design Tokens (`tokens.css`), React Aria Components `1.23.0` |
| Charts and Dates | Recharts `3.11.3`, `@internationalized/date` `3.12.4` |
| Typography and Icons | `@fontsource-variable/noto-sans-tc` `5.3.2`, Google Material Symbols Rounded |
| Backend and Validation | Next.js Route Handlers, MongoDB Node.js Driver `7.10.1`, Zod `4.6.7`, `google-auth-library` `11.4.1`, `nodemailer` `11.4.1` |
| Quality and Testing | Biome `2.6.11`, Stylelint `17.16.0`, Playwright `1.66.1`, `@axe-core/playwright` `4.14.1`, [ui.mjs](scripts/check/ui.mjs) |
| Runtime | Node.js 22+, npm, MongoDB Community Server (native local execution, no Docker) |

## Project Structure

Start with the [architecture guide](docs/architecture.md) for ownership, dependency rules and the request flow.

```text
.
├── config/                 # Caddy, Playwright, Stylelint and blank site.env.example
├── docs/                   # Agent rules, UI, architecture and self-hosting
│   ├── assets/             # README artwork
│   ├── licenses/           # Third-party license notices
│   └── skills/             # Project skills and bundled references
├── public/ui/              # Avatars, onboarding artwork and the catalog cover image
├── scripts/                # Windows task installer and host entry point
│   ├── backup/             # Backup, verification and restore
│   ├── check/              # Workspace and UI checks
│   └── db/                 # MongoDB setup, schema and account provisioning
├── src/
│   ├── app/                # Next.js routes, layouts, error/403/404 pages and global tokens
│   │   ├── (public)/       # Home, welcome, login, registration and public loading boundary
│   │   ├── (protected)/    # Calendar, settings, setup and system administration
│   │   ├── 403/            # Direct route for HTTP 403 preview and verification
│   │   ├── api/            # HTTP route handlers
│   │   └── ui/fixtures/    # Example data for the UI catalog
│   ├── components/ui/      # Five UI layers exposed through index.ts
│   ├── domain/             # Validation, preferences, calendar, boards and ledger calculations
│   ├── features/           # Auth actions, overview and shared workspace logic
│   └── server/             # HTTP, configuration, auth, database and services
├── tests/
│   ├── domain/             # Calendar and ledger rules
│   ├── server/             # API integration and isolated backup checks
│   └── ui/                 # Playwright, status code, accessibility and screenshot tests
├── .agents/skills          → docs/skills
└── AGENTS.md               → docs/AGENTS.md
```

## Quick Start

> The `Hearth Local Host` task starts the app at boot and runs encrypted backups daily at 03:00. It starts a local MongoDB process only in local mode. See the [maintenance and restore procedure](docs/self-hosting.md#windows-開機與維護) before modifying builds or sharing ports.

On a clean Windows machine, install Node.js 22+, npm and PowerShell. Local database mode also requires `mongod.exe` on `PATH`. For automatic agent discovery, enable Windows Developer Mode and clone with `git -c core.symlinks=true clone` so Git creates both links.

For Google sign-in or email OTP registration, fill in [the site template](config/site.env.example) and save it as `site.env` in the private Hearth data directory, outside the repository. The default on Windows is `%LOCALAPPDATA%\Hearth`. Set `HEARTH_DATA_DIR` to select a different directory. Password login and administrator-created accounts work without this file.

```powershell
npm ci
npm run db:start
npm run admin -- you@example.com
npm run dev
```

Open `http://127.0.0.1:3000` once the dev server is listening.

### Commands

| Command | Description |
| --- | --- |
| `npm run db:start` | Check the Atlas connection or start the dedicated local MongoDB instance (default port `27018`) |
| `npm run db:stop` | Gracefully stop the dedicated local MongoDB instance after stopping the website. Has no effect on Atlas. |
| `npm run db:schema` | Apply MongoDB schema validation rules and indexes |
| `npm run admin -- <email>` | Provision an admin account and print the initial password file path (pass `--reset` to reset) |
| `npm run host:install` | Register the Windows boot supervisor task (requires Administrator PowerShell) |
| `npm run backup:setup -- -Destination <folder>` | Configure a new protected backup directory |
| `npm run backup` | Create and verify a manual encrypted backup archive |
| `npm run backup:verify` | Re-verify existing backup archives |
| `npm run backup:restore -- <file> <key>` | Restore an archive into a fresh, empty database |
| `npm run dev` | Start the Next.js development server |
| `npm run lint` | Check files, documentation links, UI and server dependencies, code and styles |
| `npm run typecheck` | Generate Next.js route types and run `tsc --noEmit` |
| `npm run build` | Build the production bundle |
| `npm run check` | Run `lint`, `typecheck`, and `build` in sequence |
| `npm run test:ui` | Run Chromium UI, theme, and accessibility tests ([details](docs/ui-spec.md#介面驗收)) |
| `npm run test:backend` | Test API handlers, permissions, registration, and conflict handling |
| `node tests/server/database.mjs` | Check Atlas selection, TLS requirements, and isolation of local test directories offline |
| `npm run test:backups` | Test backup retention quotas, locking, and failure recovery in a temp directory |

## Documentation and Conventions

- [Architecture Guide](docs/architecture.md): layer ownership, dependency rules, request flow, and HTTP status handling
- [Self-Hosting and Maintenance Guide](docs/self-hosting.md): installation, Google OAuth and SMTP setup, Windows supervision, backup and restore, and Caddy HTTPS
- [UI Specification](docs/ui-spec.md): color tokens, type scale, component layering, board editing, loading/empty/error states, and acceptance criteria
- [UI refactoring plan](docs/ui-refactor-plan.md) describes proposed changes and acceptance tests.
- [Authenticated UI tests](docs/ui-spec.md#登入後的回歸測試) cover edits and retries in an isolated workspace.
- [anti-slop-ai.md](docs/anti-slop-ai.md): top-level UI design rules
- [AGENTS.md](docs/AGENTS.md): repository conventions and component boundary rules
- [src/app/tokens.css](src/app/tokens.css): light and dark semantic color tokens

## License

Licensed under the [Apache License 2.0](LICENSE).

Bundled and third-party resources retain their respective licenses:

- [Google Material Symbols Rounded](docs/licenses/material-symbols-LICENSE.txt) (Apache 2.0)
- [shadcn/ui](docs/licenses/shadcn-ui-LICENSE.txt) (MIT)
- Sample avatars: [Open Peeps](https://www.dicebear.com/styles/open-peeps/) by Pablo Stanley (CC0)
- [unslop](docs/skills/unslop/SKILL.md): derived from [heydamir/unslop](https://github.com/heydamir/unslop/tree/896748a3220f50b16070b065941d9abba9e9b4f3/skills/unslop) (CC BY 4.0)
- [frontend-design](docs/skills/frontend-design/SKILL.md): derived from [anthropics/skills](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design), see [LICENSE.txt](docs/skills/frontend-design/LICENSE.txt)
