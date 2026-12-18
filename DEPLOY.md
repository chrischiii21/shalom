# Deploying Shalom

| Part | Where | How it updates |
| --- | --- | --- |
| API (`server`) | Render (Docker, `render.yaml`) | Every push to `main` |
| Database | MongoDB Atlas | — |
| Musician app | Cloudflare Workers | Every push to `main`; open phones pick it up on the next reload (PWA auto-update) |
| Pastor portal | Cloudflare Workers | Every push to `main`. It only forwards old links to the musician app now, which pastors use too |
| Console | GitHub Actions → API `/updates` | Push a `console-v*` tag; installed consoles download it and install when closed |

## Setup checklist

- [x] 1. MongoDB Atlas
- [x] 2. API on Render (`https://setflow-api-0c66.onrender.com/api/health` returns `{"ok":true,...}`)
- [x] 3. Web apps on Cloudflare Workers
- [x] 4. Point Render at the web apps
- [x] 5. GitHub secrets for console releases
- [ ] 6. First console release and install
- [ ] 7. Delete any extra `shalom-api` service on Render (the live API is `setflow-api`)

The live API is the Render service `setflow-api` at `https://setflow-api-0c66.onrender.com` (the service name stays `setflow-api` in `render.yaml`; users never see it). Web app URLs below assume `shalom-musician` and `shalom-pastor`; if Cloudflare gave you a different URL, use yours everywhere instead.

## One-time setup

Do these in order: the web apps need the API URL, and the API needs the web app URLs.

### 1. MongoDB Atlas

1. cloud.mongodb.com → create a free **M0** cluster (AWS, Singapore).
2. **Database & Network Access** → add a database user, password via **Autogenerate Secure Password** (no symbols, so it needs no URL-encoding).
3. **IP Access List** → **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`). Render has no fixed outbound IP.
4. **Clusters** → **Connect** → **Drivers** → copy the string. Replace `<db_password>` (brackets included) with the password and add the database name after the last `/`:
   ```
   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/shalom
   ```

`bad auth : Authentication failed.` in the Render log means the user or password in this string is wrong: reset the password in Atlas and paste the string again.

### 2. API on Render

1. Make the upload token in Git Bash and keep it somewhere safe (GitHub needs the same value):
   ```
   openssl rand -hex 32
   ```
2. dashboard.render.com → sign in with GitHub → **New +** → **Blueprint** → pick the repo. Render reads `render.yaml` and creates `setflow-api`.
3. Fill in the variables it asks for:
   - `MONGODB_URI`: the string from step 1
   - `UPDATE_UPLOAD_TOKEN`: the token from 2.1
   - `CORS_ORIGINS`: `*` for now
   - `APP_URL`: `https://shalom-musician.<subdomain>.workers.dev`
   - `PASTOR_APP_URL`: `https://shalom-pastor.<subdomain>.workers.dev`
4. **Apply**, wait for **Live**, then open `https://setflow-api-0c66.onrender.com/api/health`. It should return `{"ok":true,"service":"shalom-api"}`.

The starter plan (about $7/month plus $0.25/GB for the disk) is needed for the persistent disk at `/data`, which keeps sermon uploads and console updates across deploys.

### 3. Web apps on Cloudflare Workers

Each app is a static Worker configured by its `wrangler.jsonc` (`apps/musician`, `apps/pastor`), which also serves `index.html` for unknown paths so links like `/join/abc` work. Do this twice, once per app.

1. dash.cloudflare.com → **Workers & Pages** → **Create** → **Import a repository** → connect GitHub, pick the repo.
2. Fill in:

   | Field | Musician | Pastor |
   | --- | --- | --- |
   | Project name | `shalom-musician` | `shalom-pastor` |
   | Build command | `pnpm --filter @shalom/musician build` | `pnpm --filter @shalom/pastor build` |
   | Deploy command | `npx wrangler deploy --config apps/musician/wrangler.jsonc` | `npx wrangler deploy --config apps/pastor/wrangler.jsonc` |
   | Root directory | `/` | `/` |

   The project name must match `name` in that app's `wrangler.jsonc`.
