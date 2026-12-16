<div align="center">

<img src="assets/logo.png" alt="MCQ Trainer Logo" width="80" height="80" />

<h1>MCQ Trainer</h1>

<p><strong>100% local, offline-first multiple-choice quiz desktop app built with React, TypeScript, and Tauri v2.</strong></p>

<p>
  <img src="https://img.shields.io/badge/React-19-000100?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-000100?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Tauri-2-000100?style=flat-square&logo=tauri&logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/Vitest-3-000100?style=flat-square&logo=vitest&logoColor=white" alt="Vitest 3" />
  <img src="https://img.shields.io/badge/License-MIT-B4D2E7?style=flat-square&labelColor=000100" alt="MIT License" />
</p>

</div>

---

## Highlights

- **100% Local & Private** — Runs completely offline as a lightweight native desktop app (macOS, Windows, Linux) with zero accounts, zero remote servers, and zero tracking. Everything (folders, MCQs, local images, history, preferences, and 30-day trash) is persisted directly to disk in your OS app data directory — immune to browser cache clears and preserved across app updates.
- **AI-to-Practice Workflow** — Copy the built-in generator prompt directly from the Import modal, paste your lecture notes into any LLM, and import the generated `.md`, `.json`, or `.zip` (with local images) by file drop or direct paste.
- **6 Question Types** — Supports single-choice (`single` / `boolean`), multiple-choice (`multiple`, including 0-answer questions), matching (`one-to-one` & `one-to-many`), ordering, matrix grids (`single-per-row` & `multiple-per-row`), and inline cloze dropdowns (`cloze`).
- **Rich Academic Rendering** — Safe Markdown (`marked` + `DOMPurify`), LaTeX math (`KaTeX`), syntax-highlighted code blocks (`highlight.js` + one-click copy), and local/remote images with click-to-zoom lightbox.
- **Configurable Exam Engine** — Global or per-question timers, question/option shuffling (respecting `[pin]`/`pinToBottom`), custom negative marking, proportional or all-or-nothing scoring, training vs. exam modes, and one-click retry of missed questions.
- **Folders, Stats & Global Backups** — Nested folders, folder & global SVG progression charts, quiz attempt history, 30-day soft-delete Trash, automatic Light/Dark system theme, EN/FR i18n, and full `.zip` backup export/import.
- **Native Desktop App (macOS, Windows & Linux)** — Powered by Tauri v2 (~10–15 MB binary) with native file save dialogs and zero runtime dependency on Node.js or external browsers.

---

## Screenshots

<p align="center">
  <img src="assets/screenshot-library.png" alt="Library & nested folders view" width="49%" />
  <img src="assets/screenshot-import.png" alt="Import modal with AI prompt generator" width="49%" />
</p>
<p align="center">
  <img src="assets/screenshot-exam.png" alt="Exam view with code, KaTeX math, and detailed feedback" width="49%" />
  <img src="assets/screenshot-results.png" alt="Results screen with progression chart and missed-questions retry" width="49%" />
</p>
<p align="center">
  <img src="assets/screenshot-stats.png" alt="Global statistics and folder breakdown" width="75%" />
</p>

---

## Quick Start

### Option 1 — Download Installer (macOS, Windows, Linux)

