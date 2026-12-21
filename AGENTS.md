# AGENTS.md — Guidance for AI agents working on ScoreGrid

Offline-capable PWA to track scores for card and party games (Doppelkopf, Skat, Minigolf).
No build step, no dependencies, no backend: static files only.

## Hard rules (set by the repo owner — do not violate)

1. **No GitHub configuration changes.** Never modify or add workflow files,
   Pages settings, branch protection, or any other repository configuration.
   This includes anything under `.github/`.
2. **Commit only after the user's explicit confirmation**, and **only to the
   branch `mistral-ai-dev`**. Never commit to `main`, `dev`, or other branches
   unless the user explicitly asks for that branch by name.
3. **Always update both app files synchronously.** Feature and fix changes must
   be applied to both:
   - `index.html` — the PWA version (repo root)
   - `standalone/game-scoreboard3.html` — the self-contained single-file canvas
     version (icons are embedded as data URIs there; the PWA uses `icons/`)
   After edits, verify the two files carry identical feature state.

## Project layout

- `index.html` — complete app (HTML/CSS/JS in one file), PWA meta tags,
  service worker registration
- `manifest.webmanifest` — web app manifest (name: ScoreGrid)
- `sw.js` — service worker; bump the `CACHE` version string on every UI change
  so installed clients pick up updates
- **Cache version tracking:** the counter follows *released* code (merged into
  `main`), never intermediate feature-branch bumps. Released so far: `v1`–`v5`
  (current `main`/`dev` = `scoregrid-v5`). A feature branch sets `CACHE` to the
  next value above the highest released version and keeps it stable while the
  feature evolves (currently `scoregrid-v6` on `feature/synch`). When the
  feature is merged to `main`, that value becomes the new released baseline and
  the next feature continues from there. Intermediate versions that were never
  merged must not push the counter forward.
- `icons/` — generated PNG app icons (192/512, maskable-safe motif)
- `standalone/game-scoreboard3.html` — original single-file canvas version

## Conventions

- App name is **ScoreGrid** (never "ScoreBoard").
- localStorage keys are versioned: `game-scoregrid-saves` (v2: envelope
  `{ v: 2, saves: [...] }`) is the current save key; `game-scoreboard-saves`
  (v1: bare saves array, used by apps up to the `dev` branch) is legacy and is
  only read by the v1→v2 migration, which must never drop users' saved games.
  Never rename keys without an incremental migration step.
- Version marker key: `scoregrid-storage-version`.
- Refresh the build timestamp (`Build <date> <time> UTC`) in **both** app files on
  every commit that changes app files — it is stamped manually at
  commit-preparation time.
- There is no build step: validate changes with `node --check` on the extracted
  inline script and `sw.js`, and keep `manifest.webmanifest` valid JSON.
- All data stays client-side (localStorage only, no network calls). Do not
  introduce servers, trackers, or third-party requests.
