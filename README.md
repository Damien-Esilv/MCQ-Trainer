<div align="center">

<img src="assets/logo.png" alt="MCQ Trainer Logo" width="80" height="80" />

<h1>MCQ Trainer</h1>

<p><strong>100% local, offline-first multiple-choice quiz trainer with native macOS & Windows launchers.</strong></p>

<p>
  <img src="https://img.shields.io/badge/React-19-000100?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-000100?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Vite-6-000100?style=flat-square&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Vitest-3-000100?style=flat-square&logo=vitest&logoColor=white" alt="Vitest 3" />
  <img src="https://img.shields.io/badge/License-MIT-B4D2E7?style=flat-square&labelColor=000100" alt="MIT License" />
</p>

</div>

---

## Highlights

- **100% Local & Private** — Runs completely offline with zero accounts, zero remote servers, and zero tracking. Everything (folders, MCQs, local images, history, preferences, and 30-day trash) stays in your browser's `IndexedDB`.
- **AI-to-Practice Workflow** — Copy the built-in generator prompt directly from the Import modal, paste your lecture notes into any LLM, and import the generated `.md`, `.json`, or `.zip` (with local images) by file drop or direct paste.
- **6 Question Types** — Supports single-choice (`single` / `boolean`), multiple-choice (`multiple`, including 0-answer questions), matching (`one-to-one` & `one-to-many`), ordering, matrix grids (`single-per-row` & `multiple-per-row`), and inline cloze dropdowns (`cloze`).
- **Rich Academic Rendering** — Safe Markdown (`marked` + `DOMPurify`), LaTeX math (`KaTeX`), syntax-highlighted code blocks (`highlight.js` + one-click copy), and local/remote images with click-to-zoom lightbox.
- **Configurable Exam Engine** — Global or per-question timers, question/option shuffling (respecting `[pin]`/`pinToBottom`), custom negative marking, proportional or all-or-nothing scoring, training vs. exam modes, and one-click retry of missed questions.
- **Folders, Stats & Global Backups** — Nested folders, folder & global SVG progression charts, quiz attempt history, 30-day soft-delete Trash, automatic Light/Dark system theme, EN/FR i18n, and full `.zip` backup export/import.
- **One-Click Native Launchers** — Double-click `QCM Trainer.app` on macOS or `Launch QCM Trainer.vbs` on Windows; a zero-dependency Node server (`scripts/serve.mjs`) opens the browser and automatically shuts down when your last tab closes.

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

Only **Node.js LTS** (`>= 20`) is required (no Electron, no Docker, no Python).

### macOS (Apple Silicon & Intel)

1. Clone or download this repository.
2. Double-click or run the one-time installer in Terminal:
   ```bash
   chmod +x install.sh && ./install.sh
   ```
3. Double-click **`QCM Trainer.app`** at the project root (you can drag it to your Dock or `/Applications`).

### Windows

1. Clone or download this repository.
2. Double-click **`install.bat`** — installs dependencies, builds `dist/`, and creates a **`QCM Trainer`** shortcut on your Desktop.
3. Double-click **`Launch QCM Trainer.vbs`** (or the Desktop shortcut) to launch silently in the background with no visible console window.

> **Auto-shutdown & Multi-tab**: Closing a single tab does not stop the server if other tabs remain open. Once the last tab closes, `scripts/serve.mjs` cleanly shuts down after a short grace period.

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
| **ZIP (`.zip`)** | Bundles `.md` or `.json` plus a local images folder stored as `Blob` entries in `IndexedDB` | Validated on import & round-trip export |

---

## Project Structure

```plaintext
.
├── assets/                     # README logo, main screenshots & question-types/ gallery
├── docs/                       # Detailed question types & syntax guide (with previews)
├── .github/workflows/ci.yml    # GitHub Actions CI (typecheck, Vitest, build, architecture checks)
├── scripts/
│   ├── serve.mjs               # Zero-dependency local server + SSE/beacon auto-shutdown
│   └── build-launchers.mjs     # Pure-Node PNG/ICO/ICNS icon & macOS .app generator
├── src/
│   ├── assets/                 # In-app icons & assets.registry.ts
│   ├── config/                 # defaults.config.ts (scoring, timers, shortcuts)
│   ├── domain/                 # Pure TS models, validators, promptGenerator, quiz/scoring/randomizer engines
│   ├── i18n/                   # EN & FR localization dictionaries (fr.json, en.json)
│   ├── parsers/                # Markdown, JSON, ZIP & serializer/factory modules
│   ├── storage/                # IndexedDB (idb) repositories, seed demo & backupService
│   ├── styles/                 # tokens.css (palette & radii), themes.css (Light/Dark), components CSS
│   └── ui/                     # React 19 views, components & hooks
├── tests/                      # Vitest unit suites (parsers, validator, prompt, i18n, zip, engines)
├── AI_GUIDE.md                 # Engineering rules & architecture guardrails
├── install.sh / install.bat    # One-step macOS & Windows setup scripts
├── Launch QCM Trainer.vbs      # Windows silent launcher
└── LICENSE                     # MIT License
```

---

## Development & Tests

```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server with HMR
npm run typecheck    # Strict TypeScript check (tsc --noEmit)
npm test             # Run Vitest unit test suite
npm run build        # Production build to dist/
npm run preview      # Launch local build via scripts/serve.mjs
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
