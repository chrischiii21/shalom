# @setflow/console

Electron + React desktop app for the projector operator (Windows first).

- `pnpm --filter @setflow/console dev` builds the renderer and starts Electron. It talks to the API at the server URL entered on the login screen (default http://localhost:4000).
- `pnpm --filter @setflow/console dist` builds the Windows installer with electron-builder (output in `apps/console/release`).
- Bible text: put `ceb1917.json`, `kjv.json` and `tgl1905.json` in `data/bible/` (see its README). They're bundled into the installer.

How it works:

- Log in once. Pick a service and **Sync**: the service, lineup, songs, sermon, announcements, church theme and every image are saved on the laptop (`%APPDATA%/@setflow/console/store.json` and `cache/`). From then on it runs with no internet.
- Top: **Preview** (green) and **Live** (red) monitors with the controls between them: Next/Take, Cut or Fade, Black, Clear text, Logo.
- Bottom: service order (drag to reorder; saved to the server when online), slide thumbnails, and Bible, announcements and theme panels.
- Easy mode (default): click a slide to put it live; Preview shows what comes next. Tick **Preview first, then take** to click into Preview and press Enter to take it live. Double-click always goes live.
- Keys: ←/→ (or ↑/↓, Space, PageUp/PageDown) move through slides and roll into the next item; Enter next/take; B black; C clear text; L logo.
- **Open output** puts a borderless full-screen window on the second display (a 960×540 window when there's only one screen).
- **Songs** tab: search the whole song library (title, artist or any lyric line). Sync saves the library on the laptop, so this works offline. Clicking a song adds it to the order after the current item, marked Requested; requested songs stay on this laptop and aren't sent back to the server.
- Every minute while online it checks the server and shows a notice when the lineup or sermon changed since the last sync.

Smoke test: `SETFLOW_USER_DATA=<profile dir> SETFLOW_SMOKE=<out dir> npx electron .` opens the first synced service, puts a slide live, opens the output and saves screenshots (see `electron/smoke.cjs`).

Differences from the plan: the local cache is a JSON file instead of SQLite (no native module to rebuild on the church laptop), and changes are noticed by polling every minute instead of Socket.IO.
