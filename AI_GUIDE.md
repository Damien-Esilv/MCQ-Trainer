# AI Engineering Guide — QCM Trainer

This document defines mandatory software engineering rules for all human and AI-assisted contributions to **QCM Trainer**.

---

## 1. Mandatory Internationalization (`i18n`)
- **Zero hardcoded user-facing strings** in React components, validators, parsers, or error handlers.
- Every UI label, tooltip, confirmation message, and validation error must go through `t('key.subKey', params)` defined in `src/i18n/index.ts`.
- Any new key must be added to both `src/i18n/locales/fr.json` and `src/i18n/locales/en.json`.
- Note: `promptGenerator` templates remain in **English** in all locales for optimal LLM instruction compliance.

## 2. Design System & Centralized Color Tokens
- **Single source of truth**: all colors (hex, `rgb`, `rgba`, `hsl`), spacing scale, border radii, and font definitions must live **only** in `src/styles/tokens.css`.
- `src/styles/themes.css`, other CSS stylesheets, and `.tsx` components must reference **only** CSS custom properties (`var(--color-...)`, `var(--palette-...)`).
- **Zero gradients**: `linear-gradient`, `radial-gradient`, and `conic-gradient` are strictly forbidden anywhere in the codebase.
- **No hardcoded colors** outside `src/styles/tokens.css`.

## 3. Centralized Asset Registry
- Every image, SVG icon, or illustration must be registered in `src/assets/assets.registry.ts` and referenced through `ASSETS.*` (or `<AppIcon name="..." />`).

## 4. Modularity & 500-Line File Limit
- **No source file (`src/**/*.ts`, `src/**/*.tsx`, `src/**/*.css`) may exceed 500 lines.**
- Split responsibilities cleanly whenever a file approaches ~350–400 lines:
  - Separate parsing from serialization.
  - Extract view sub-sections into focused components under `src/ui/components/`.
  - Extract reusable stateful logic into hooks under `src/ui/hooks/`.
- Follow the Single Responsibility Principle: small functions, early returns, no duplicated logic.
- Always render modals and overlays via React portals (`createPortal(..., document.body)`) so parent animations or `overflow` rules never trap `position: fixed` elements.

## 5. Strict Layer Decoupling
- **`src/domain/`**: pure TypeScript business logic — **zero React imports and zero DOM access** (`window`, `document`, `HTMLElement`).
- **`src/parsers/`**: conversion from JSON, Markdown, and ZIP inputs into the unified domain model.
- **`src/storage/`**: local disk persistence backed by Tauri (`src-tauri/src/storage.rs`).
- **`src-tauri/`**: native Tauri v2 Rust backend for atomic JSON/binary disk persistence and native file dialogs.
- **`src/ui/`**: React presentation components, views, and hooks.

## 6. Code Quality, Strict Typing & Testing
- TypeScript `strict` mode is mandatory (`npm run typecheck` must pass with 0 errors).
- Every change to domain logic, parsers, validators, randomizer, or scoring engine must be covered by **Vitest** unit tests (`npm test`).
- Before finishing any change, verify:
  1. `npm test` passes.
  2. `npm run typecheck` passes.
  3. `npm run build` succeeds.
  4. All `src/` files remain `<= 500` lines with zero gradients and zero hardcoded colors outside `tokens.css`.