3. **Settings** → **Build** → **Variables and secrets** (build variables, not the runtime ones), same for both:
   ```
   NODE_VERSION=22
   PNPM_VERSION=10.28.0
   ELECTRON_SKIP_BINARY_DOWNLOAD=1
   MONGOMS_DISABLE_POSTINSTALL=1
   VITE_API_URL=https://setflow-api-0c66.onrender.com
   VITE_MUSICIAN_URL=https://shalom-musician.<subdomain>.workers.dev
   VITE_PASTOR_URL=https://shalom-pastor.<subdomain>.workers.dev
   ```
   `<subdomain>` is your account's workers.dev subdomain (shown on the Worker's overview page).
4. **Deployments** → **Retry build** (or push to `main`).

### 4. Point Render at the web apps

1. Render → **setflow-api** → **Environment** → **Edit**:
   ```
   CORS_ORIGINS=https://shalom-musician.<subdomain>.workers.dev,https://shalom-pastor.<subdomain>.workers.dev
   APP_URL=https://shalom-musician.<subdomain>.workers.dev
   PASTOR_APP_URL=https://shalom-pastor.<subdomain>.workers.dev
   ```
   No trailing `/`, no spaces.
2. **Save, rebuild, and deploy**.
3. Open `https://shalom-musician.<subdomain>.workers.dev`, sign up and create your church. A network error on login usually means a typo in `CORS_ORIGINS`.

Custom domains (e.g. `app.yourchurch.org`) can be added in each Worker and in Render; update the variables above and in step 3 to match.

### 5. GitHub secrets for console releases

GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, twice:

- `SHALOM_API_URL`: `https://setflow-api-0c66.onrender.com`
- `UPDATE_UPLOAD_TOKEN`: the same token as on Render

### 6. First console release and install

1. Tag and push:
   ```
   git tag console-v0.1.0
   git push origin console-v0.1.0
   ```
2. GitHub → **Actions** → wait for **Console release** to go green (about 10 minutes).
3. On the church laptop, download `https://setflow-api-0c66.onrender.com/updates/Shalom-Console-Setup-0.1.0.exe` (or from the GitHub release) and run it. SmartScreen warns because the installer isn't code-signed: **More info** → **Run anyway**.
4. On the console login screen, set the server to `https://setflow-api-0c66.onrender.com` and log in.

### 7. Clean up

**Keep `setflow-api`: it is the live API.** If the Render dashboard also lists a `shalom-api` service (created by a blueprint sync during the rebrand), open it → **Settings** → **Delete Web Service**. Its disk is deleted with it.

Also check **setflow-api** → **Settings** → **Disk**: a disk must be mounted at `/data` (paid instance type). Without it, every deploy wipes sermon uploads and console updates.

## Releasing

Push to `main`. Everything else is automatic:

- **API:** Render redeploys.
- **Web apps:** Cloudflare rebuilds.
- **Console:** if the push changes `apps/console/`, `packages/shared/` or `data/bible/`, the **Console release** workflow builds a new installer, uploads it to the API and attaches it to a GitHub release (about 3 minutes). The version is `<major>.<minor>.<run number>` from `apps/console/package.json`, e.g. `0.1.7`.

Installed consoles check for updates at startup, after login and every 6 hours, download in the background and install when the app is closed, so a running service is never interrupted. No new setup.exe needed.

Optional:

- **Bigger release:** bump major or minor in `apps/console/package.json` (e.g. `0.1.0` → `0.2.0`); the next push releases `0.2.<run number>`.
- **Release without a code change:** GitHub → **Actions** → **Console release** → **Run workflow**.
- **Exact version:** `git tag console-v1.0.0 && git push origin console-v1.0.0`.

Versions must go up; the updater ignores one that isn't newer than the installed version. Release by Saturday and have the operator open and close the console once while online, so the update is in before the service.
