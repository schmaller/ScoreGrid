# ScoreGrid

**[Deutsch](#deutsch) · [English](#english)**

Offline-fähige PWA zum Punktezählen für Karten- und Partyspiele — Doppelkopf, Skat und Minigolf.
Offline-capable PWA scoreboard for card and party games — Doppelkopf, Skat, and Minigolf.

| Start / Start menu | Neues Spiel / New game | Spielbrett / Scoreboard | Sync / Sync settings |
|---|---|---|---|
| ![Start menu](docs/screenshots/ScoreGrid-menu.png) | ![New game](docs/screenshots/ScoreGrid-new_game.png) | ![Scoreboard](docs/screenshots/ScoreGrid-scoreboard.png) | ![Sync settings](docs/screenshots/ScoreGrid-sync_settings.png) |

---

<a id="deutsch"></a>
## Deutsch

### Installation

ScoreGrid wird als statische Website über GitHub Pages bereitgestellt — es gibt keinen
App Store. Einfach die Adresse in einem Browser öffnen und als App installieren:

| Deployment | Quelle | URL |
|---|---|---|
| **Stabil** | `main`-Branch | **https://schmaller.github.io/ScoreGrid/stable/** |
| **Entwicklung** | `dev`-Branch | **https://schmaller.github.io/ScoreGrid/dev/** |

**Als App installieren (empfohlen):**
- **Android (Chrome):** Adresse öffnen → Menü ⋮ → *Zum Startbildschirm hinzufügen*
- **iPhone/iPad (Safari):** Adresse öffnen → Teilen-Symbol → *Zum Home-Bildschirm*
- **Desktop (Chrome/Edge):** Adressleiste → Install-Symbol

Danach startet ScoreGrid wie eine native App im Vollbild und funktioniert **komplett
offline** (Service Worker speichert die App lokal). Alle Daten bleiben auf dem Gerät
bzw. auf dem eigenen WebDAV-Server — es gibt kein Backend und kein Tracking.

### Kurzanleitung

**Neues Spiel anlegen**
1. Auf der Startseite einen Spieltyp wählen: **Doppelkopf** (4 Spieler), **Skat**
   (3 Spieler) oder **Minigolf** (1–12 Spieler, frei wählbar).
2. Im Setup-Feld **„Spielname"** einen Namen eingeben — vorbefüllt mit dem Spieltyp
   (z. B. „am Hörnle Juli 2026"). Der Name lässt sich später per Fingertipp auf die
   Überschrift im Spielbrett jederzeit ändern.
3. Spielernamen eintragen (leere Felder werden zu „Spieler 1", „Spieler 2", …) und
   **Start Game** tippen.

**Punkte erfassen (Doppelkopf/Skat)**
- Pro Runde die Gewinner-Zellen antippen (grün), dann die Verlierer (rot); nochmaliges
  Antippen nimmt die Markierung zurück (neutral).
- Die **Rundepunkte** rechts eintragen — bei Doppelkopf sind auch **0 Punkte** gültig.
- Die Zellwerte werden automatisch berechnet: 2 gegen 2 normal, 1 gegen 3 Solo (Alleinspieler
  bekommt das Dreifache); die Rundensumme ist immer 0. Bei Skat erhalten Gewinner +Rundepunkte
  und Verlierer −Rundepunkte.

**Minigolf**
- Schläge pro Spieler direkt in die Zelle eintragen; pro Runde wird das beste
  Ergebnis automatisch grün markiert, das schlechteste rot.
- **Gewinner ist die niedrigste Summe** — in der Σ-Zeile unten grün hinterlegt, die
  höchste Summe rot. Bei Doppelkopf/Skat ist es umgekehrt (höchste Summe = grün).

**Runden-Sperre**
- Sobald eine Runde konsistent ausgefüllt ist und 5 Sekunden nichts mehr eingegeben
  wurde, wird sie **gesperrt**. Jede Änderung an einer gesperrten Runde muss
  vorher bestätigt werden.
- Ist die letzte Runde vollständig, wird automatisch eine neue leere Runde angelegt
  und der Bildschirm dorthin gescrollt. Runden lassen sich auch manuell über
  **+ Round** hinzufügen.

**Spielbrett-Kopfzeile**
- Fingertipp auf den Spielnamen in der Kopfzeile → Spiel umbenennen.
- **‹ Menu** zurück zur Startseite; dort unter **Continue Game** gespeicherte Spiele
  fortsetzen (Papierkorb = löschen, mit Bestätigung).

**WebDAV-Synchronisierung (optional)**
- Unter **⚙ WebDAV Settings** Server-URL (z. B. Nextcloud:
  `https://cloud.example.org/remote.php/dav/files/BENUTZER/ScoreGrid/`), Benutzername
  und Passwort eingeben (wird nur auf dem Gerät gespeichert) und das **Sync-Intervall**
  in Sekunden (1–300, Standard 5) setzen.
- **Save & Sync** speichert und überträgt; **Test connection** prüft die Verbindung.
- Jedes Spiel liegt als eigene Datei (`sb_….json.gz`) auf dem Server. Änderungen werden
  beim Speichern hochgeladen, in konfigurierbarem Intervall auf Änderungen anderer
  Geräte geprüft und **automatisch zusammengeführt** (drei-Wege-Merge auf Rundenebene;
  Spielernamen kommen immer vom lokalen Gerät, der Spielname wird wie Rundendaten
  zusammengeführt: einseitige Änderung gewinnt, Konflikt → Serverstand).
- Neue Spiele auf dem Server erscheinen unter **Sync** auf der Startseite (Voransicht
  mit Name, Spielern, Rundenzahl); mit ✕ ignorierte Spiele lassen sich über
  *„Show N ignored games"* wieder anzeigen.
- **Wichtig:** Der WebDAV-Server muss CORS-Anfragen erlauben. Eine komplette
  Anleitung (Nextcloud, Apache, nginx) steht in
  [`docs/webdav-cors.md`](docs/webdav-cors.md).

### Datenschutz

ScoreGrid überträgt nichts an Dritte: Spielstände liegen im `localStorage` des Browsers
und — bei aktivierter Sync-Funktion — auf dem eigenen WebDAV-Server. Keine Server,
keine Cookies, kein Tracking, keine Konten.

### Entwicklung

- Alles steckt in `index.html` (HTML/CSS/JS, keine Abhängigkeiten, kein Build-Schritt);
  `standalone/game-scoreboard3.html` ist die eigenständige Ein-Datei-Version.
- Tests: `node tests/run-tests.js` (läuft ohne Abhängigkeiten direkt in Node).
- Das Pages-Deployment (`.github/workflows/static.yml`) veröffentlicht `main` nach
  `/stable/` und `dev` nach `/dev/`.
- Der Service-Worker-Cache trägt eine Versionsnummer (`scoregrid-v9`), die bei jeder
  Veröffentlichung erhöht wird.

---

<a id="english"></a>
## English

### Installation

ScoreGrid is served as a static website via GitHub Pages — no app store required.
Open the address in a browser and install it as an app:

| Deployment | Source | URL |
|---|---|---|
| **Stable** | `main` branch | **https://schmaller.github.io/ScoreGrid/stable/** |
| **Development** | `dev` branch | **https://schmaller.github.io/ScoreGrid/dev/** |

**Install as an app (recommended):**
- **Android (Chrome):** open the URL → menu ⋮ → *Add to Home screen*
- **iPhone/iPad (Safari):** open the URL → share icon → *Add to Home Screen*
- **Desktop (Chrome/Edge):** address bar → install icon

ScoreGrid then launches full-screen like a native app and works **fully offline**
(the service worker stores the app locally). All data stays on your device and your
own WebDAV server — no backend, no tracking.

### Quick start

**Create a game**
1. Pick a game type on the start screen: **Doppelkopf** (4 players), **Skat**
   (3 players), or **Minigolf** (1–12 players, freely selectable).
2. Enter a **game name** — prefilled with the game type (e.g. "am Hörnle Juli 2026").
   You can rename the game at any time by tapping the header in the score board.
3. Enter the player names (empty fields become "Player 1", "Player 2", …) and tap
   **Start Game**.

**Recording scores (Doppelkopf/Skat)**
- Tap a player's cell to mark them as a **winner** (green), tap again for
  **loser** (red), tap again to clear (neutral).
- Enter the **round score** on the right — for Doppelkopf, **0 is a valid score**.
- Cell scores are computed automatically: 2 vs 2 as entered, 1 vs 3 solo (the solo
  player gets three times the round score); the round always sums to 0. In Skat,
  winners get +round score, losers −round score.

**Minigolf**
- Enter strokes per player directly in the cell; within each round the best result
  is marked green automatically, the worst red.
- **The lowest total wins** — highlighted green in the Σ totals row, the highest
  total red. Doppelkopf/Skat are the opposite (highest total = green).

**Round locking**
- Once a round is consistent and no input happened for 5 seconds, it is **locked**.
  Any edit to a locked round requires an explicit confirmation first.
- When the last round is complete, a new empty round is added automatically and the
  view scrolls to it. You can also add rounds manually with **+ Round**.

**Board header**
- Tap the game name in the header to rename the running game.
- **‹ Menu** returns to the start screen; **Continue Game** lists saved games
  (trash icon = delete, with confirmation).

**WebDAV sync (optional)**
- Under **⚙ WebDAV Settings** enter the server URL (e.g. Nextcloud:
  `https://cloud.example.org/remote.php/dav/files/USER/ScoreGrid/`), username and
  password (stored only on this device), and the **sync interval** in seconds
  (1–300, default 5).
- **Save & Sync** stores and transfers; **Test connection** verifies the setup.
- Each game lives in its own file (`sb_….json.gz`) on the server. Changes are pushed
  on save, other devices' changes are polled at the configured interval and
  **merged automatically** (three-way merge at round level; player names always come
  from the local device, the game name merges like round data: one-sided change wins,
  conflict → server state).
- Games found on the server appear under **Sync** on the start screen (preview with
  name, players, and round count); dismissed games can be restored via
  *"Show N ignored games"*.
- **Important:** the WebDAV server must send CORS headers. A full setup guide
  (Nextcloud, Apache, nginx) is available in
  [`docs/webdav-cors.md`](docs/webdav-cors.md).

### Privacy

ScoreGrid talks to nobody else: game data lives in your browser's `localStorage`
and — with sync enabled — on your own WebDAV server. No servers, no cookies, no
tracking, no accounts.

### Development

- Everything lives in `index.html` (HTML/CSS/JS, no dependencies, no build step);
  `standalone/game-scoreboard3.html` is the self-contained single-file version.
- Tests: `node tests/run-tests.js` (plain Node, no dependencies).
- The Pages deployment (`.github/workflows/static.yml`) publishes `main` to `/stable/`
  and `dev` to `/dev/`.
- The service-worker cache carries a version number (`scoregrid-v9`) that is bumped
  with every release.

## Structure

- `index.html` – the app (PWA, HTML/CSS/JS, no dependencies, no build step)
- `standalone/game-scoreboard3.html` – self-contained single-file version
- `docs/webdav-cors.md` – WebDAV server setup guide (CORS for Nextcloud/Apache/nginx)
- `docs/screenshots/` – app screenshots used in this README
- `manifest.webmanifest` – web app manifest
- `sw.js` – service worker
- `icons/` – app icons (192/512, generated, maskable-safe motif)
- `tests/run-tests.js` – test suite (plain Node)
