# @shalom/console

Electron + React desktop app for the projector operator (Windows first).

- `pnpm --filter @shalom/console dev` builds the renderer and starts Electron. It talks to the API at the server URL entered on the login screen (default http://localhost:4000).
- `pnpm --filter @shalom/console dist` builds the Windows installer with electron-builder (output in `apps/console/release`).
- Bible text: put `ceb1917.json`, `kjv.json` and `tgl1905.json` in `data/bible/` (see its README). They're bundled into the installer.

How it works:

- Log in once. Pick a service and **Sync**: the service, lineup, songs, sermon, announcements, church theme and every image are saved on the laptop (`%APPDATA%/@shalom/console/store.json` and `cache/`). From then on it runs with no internet.
- Layout follows a video switcher, in light or dark (toggle in the header):
  - Left: Songs, Bible, Slides (announcements) and Settings panels.
  - Top: **Preview** (green) and **Live** (red) monitors with the switcher between them: clock, service timer (starts when the first slide goes live), Take/Next, Prev/Next, Cut or Fade, Black, Clear text, Logo.
  - Middle: the running order as tiles showing each entry's first slide, with a red bar on the live entry and a green bar on the one in Preview. Drag tiles to reorder (saved to the server when online).
  - Bottom: the selected entry's slides, then a status bar (online or offline, last sync, projector output, shortcuts).
- **Backgrounds per entry:** each song, the sermon and the announcements can have their own background (a preset, or an image or video imported in Studio Settings) from the button beside its heading. Font, size and layout stay service-wide. Song backgrounds are keyed by song, so a song keeps its background in every service; they're saved on this laptop only.
- Easy mode (default): click a slide to put it live; Preview shows what comes next. Tick **Preview first, then take** to click into Preview and press Enter to take it live. Double-click always goes live.
- Keys: ←/→ (or ↑/↓, Space, PageUp/PageDown) move through slides and roll into the next item; Enter next/take; B black; C clear text; L logo.
- **Open output** puts a borderless full-screen window on the second display (a 960×540 window when there's only one screen).
- **Songs** tab: search the whole song library (title, artist or any lyric line). Sync saves the library on the laptop, so this works offline. Clicking a song adds it to the order after the current item, marked Requested; requested songs stay on this laptop and aren't sent back to the server.
- Every minute while online it checks the server and shows a notice when the lineup or sermon changed since the last sync.

Smoke test: `SHALOM_USER_DATA=<profile dir> SHALOM_SMOKE=<out dir> npx electron .` opens the first synced service, puts a slide live, opens the output and saves screenshots (see `electron/smoke.cjs`).

Differences from the plan: the local cache is a JSON file instead of SQLite (no native module to rebuild on the church laptop), and changes are noticed by polling every minute instead of Socket.IO.
