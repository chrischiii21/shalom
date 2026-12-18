# Shalom

Worship lineups, chords and projection for churches. A CGM Digital Solutions project.

Three apps share one backend:

| App | Who uses it | Tech | Status |
| --- | --- | --- | --- |
| `apps/musician` | Everyone on the team (worship team, pastors, admins), on phones | React PWA | Phase 2 |
| `apps/pastor` | Old pastor portal links: forwards them to `apps/musician` | React | Merged |
| `apps/console` | Projector operator, on the church laptop | Electron (Windows) | Phase 3 |
| `server` | All three apps | Node, Express, MongoDB | **Phase 1: done** |
| `packages/shared` | All of the above | TypeScript | **Phase 1: done** |

The full MVP plan (scope, data model, build order) is in `PLAN.md`.

## What phase 1 includes

**`packages/shared`**: logic every app needs, written once:

- Roles and permission checks (`hasAnyRole`)
- ChordPro parsing, including plain headers like `Verse 1` or `Chorus:` (`parseChordPro`)
- Import of pasted chords-above-lyrics sheets (`chordsOverLyricsToChordPro`)
- Transposition to any key, spelled correctly for that key (`transposeSheetToKey`)
- Nashville numbers (`toNumbersSheet`), lyrics only (`toPlainLyrics`), capo suggestions (`suggestCapo`)
- Projector slides in song-flow order (`buildSlides`)

**`server`**: the API:

- Register a new church (first user becomes admin), log in, `GET /me`
- Invite links with roles; join with an invite code
- Members and roles, with a guard so a church always keeps at least one admin
- Church settings and branding: logo, brand colour, slide theme, CCLI licence number
- Song library: create, list and search, edit, delete, and convert a pasted chord sheet
- Models for Service, Lineup, Sermon and Announcement, ready for phases 2–4

## Getting started

You need Node 20 or newer and pnpm (`corepack enable` turns pnpm on), plus MongoDB: Docker, a local install, or a free MongoDB Atlas cluster.

```bash
pnpm install
docker compose up -d                 # local MongoDB on port 27017 (skip if you use Atlas)
cp server/.env.example server/.env   # then set JWT_SECRET (and MONGODB_URI for Atlas)
pnpm dev                             # API on http://localhost:4000
```

Check it's running: `curl http://localhost:4000/api/health`

## Tests

```bash
pnpm test         # all packages
pnpm typecheck    # TypeScript across the repo
```

The server's database tests start an in-memory MongoDB with `mongodb-memory-server`, which downloads a MongoDB binary the first time (about 100 MB). To use your own database instead, set `MONGODB_TEST_URI`. To skip them, set `SKIP_DB_TESTS=1`.

## API

All responses are JSON. Errors look like `{ "error": "message", "details": [...] }`.
Send `Authorization: Bearer <token>` for everything except health, register, login and invite preview.

| Method | Path | Who | What |
| --- | --- | --- | --- |
| GET | `/api/health` | Anyone | Health check |
| POST | `/api/auth/register` | Anyone | `{ name, email, password, churchName }` starts a church; `{ …, inviteCode }` joins one |
| POST | `/api/auth/login` | Anyone | `{ email, password }` → `{ token, user, memberships }` |
| GET | `/api/auth/me` | Logged in | Current user and their churches |
| GET | `/api/invites/:code` | Anyone | Invite preview with church name and branding |
| POST | `/api/invites/:code/accept` | Logged in | Join another church with an existing account |
| GET | `/api/churches/:churchId` | Member | Church settings and your roles |
| PATCH | `/api/churches/:churchId` | Admin | Name, location, branding, slide theme, CCLI number |
| GET | `/api/churches/:churchId/members` | Member | Members and roles |
| PATCH | `/api/churches/:churchId/members/:userId` | Admin | `{ roles }` |
| DELETE | `/api/churches/:churchId/members/:userId` | Admin | Remove a member |
| POST | `/api/churches/:churchId/invites` | Admin | `{ roles, email?, maxUses?, expiresInDays? }` → `{ invite, url }` |
| GET | `/api/churches/:churchId/invites` | Admin | Active invites |
| DELETE | `/api/churches/:churchId/invites/:inviteId` | Admin | Revoke an invite |
| GET | `/api/churches/:churchId/songs?q=` | Member | List or search songs (without lyrics) |
| POST | `/api/churches/:churchId/songs` | Admin, leader | Create a song from ChordPro |
| POST | `/api/churches/:churchId/songs/convert` | Admin, leader | `{ text }` chords-above-lyrics → ChordPro |
| GET | `/api/churches/:churchId/songs/:songId` | Member | One song with lyrics |
| PATCH | `/api/churches/:churchId/songs/:songId` | Admin, leader | Edit a song |
| DELETE | `/api/churches/:churchId/songs/:songId` | Admin, leader | Delete a song |

Example: start a church.

```bash
curl -X POST http://localhost:4000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Carlo","email":"carlo@example.com","password":"a-good-password","churchName":"Grace Fellowship Argao"}'
```

## Next: phase 2 (musician web app)

1. Scaffold `apps/musician` with Vite (see its README).
2. Add the service and lineup endpoints: `GET/POST /services`, `GET/PUT /services/:id/lineup`, `POST /services/:id/lineup/submit`.
3. Build the song editor, lineup builder and the three views using `@shalom/shared`.
