# @setflow/musician

React + Vite + Tailwind PWA for the worship team, used on phones.

- `pnpm dev` at the repo root runs the API (:4000) and this app (:5173). Vite proxies `/api` to the API.
- For production, build with `VITE_API_URL=https://api.example.org pnpm --filter @setflow/musician build` and serve `dist/` with a fallback to `index.html`.

What it does:

- Log in, set up a church, or join one with an invite link (`/join/:code`).
- Song library with a ChordPro editor, live preview, and a converter for pasted chords-above-lyrics sheets.
- Lineup builder per service: songs, the key for each, flow, leader and notes; save as a draft or submit. Copy an earlier lineup when planning a new service.
- Chords (transposed, with a capo hint), Nashville numbers and lyrics-only views. The chosen view is remembered on the phone.
- The last opened lineup is saved on the phone for practice without signal.
- Admin pages: church details and branding (logo URLs, brand colour), members and roles, invite links.

Not yet: the church logo as the home-screen icon (needs a per-church manifest), and uploading logo files (URLs only until the file storage in phase 4).
