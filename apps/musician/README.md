# @shalom/musician

React + Vite + Tailwind PWA for the whole church team, used on phones: worship team, pastors and admins all use this one app, and each person sees what their roles allow. The old pastor portal (`apps/pastor`) now only forwards here.

- `pnpm dev` at the repo root runs the API (:4000) and this app (:5173). Vite proxies `/api` to the API.
- For production, build with `VITE_API_URL=https://api.example.org pnpm --filter @shalom/musician build` and serve `dist/` with a fallback to `index.html`.

What it does:

- Log in, set up a church, or join one with an invite link (`/join/:code`).
- **Home** (`/`): to-dos for the coming two weeks from the roles the person actually holds (build or submit the lineup, add or submit the sermon, practise the songs, sync the console, unused invites), each tagged with its role. The next service shows the same three hand-offs for everyone (lineup, sermon, console sync), its songs and keys, and the latest team posts. It refetches when the tab comes back into view and every minute.
- **Team** (`/team`): a feed for the church team: posts, likes and comments; links are clickable and YouTube links show a preview. Authors (and admins) can delete posts. Refreshes every 20 seconds while open.
- **Sermons** (`/services/:id/sermon`, pastors): the sermon editor that used to be the pastor portal.
- Song library with a ChordPro editor, live preview, and a converter for pasted chords-above-lyrics sheets.
- Lineup builder per service: songs, the key for each, flow, leader and notes; save as a draft or submit. Copy an earlier lineup when planning a new service.
- Chords (transposed, with a capo hint), Nashville numbers and lyrics-only views. The chosen view is remembered on the phone.
- The last opened lineup is saved on the phone for practice without signal.
- Admin pages: church details and branding (logo URLs, brand colour), members and roles, invite links.

Not yet: the church logo as the home-screen icon (needs a per-church manifest), and uploading logo files (URLs only until the file storage in phase 4).
