# Deploying Setflow

| Part | Where | How it updates |
| --- | --- | --- |
| API (`server`) | Render (Docker, `render.yaml`) | Every push to `main` |
| Database | MongoDB Atlas | — |
| Musician app | Cloudflare Pages | Every push to `main`; open phones pick it up on the next reload (PWA auto-update) |
| Pastor portal | Cloudflare Pages | Every push to `main` |
| Console | GitHub Actions → API `/updates` | Push a `console-v*` tag; installed consoles download it and install when closed |

## One-time setup

Do these in order: the web apps need the API URL, and the API needs the web app URLs.

### 1. MongoDB Atlas

1. Create a free M0 cluster at cloud.mongodb.com.
2. Database Access: add a user with a strong password.
3. Network Access: allow `0.0.0.0/0` (Render has no fixed outbound IP on the starter plan).
4. Connect → Drivers: copy the connection string and add the database name, e.g. `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/setflow`.

### 2. API on Render

1. Render dashboard → New → Blueprint → pick the `setflow` GitHub repo. Render reads `render.yaml`.
2. Fill in the variables it asks for:
   - `MONGODB_URI`: the Atlas string from step 1.
   - `UPDATE_UPLOAD_TOKEN`: a long random string, e.g. `openssl rand -hex 32`. Keep it; GitHub needs the same value.
   - `CORS_ORIGINS`, `APP_URL`, `PASTOR_APP_URL`: put `*` and placeholders for now, fix them after step 3.
3. Deploy. Check `https://<your-api>.onrender.com/api/health` returns `{"ok":true,...}`.

The starter plan (about $7/month plus $0.25/GB for the disk) is needed for the persistent disk at `/data`, which keeps sermon uploads and console updates across deploys.

### 3. Web apps on Cloudflare Pages

Create two Pages projects (Workers & Pages → Create → Pages → Connect to Git → `setflow`), one per app:

| Setting | Musician | Pastor |
| --- | --- | --- |
| Build command | `pnpm --filter @setflow/musician build` | `pnpm --filter @setflow/pastor build` |
| Build output directory | `apps/musician/dist` | `apps/pastor/dist` |
| Root directory | *(empty)* | *(empty)* |

Environment variables (both projects):

```
NODE_VERSION=22
PNPM_VERSION=10.28.0
ELECTRON_SKIP_BINARY_DOWNLOAD=1
MONGOMS_DISABLE_POSTINSTALL=1
VITE_API_URL=https://<your-api>.onrender.com
VITE_MUSICIAN_URL=https://<musician>.pages.dev
VITE_PASTOR_URL=https://<pastor>.pages.dev
```

Pages serves `index.html` for unknown paths, so links like `/join/abc` work without extra config.

Then go back to Render and set:

```
CORS_ORIGINS=https://<musician>.pages.dev,https://<pastor>.pages.dev
APP_URL=https://<musician>.pages.dev
PASTOR_APP_URL=https://<pastor>.pages.dev
```

Custom domains (e.g. `app.yourchurch.org`) can be added in each Pages project and in Render; update the variables above to match.

### 4. Console releases

GitHub repo → Settings → Secrets and variables → Actions → add:

- `SETFLOW_API_URL`: `https://<your-api>.onrender.com`
- `UPDATE_UPLOAD_TOKEN`: the same value as on Render

## Releasing

**API and web apps:** push to `main`. Render and Pages rebuild on their own.

**Console:**

```
git tag console-v0.2.0
git push origin console-v0.2.0
```

The workflow builds `Setflow-Console-Setup-0.2.0.exe`, uploads it to the API, and attaches it to a GitHub release.

- **First install** on a church laptop: download `https://<your-api>.onrender.com/updates/Setflow-Console-Setup-<version>.exe` (or from the GitHub release) and run it. Log in with the same API URL.
- **After that:** the console checks for updates at startup, after login and every 6 hours. It downloads in the background and installs when the app is closed, so a running service is never interrupted. No new setup.exe needed.

The installer is not code-signed, so Windows SmartScreen shows "Windows protected your PC" on the first install: click More info → Run anyway. Updates don't show this.
