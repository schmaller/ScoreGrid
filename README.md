# ScoreGrid

Offline-capable PWA to track scores for card and party games.

## Features

- **Doppelkopf** (4 players): 2 vs 2 or solo (1 vs 3, solo player gets 3× the round score), round sums always 0
- **Skat** (3 players): winners get +round score, losers −round score
- **Minigolf** (1–12 players): stroke entry per player, lowest = winner (green), highest = loser (red)
- Tap cells to cycle neutral → winner → loser
- Confirmation dialog before editing completed rounds
- Auto-save to `localStorage`, multiple saved games with continue/delete
- **WebDAV sync** (optional): push/pull saved games to your own WebDAV server
  (Nextcloud, etc.) with automatic three-way merge; see
  [`docs/webdav-cors.md`](docs/webdav-cors.md) for server-side CORS setup

## PWA

- `manifest.webmanifest` with standalone display and maskable icons
- `sw.js` service worker: precached app shell, cache-first with runtime caching, offline navigation fallback
- Installable on Android/iOS/desktop; works fully offline

## Run

Static files only — serve with any web server, e.g.:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

(Service worker requires `http://localhost` or HTTPS.)

## Structure

- `index.html` – app (HTML/CSS/JS, no dependencies, no build step)
- `standalone/game-scoreboard3.html` – self-contained single-file canvas version
- `docs/webdav-cors.md` – WebDAV server setup guide (CORS for Nextcloud/Apache/nginx)
- `manifest.webmanifest` – web app manifest
- `sw.js` – service worker
- `icons/` – app icons (192/512, generated, maskable-safe motif)
