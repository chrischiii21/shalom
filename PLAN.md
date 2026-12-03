# Setflow MVP Plan

Exported from the Setflow MVP Plan doc on Dec 2, 2026. The doc is the source of truth; refresh this copy when the plan changes.

## Overview

The MVP gets one real Sunday service running end to end. The worship team submits a lineup with keys, the pastor submits verses or slides, and the projector console runs everything from one app, offline.

**The problem today.** Lineups arrive through chat. Lyrics run in EasyWorship, and Bisaya verses need a separate desktop app because EasyWorship has no Cebuano Bible. Operators retype lyrics and switch apps mid-service.

**The product: Setflow.** Three connected apps share one backend:

- **Musician web app**: songs, chords, keys and the weekly lineup, on phones.
- **Pastor portal**: a web app for uploading a PPT or entering sermon verses.
- **Projector console**: a Windows desktop app that runs the service on the projector.

**MVP goal.** Replace EasyWorship and the Bisaya app at your own church for 4 Sundays in a row. It's built as a CGM Digital Solutions project: accounts for multiple churches are designed in from day one, but only one church is onboarded.

## Users and roles

Five roles share one church account. One person can hold several, for example a worship leader who is also an admin.

| Role | App | What they do in the MVP |
| --- | --- | --- |
| Admin | Musician app (admin pages) | Create the church, invite members, assign roles, manage the song library |
| Worship leader | Musician app | Build and submit the lineup, set keys and song flow, add or edit songs |
| Musician or singer | Musician app | Open the lineup in the chosen key; switch between chords, numbers and lyrics-only views |
| Pastor | Pastor portal | Upload a PPT or enter verses, add a sermon title, submit |
| Projector operator | Projector console | Sync the service, arrange its order, run it live, look up unplanned verses |

## MVP scope per app

Each app does only what one Sunday needs. Anything else waits for a later phase.

### Musician web app (PWA on phones)

- Log in, and join the church through an invite link.
- Song library: title, artist, original key, BPM, time signature, and lyrics with chords in ChordPro format. Paste-in editor with live preview.
- Section tags (Verse 1, Chorus, Bridge) and a default song flow for each song.
- Lineup builder for a service date: add songs, set the key for each, reorder, assign the leader, add notes.
- Transposition with three views: chords, Nashville numbers, and lyrics only for singers.
- Submit the lineup (Draft or Submitted). Edits after submitting sync live to the console.
- The last opened lineup is cached for practice without signal.

### Pastor portal (web)

- A sermon entry for each service: title and speaker.
- **Mode A, upload slides:** .pptx or PDF. The server converts it to slide images, and the pastor previews them before submitting.
- **Mode B, enter verses:** references like Juan 3:16 or Roma 8:28-30. Pick one or two translations from Bisaya (Ang Biblia 1917), English (KJV) and Tagalog (Ang Dating Biblia 1905), all public domain. Preview the generated slides and optionally add main-point slides.
- Submit, and see whether the operator has synced it.

### Projector console (Windows desktop app)

- Log in once, pick the upcoming service, and download everything to a local database and image cache.
- Service order: announcements (simple text slides), worship songs and sermon, reordered by drag and drop.
- Live view: slide thumbnails for each item; click to go live. Keyboard shortcuts: arrow keys, B for a black screen, C to clear.
- Output window: borderless full screen on the second display. Basic theme settings: background colour or image, font and size.
- Quick Bible search in all three translations, offline, for verses the pastor adds on the spot.
- A notice when the lineup or sermon changes after syncing.
- Runs the whole service with no internet once synced.

### Church branding (all three apps)

- In church settings, the admin uploads the church logo (a square version and a wide version, PNG or SVG) and picks a brand colour.
- **Web apps:** the logo and church name show on the login page, the loading screen and the header, and the brand colour is used for buttons and accents.
- **Phone home screen:** the PWA uses the church logo as its app icon when musicians and pastors add it to their phones.
- **Projector console:** the logo shows on the startup screen and in the operator's header.
- **Projector output:** an optional logo slide for before and after the service, and an optional small corner logo on lyric and verse slides.

## Out of scope for v1

These wait until the MVP has run real Sundays:

- **Stage display** for musicians (current line, next line, chords), served over the church network. This is the first phase-2 feature.
- Team scheduling and availability, practice mode, metronome, audio tracks.
- Video backgrounds, live-stream overlays, NDI output.
- A Mac build of the console and native mobile apps.
- Importing songs from EasyWorship, Ultimate Guitar or SongSelect. Songs are pasted in manually at first.
- Copyrighted translations (Maayong Balita / RCPV, MBB, NIV) until there's permission from the publishers.
- Self-serve signup for other churches, billing, and the CGM product site.
- PPT animations and transitions. Converted slides are static images.

## Core flow: a week from lineup to Sunday

By Saturday night the whole service is ready on the projector laptop, with nothing retyped.

1. **Early in the week:** the worship leader builds the lineup, sets the key and flow for each song, and submits it.
2. **Practice:** musicians open the lineup on their phones, already in the right key and in their preferred view.
3. **By Saturday:** the pastor uploads slides or enters verses, previews the slides, and submits.
4. **Saturday night:** the operator opens the console, syncs the service, adds announcements, and checks every slide. Everything is now stored on the laptop.
5. **Sunday:** the operator runs the service from the console. Late lineup changes sync if there's internet, and unplanned verses come from quick search.
6. **After the service:** it's archived, and the lineup can be copied for a future Sunday.