Download the latest release for your OS from **[GitHub Releases](https://github.com/Damien-Esilv/MCQ-Trainer/releases/latest)**:
- **macOS (Apple Silicon & Intel)**: `.dmg`
- **Windows**: `.exe` (NSIS) or `.msi`
- **Linux**: `.AppImage` or `.deb`

Built-in updates are supported via **Settings → Updates** (`tauri-plugin-updater`); your local data stays untouched in `data/` across upgrades.

> **First launch note**: Because releases are not signed with paid Apple/Microsoft developer certificates, macOS may require **Right-click → Open** (and Windows **More info → Run anyway**) on first launch.

### Option 2 — Build from Source

Requires **Node.js LTS** (`>= 20`) and **Rust** (`rustup` / `cargo`). Once built, the generated desktop bundle requires no external runtime.

```bash
npm install          # Install frontend dependencies
npm run tauri dev    # Launch desktop app in dev mode with HMR
npm run tauri build  # Build native macOS (.app/.dmg), Windows (.exe/.msi), or Linux (.AppImage/.deb) bundle
```

### Persistent Disk Storage Paths
- **macOS**: `~/Library/Application Support/com.qcmtrainer.app/data/`
- **Windows**: `%APPDATA%\com.qcmtrainer.app\data\`
- **Linux**: `~/.local/share/com.qcmtrainer.app/data/`

---

## 6 Question Types

- **Single Choice (`single` / `boolean`)** — Exclusive radio selection (`1` answer), including True/False and `[pin]` bottom-pinned options (e.g., *"None of the above"*).
- **Multiple Choice (`multiple`)** — Rounded checkboxes supporting `0, 1, or more` correct answers (validates 0-answer questions cleanly when nothing is checked) with proportional or all-or-nothing scoring.
- **Matching (`matching`)** — Associate left items to targets in either `one-to-one` or `one-to-many` tag mode, with unmatched distractors and independent target shuffling.
- **Ordering (`ordering`)** — Reorder steps chronologically or logically via drag-and-drop or keyboard arrows (`↑` / `↓`), guaranteed shuffled away from the solution at launch.
- **Matrix Grid (`matrix`)** — Evaluate multiple statements against shared columns (`single-per-row` radio buttons or `multiple-per-row` checkboxes).
- **Fill in the Blanks (`cloze`)** — Inline rounded dropdown selectors embedded directly inside the question prompt.

> See **[Question Types & Syntax Guide](docs/QUESTION_TYPES.md)** for full Markdown/JSON examples and live previews of every format, or browse the raw screenshots in **[`assets/question-types/`](assets/question-types/)**.

---

## Supported Formats

| Format | Capabilities | Validation |
| :--- | :--- | :--- |
| **Markdown (`.md`)** | YAML frontmatter (`title`, `description`), `## Q1 [points:2]`, `(x)` single, `[x]` multiple (0+ answers), `[pin]`, `matching`, `ordering`, `matrix`, `cloze`, `> Explication : ...`, LaTeX, code blocks | Exact line-number errors |
| **JSON (`.json`)** | Full `schemaVersion: "1.1"` schema with `defaultSettings`, per-question points, matching, ordering, matrix, and cloze objects | Exact JSON path errors |
| **ZIP (`.zip`)** | Bundles `.md` or `.json` plus a local images folder stored directly on disk in `data/media/` | Validated on import & round-trip export |

---

## Project Structure

```plaintext
.
├── assets/                     # README logo, main screenshots & question-types/ gallery
├── docs/                       # Detailed question types & syntax guide (with previews)
├── .github/workflows/ci.yml    # GitHub Actions CI (typecheck, Vitest, build, architecture checks)
├── src-tauri/                  # Tauri v2 Rust backend (atomic disk persistence & native dialogs)
├── src/
│   ├── assets/                 # In-app icons & assets.registry.ts
│   ├── config/                 # defaults.config.ts (scoring, timers, shortcuts)
│   ├── domain/                 # Pure TS models, validators, promptGenerator, quiz/scoring/randomizer engines
│   ├── i18n/                   # EN & FR localization dictionaries (fr.json, en.json)
│   ├── parsers/                # Markdown, JSON, ZIP & serializer/factory modules
│   ├── storage/                # Tauri IPC disk repositories, seed demo & backupService
│   ├── styles/                 # tokens.css (palette & radii), themes.css (Light/Dark), components CSS
│   └── ui/                     # React 19 views, components & hooks
├── tests/                      # Vitest unit suites (parsers, validator, prompt, i18n, zip, engines)
├── AI_GUIDE.md                 # Engineering rules & architecture guardrails
└── LICENSE                     # MIT License
```

---

## Development & Tests

```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server with HMR
npm run typecheck    # Strict TypeScript check (tsc --noEmit)
npm test             # Run Vitest unit test suite
npm run build        # Production frontend build to dist/
npm run tauri dev    # Run native desktop app in development
npm run tauri build  # Build release desktop installer/bundle
```

### Architecture Rules (`AI_GUIDE.md`)

Enforced locally and in [`.github/workflows/ci.yml`](.github/workflows/ci.yml):
- **Single color & token source**: all colors and radii live in `src/styles/tokens.css` and `src/styles/themes.css` (zero gradients, zero hardcoded colors in views/components).
- **Strict domain isolation**: `src/domain/` has zero imports from `react`, `react-dom`, or DOM globals.
- **Full i18n parity**: `src/i18n/locales/en.json` and `src/i18n/locales/fr.json` maintain identical keys.
- **Modular file sizes**: every file in `src/` stays at or under 500 lines.

---

## License

This project is open source and freely usable under the [MIT License](LICENSE).
