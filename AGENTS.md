# AGENTS.md — Guidance for AI agents working on ScoreGrid

Offline-capable PWA to track scores for card and party games (Doppelkopf, Skat, Minigolf).
No build step, no dependencies, no backend: static files only.

## Hard rules (set by the repo owner — do not violate)

1. **No GitHub configuration changes.** Never modify or add workflow files,
   Pages settings, branch protection, or any other repository configuration.
   This includes anything under `.github/` — **unless the repo owner
   explicitly requests a specific change** (e.g. "add a workflow step that
   copies X"): then make exactly that change and nothing beyond it.
2. **Commit only after the user's explicit confirmation**, and **only to the
   branch `mistral-ai-dev`**. Never commit to `main`, `dev`, or other branches
   unless the user explicitly asks for that branch by name.
3. **Always update both app files synchronously.** Feature and fix changes must
   be applied to both:
   - `index.html` — the PWA version (repo root)
   - `standalone/game-scoreboard3.html` — the self-contained single-file canvas
     version (icons are embedded as data URIs there; the PWA uses `icons/`)
   After edits, verify the two files carry identical feature state.
4. **Push to `dev` and `main` only via pull requests.** Never push directly
   to `dev` or `main` — even if credentials would bypass branch protection.
   Workflow: commits go to `mistral-ai-dev`, then a PR `mistral-ai-dev`
   → `dev` (merged by the repo owner); releases go as a PR `dev` → `main`.
   PRs are merged with merge commits, not squash merges (squash merges
   duplicate content under new SHAs and break later rebase merges).

## Project layout

- `index.html` — complete app (HTML/CSS/JS in one file), PWA meta tags,
  service worker registration
- `manifest.webmanifest` — web app manifest (name: ScoreGrid)
- `sw.js` — service worker; bump the `CACHE` version string on every UI change
  so installed clients pick up updates
- **Cache version tracking:** the counter follows *published* code — anything
  merged into `main` **or `dev`** (both branches are deployed to GitHub Pages,
  so a push to `dev` publishes as well). Published so far: `v1`–`v5` (via
  `main`), `v6` (via `dev`, PR #15), `v7` (via `dev` and `main`, PR #16),
  `v8` (via `dev`, PR #17). A working branch sets `CACHE` to the next value
  above the highest published version and keeps it stable while the feature
  evolves (currently `scoregrid-v9` on `mistral-ai-dev`). When the feature
  is merged to `dev`/`main`, that value becomes the new published baseline
  and the next feature continues from there. Intermediate versions that were
  never merged must not push the counter forward.
- `icons/` — generated PNG app icons (192/512, maskable-safe motif)
- `standalone/game-scoreboard3.html` — original single-file canvas version

## Conventions

- App name is **ScoreGrid** (never "ScoreBoard").
- localStorage keys are versioned: `game-scoregrid-saves` (current: v3,
  envelope `{ v: 3, saves: [...] }` where every save has a mandatory `name`
  defaulting to the game type label) is the current save key;
  `game-scoreboard-saves` (v1: bare saves array, used by apps up to the `dev`
  branch) is legacy and is only read by the v1→v2 migration, which must never
  drop users' saved games. The v2→v3 migration adds the game name to existing
  saves. Never rename keys without an incremental migration step.
- Version marker key: `scoregrid-storage-version`.
- Refresh the build timestamp (`Build <date> <time> UTC`) in **both** app files on
  every commit that changes app files — it is stamped manually at
  commit-preparation time.
- There is no build step: validate changes with `node --check` on the extracted
  inline script and `sw.js`, and keep `manifest.webmanifest` valid JSON.
- All data stays client-side (localStorage only, no network calls). Do not
  introduce servers, trackers, or third-party requests.