## Data model

Every record carries a `churchId`, so adding more churches later needs no restructuring. A Service is the centre: the lineup, sermon and announcements all hang off it.

| Entity | Key fields | Notes |
| --- | --- | --- |
| Church | name, location, timezone, logoSquare, logoWide, brandColor, slideTheme | One account per church |
| User | name, email, passwordHash | Linked to churches through Membership |
| Membership | userId, churchId, roles[] | Roles: admin, leader, musician, pastor, operator |
| Song | title, artist, originalKey, bpm, timeSig, chordPro, sections[], defaultFlow[], ccliNumber? | Lyrics entered by the church |
| Service | churchId, date, title, status, order[] | `order` lists the items in running order |
| Lineup | serviceId, leaderId, status, entries[{songId, key, flow[], notes}] | Status: draft or submitted |
| Sermon | serviceId, pastorId, title, mode (slides or verses), slideImages[] or verses[{ref, translations[]}], mainPoints[], status | Original PPT kept for download |
| Announcement | serviceId, slides[{title, body}] | Entered by the operator |
| BibleVerse | translation, book, chapter, verse, text | Bundled read-only into the console's SQLite file |

## Tech stack and architecture

One JavaScript backend serves all three apps, and the console keeps its own offline copy of each service.

```
Musician web app (React PWA)      Pastor portal (React web)
          | submits lineup                 | submits sermon
          v                                v
   Backend (cloud): API server (Node + Express) · MongoDB + file storage · Socket.IO + PPT converter
          | syncs before Sunday, live updates
          v
   Projector console (Electron on Windows, SQLite cache, offline Bible)
          | output window
          v
   Projector screen (borderless window on the 2nd display)
```

The phones only ever talk to the cloud. The console pulls from it before Sunday and needs no connection during the service.

- **Monorepo** (pnpm workspaces or Turborepo): `apps/musician`, `apps/pastor`, `apps/console`, `server`, and `packages/shared` for the ChordPro parser, transposer, slide renderer and types.
- **Web apps:** React + Vite + Tailwind, made installable with vite-plugin-pwa.
- **Backend:** Node + Express, MongoDB Atlas, JWT auth with church roles, Socket.IO for live updates. Files go in S3-compatible storage such as Cloudflare R2.
- **PPT conversion:** a worker runs LibreOffice headless (PPTX to PDF), then pdftoppm (PDF to PNG per slide).
- **Console:** Electron + React, better-sqlite3 for the local cache, electron-builder for the Windows installer and auto-updates.
- **Bible data:** public-domain translations shipped as one SQLite file inside the console.
- **Alternative:** Supabase (Postgres, auth, realtime, storage) replaces the Node server, MongoDB and Socket.IO if you'd rather write less backend code.

## Build order and timeline

The first live Sunday lands in about 10 weeks, building the apps in the order the data flows (estimate for one developer part-time, about 15 hours a week).

| Phase | Weeks | Work | Gate after |
| --- | --- | --- | --- |
| 1. Foundation | 1–2 | Monorepo, auth and church roles, song model, ChordPro parser and transposer | |
| 2. Musician web app | 3–4 | Song library and editor, lineup builder, chords, numbers and lyrics views, submit | The worship team builds a real lineup on their phones |
| 3. Projector console | 5–7 | Sync to SQLite, service order, live control, output window, offline Bible search | A full service runs offline on the church laptop |
| 4. Pastor portal | 8–9 | Verse entry with Bisaya, English and Tagalog slides; PPT upload converted to images | |
| 5. Pilot at church | 10 | Dry run with the real teams, fixes, then the first live Sunday | 4 Sundays in a row without EasyWorship |

The console comes before the pastor portal. Its offline Bible search already covers sermon verses, so a Sunday can run before the portal is ready. The estimate is a rough guide: double it if you work only weekends, and halve phase 4 if PPT upload moves to phase 2.

## Risks, open questions and success criteria

The MVP succeeds when the church runs 4 Sundays in a row without EasyWorship or the Bisaya app.

### Success criteria

- 4 consecutive Sundays run entirely from the console.
- The worship leader submits every lineup in the app, not through chat.
- Saturday setup by the operator takes under 15 minutes.
- No interruptions caused by the internet connection.

### Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Church internet drops | Console can't sync | Sync by Saturday night; the service runs fully offline |
| PPT conversion loses fonts or layout | Pastor's slides look wrong | Preview before submitting; accept PDF uploads; keep the original file |
| Bisaya translation licensing | The church's preferred version can't be included | Start with Ang Biblia 1917; ask the Philippine Bible Society about RCPV |
| Old church laptop | Electron runs slowly | Test on the actual laptop in week 5; Tauri as the fallback |
| Worship team sticks to chat | Lineups never reach the app | Onboard the leader first; make submitting faster than typing in chat |
| Lyrics licensing | Projecting songs needs a licence | The church's CCLI licence covers it; the app only stores lyrics the church enters |

### Open questions

- [ ] Which Bisaya translation does the church read from?
- [ ] What are the specs of the projector laptop (Windows version, RAM)?
- [ ] Does the church hold a CCLI licence?
- [ ] Who are the pilot users: worship leader, operator and pastor?
- [ ] Product name: Setflow (decided). Check the domain and Facebook page name before launch.
