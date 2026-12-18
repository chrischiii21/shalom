# Shalom: notes for Claude

Shalom is a church worship system: one web app for the whole team (lineups, chords, keys, sermons with PPT upload or verse entry, a home dashboard and a team feed; menus follow each person's roles) and a Windows projector console (Electron, offline-first), sharing one Node backend. The MVP plan is in `PLAN.md`; follow its scope and build order, and treat its "Out of scope for v1" list as off-limits unless asked.

## Layout

- `packages/shared`: pure TypeScript used by every app (roles, ChordPro parser, transposition, Nashville numbers, slides). No Node or browser APIs here. It ships TypeScript source (no build step); Vite, tsx and vitest read it directly, and tsup bundles it into the server.
- `server`: Express 5 + Mongoose 8 + zod + JWT. `src/app.ts` wires routes; `src/models` holds every collection; `src/routes` one file per area.
- `packages/web`: React pieces shared by the two web apps (API client, auth context, login/join pages, base Tailwind styles). Browser-only; ships TS source like `shared`.
- `apps/musician` (the web app for every role, React PWA, :5173), `apps/pastor` (:5174, only forwards old pastor-portal links to the musician app), `apps/console` (Electron; `electron/main.cjs` keeps the offline store and talks to the API, the React renderer draws the operator and output windows). See each README.
- `data/bible`: public-domain Bible JSON made with `scripts/import-bible.mjs`; read by the server (verse previews) and bundled into the console.

## Commands

- `pnpm install`, `pnpm dev` (API :4000, musician :5173, pastor :5174), `pnpm dev:api`, `pnpm test`, `pnpm typecheck`, `pnpm build`
- Console: `pnpm --filter @shalom/console dev`; installer: `pnpm --filter @shalom/console dist`
- One package: `pnpm --filter @shalom/shared test`
- Server DB tests use mongodb-memory-server; `SKIP_DB_TESTS=1` skips them, `MONGODB_TEST_URI` points them at a real server.

## Conventions

- Multi-church from day one: every church-owned document has `churchId`, and every church route lives under `/api/churches/:churchId`, behind `requireAuth` + `loadMembership`. Always filter queries by `req.membership.churchId`; never trust a churchId from the body.
- Permissions: `requireRole(...)` per route. Admins pass every role check. Non-members get 404, not 403.
- Validate every request body with zod at the top of the handler. Throw `HttpError` helpers (`badRequest`, `notFound`, `conflict`…) instead of writing error responses by hand; Express 5 forwards async errors.
- JSON output uses `id` (not `_id`) and never includes `passwordHash` (see `lib/schema.ts`).
- Songs are stored as ChordPro text. `sections` and `defaultFlow` are derived on every save; flows are arrays of section ids like `["v1","c1","v2","c1","b1","c1"]`.
- Keys are strings like `G`, `Bb`, `F#m`; validate with `isValidKey`.
- Put music and lyric logic in `packages/shared` with tests, not in the server or the apps, so the console and web apps always agree.
- User-facing error messages are plain sentences in sentence case, no "Error:" prefix.

## Licensing notes

- Only store lyrics the church enters itself; never bundle copyrighted song lyrics.
- Bible text: Ang Biblia 1917, KJV and Ang Dating Biblia 1905 are public domain. Biblica Open Ang Pulong sa Dios (CC BY-SA 4.0) needs its credit line shown and the text unchanged. RCPV/MBB/NIV need publisher permission first.
