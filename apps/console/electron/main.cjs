// Shalom console: Electron main process.
// Keeps everything the service needs on disk (userData/store.json + userData/cache/), so it runs with no internet.
const { app, BrowserWindow, dialog, ipcMain, net, protocol, screen } = require('electron');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const { pathToFileURL } = require('node:url');

const DIST = path.join(__dirname, '..', 'dist');
const STORE_FILE = () => path.join(app.getPath('userData'), 'store.json');
const CACHE_DIR = () => path.join(app.getPath('userData'), 'cache');
// Packaged: resources/bible. Development: the repo's data/bible.
const BIBLE_DIR = app.isPackaged ? path.join(process.resourcesPath, 'bible') : path.join(__dirname, '..', '..', '..', 'data', 'bible');

const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const MIME_TYPES = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

// For tests: a separate profile, and the scripted smoke run in smoke.cjs.
if (process.env.SHALOM_USER_DATA) app.setPath('userData', process.env.SHALOM_USER_DATA);

protocol.registerSchemesAsPrivileged([{ scheme: 'sfcache', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// Release builds get the production server baked into package.json by CI (shalomApiUrl); development uses the local API.
const DEFAULT_API_URL = (app.isPackaged && require('../package.json').shalomApiUrl) || 'http://localhost:4000';

function readStore() {
  let store;
  try {
    store = JSON.parse(fs.readFileSync(STORE_FILE(), 'utf8'));
  } catch {
    store = { services: {}, theme: {}, mediaLibrary: [] };
  }
  // An installed console never talks to localhost: fall back to the built-in server.
  if (!store.apiUrl || (app.isPackaged && /localhost|127\.0\.0\.1/.test(store.apiUrl))) store.apiUrl = DEFAULT_API_URL;
  return store;
}
function writeStore(store) {
  const tmp = `${STORE_FILE()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store));
  fs.renameSync(tmp, STORE_FILE());
}

/** Call the Shalom API from the main process (no CORS, and the token never leaves this machine's store). */
async function api(pathname, init = {}) {
  const store = readStore();
  let res;
  try {
    res = await net.fetch(`${store.apiUrl.replace(/\/$/, '')}/api${pathname}`, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(store.token ? { Authorization: `Bearer ${store.token}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    return { ok: false, status: 0, error: "Can't reach Shalom. You can still run services you've synced." };
  }
  if (res.status === 204) return { ok: true, status: 204, data: null };
  const data = await res.json().catch(() => ({}));
  return res.ok ? { ok: true, status: res.status, data } : { ok: false, status: res.status, error: data.error ?? 'Something went wrong' };
}

/** Download an image into the cache and return its sfcache:// URL. Keeps the old copy if the download fails. */
async function cacheImage(url) {
  if (!url || url.startsWith('sfcache:')) return url;
  const store = readStore();
  const absolute = url.startsWith('/') ? `${store.apiUrl.replace(/\/$/, '')}${url}` : url;
  const name = createHash('sha1').update(absolute).digest('hex');
  const file = path.join(CACHE_DIR(), name);
  if (!fs.existsSync(file)) {
    const res = await net.fetch(absolute);
    if (!res.ok) throw new Error(`Couldn't download ${absolute}`);
    fs.mkdirSync(CACHE_DIR(), { recursive: true });
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return `sfcache://img/${name}`;
}

/** Merge a church song library into store.libraries and update any cached offline services for that church. */
function applyLibraryToStore(store, churchId, songs, syncedAt = new Date().toISOString()) {
  const byId = new Map(songs.map((s) => [s.id, s]));
  const nextServices = { ...(store.services ?? {}) };
  for (const [id, bundle] of Object.entries(nextServices)) {
    if (bundle?.church?.id !== churchId || !Array.isArray(bundle.songs)) continue;
    nextServices[id] = {
      ...bundle,
      songs: bundle.songs.map((s) => byId.get(s.id) ?? s),
    };
  }
  store.services = nextServices;
  store.libraries = { ...(store.libraries ?? {}), [churchId]: songs };
  store.librariesSyncedAt = { ...(store.librariesSyncedAt ?? {}), [churchId]: syncedAt };
  return syncedAt;
}

/** Fetch the church's full song library for offline console search and live slide sync. */
async function syncSongs(churchId) {
  if (!churchId) return { ok: false, status: 400, error: 'Select a church first.' };
  const res = await api(`/churches/${churchId}/songs?full=1`);
  if (!res.ok) return res;
  const songs = res.data?.songs ?? [];
  const store = readStore();
  const syncedAt = applyLibraryToStore(store, churchId, songs);
  writeStore(store);
  return { ok: true, status: 200, data: { songs, syncedAt } };
}

/** Download a service and everything it shows, rewrite image URLs to the local cache, and save it. */
async function syncService(churchId, serviceId) {
  const [detail, church, library] = await Promise.all([
    api(`/churches/${churchId}/services/${serviceId}`),
    api(`/churches/${churchId}`),
    api(`/churches/${churchId}/songs?full=1`),
  ]);
  if (!detail.ok) return detail;
  if (!church.ok) return church;
  const bundle = { ...detail.data, church: church.data.church, syncedAt: new Date().toISOString() };
  try {
    const c = bundle.church;
    c.logoSquareUrl = await cacheImage(c.logoSquareUrl);
    c.logoWideUrl = await cacheImage(c.logoWideUrl);
    if (c.slideTheme?.backgroundType === 'image') c.slideTheme.background = await cacheImage(c.slideTheme.background);
    if (bundle.sermon?.slideImages?.length) {
      bundle.sermon.slideImages = await Promise.all(bundle.sermon.slideImages.map(cacheImage));
    }
    if (bundle.sermon?.deckSlides?.length) {
      bundle.sermon.deckSlides = await Promise.all(
        bundle.sermon.deckSlides.map(async (s) => (s.imageUrl ? { ...s, imageUrl: await cacheImage(s.imageUrl) } : s)),
      );
    }
  } catch (error) {
    return { ok: false, status: 0, error: `${error.message}. Try syncing again.` };
  }
  const store = readStore();
  store.services = { ...store.services, [serviceId]: bundle };
  if (library.ok) applyLibraryToStore(store, churchId, library.data.songs ?? []);
  writeStore(store);
  await api(`/churches/${churchId}/services/${serviceId}/synced`, { method: 'POST' });
  return { ok: true, status: 200, data: bundle };
}

/** Serve cached media with byte-range support so looping video backgrounds play smoothly offline. */
function serveCachedFile(filePath, request) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext];
  if (!mime || !fs.existsSync(filePath)) {
    return net.fetch(pathToFileURL(filePath).toString());
  }
  const stat = fs.statSync(filePath);
  const range = request.headers.get('range');
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start <= end && start < stat.size) {
        const stream = Readable.toWeb(fs.createReadStream(filePath, { start, end }));
        return new Response(stream, {
          status: 206,
          headers: {
            'Content-Type': mime,
            'Content-Length': String(end - start + 1),
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
          },
        });
      }
    }
  }
  const stream = Readable.toWeb(fs.createReadStream(filePath));
  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': mime,
      'Content-Length': String(stat.size),
      'Accept-Ranges': 'bytes',
    },
  });
}

/**
 * Auto-update from the Shalom server this console logs into (<apiUrl>/updates, uploaded by CI).
 * Downloads quietly and installs when the app is closed, so a running service is never interrupted.
 * Offline or no update: it fails silently and tries again later.
 */
let updateReady = null; // version downloaded and waiting to install
function checkForUpdates() {
  if (!app.isPackaged) return;
  const { apiUrl } = readStore();
  if (!apiUrl || /localhost|127\.0\.0\.1/.test(apiUrl)) return;
  const { autoUpdater } = require('electron-updater');
  autoUpdater.autoInstallOnAppQuit = true;
  if (!autoUpdater.listenerCount('update-downloaded')) {
    autoUpdater.on('update-downloaded', (info) => {
      updateReady = info.version;
      operatorWindow?.webContents.send('update:ready', updateReady);
    });
  }
  autoUpdater.setFeedURL({ provider: 'generic', url: `${apiUrl.replace(/\/$/, '')}/updates` });
  autoUpdater.checkForUpdates().catch(() => {});
}

// Windows

let operatorWindow = null;
let outputWindow = null;
let liveState = { mode: 'clear' };

function load(win, view) {
  win.loadFile(path.join(DIST, 'index.html'), { hash: view });
}

const APP_ICON = ['icon.ico', 'icon.png']
  .map((f) => path.join(__dirname, '..', 'build', f))
  .find((p) => fs.existsSync(p));

function openOutput() {
  if (outputWindow) return outputWindow.focus();
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const external = displays.find((d) => d.id !== primary.id);
  outputWindow = new BrowserWindow({
    ...(external ? external.bounds : { width: 960, height: 540 }),
    frame: false,
    fullscreen: Boolean(external),
    backgroundColor: '#000000',
    title: 'Shalom output',
    ...(APP_ICON ? { icon: APP_ICON } : {}),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') },
  });
  outputWindow.setMenu(null);
  load(outputWindow, 'output');
  outputWindow.on('closed', () => {
    outputWindow = null;
    operatorWindow?.webContents.send('output:closed');
  });
}

// Invite links: an operator invite on the web opens shalom://join/<code>, which starts (or focuses) this app.
let pendingInvite = null;
const inviteFrom = (argv) => argv.map((a) => /^shalom:\/\/join\/([A-Za-z0-9_-]+)/i.exec(a)?.[1]).find(Boolean) ?? null;
if (!app.requestSingleInstanceLock()) app.exit(0);
if (app.isPackaged) app.setAsDefaultProtocolClient('shalom');
pendingInvite = inviteFrom(process.argv);
app.on('second-instance', (_e, argv) => {
  const code = inviteFrom(argv);
  if (code) {
    pendingInvite = code;
    operatorWindow?.webContents.send('invite', code);
  }
  if (operatorWindow?.isMinimized()) operatorWindow.restore();
  operatorWindow?.focus();
});

/** Save a successful login or sign-up, cache church logos, then sync songs and look for updates. */
async function finishSignIn(data) {
  let memberships = data.memberships ?? [];
  writeStore({ ...readStore(), token: data.token, user: data.user, memberships });
  // Signed in from an invite link with an existing account: join that church now.
  if (pendingInvite) {
    const joined = await api(`/invites/${pendingInvite}/accept`, { method: 'POST' });
    if (!joined.ok) return joined;
    memberships = joined.data.memberships;
    pendingInvite = null;
  }
  memberships = await Promise.all(
    memberships.map(async (m) => {
      try {
        const logoSquareUrl = m.church?.logoSquareUrl ? await cacheImage(m.church.logoSquareUrl) : m.church?.logoSquareUrl;
        return { ...m, church: { ...m.church, logoSquareUrl } };
      } catch {
        return m;
      }
    }),
  );
  const updatedStore = { ...readStore(), memberships };
  writeStore(updatedStore);
  const activeChurchId = updatedStore.churchId || memberships[0]?.church?.id;
  if (activeChurchId) await syncSongs(activeChurchId).catch(() => {});
  checkForUpdates();
  return { ok: true };
}

app.whenReady().then(() => {
  protocol.handle('sfcache', (request) => {
    const name = path.basename(new URL(request.url).pathname);
    return serveCachedFile(path.join(CACHE_DIR(), name), request);
  });

  ipcMain.handle('store:get', () => {
    const { token, ...rest } = readStore();
    return { ...rest, loggedIn: Boolean(token), version: app.getVersion(), updateReady, pendingInvite, releaseNotes: require('../package.json').shalomReleaseNotes ?? [] };
  });
  ipcMain.handle('store:patch', (_e, patch) => {
    const store = { ...readStore(), ...patch };
    writeStore(store);
    return true;
  });
  ipcMain.handle('api', (_e, pathname, init) => api(pathname, init));
  ipcMain.handle('update:install', () => require('electron-updater').autoUpdater.quitAndInstall(false, true));
  ipcMain.handle('login', async (_e, { apiUrl, email, password }) => {
    writeStore({ ...readStore(), apiUrl });
    const res = await api('/auth/login', { body: { email, password } });
    return res.ok ? finishSignIn(res.data) : res;
  });
  // New account from an invite link: the server adds the invite's church and roles.
  ipcMain.handle('register', async (_e, { name, email, password }) => {
    const res = await api('/auth/register', { body: { name, email, password, inviteCode: pendingInvite } });
    if (!res.ok) return res;
    pendingInvite = null;
    return finishSignIn(res.data);
  });
  // Already signed in: add the invite's church to this account.
  ipcMain.handle('invite:accept', () => {
    const { token, user } = readStore();
    return finishSignIn({ token, user });
  });
  // Typed on the login screen: a bare code, or a pasted invite link.
  ipcMain.handle('invite:set', (_e, text) => {
    pendingInvite = /([A-Za-z0-9_-]+)\/?\s*$/.exec(String(text).trim())?.[1] ?? null;
  });
  ipcMain.handle('invite:dismiss', () => {
    pendingInvite = null;
  });
  ipcMain.handle('logout', () => {
    const { token: _token, ...rest } = readStore();
    writeStore({ ...rest, user: null, memberships: [] });
  });
  ipcMain.handle('sync', (_e, churchId, serviceId) => syncService(churchId, serviceId));
  ipcMain.handle('syncSongs', (_e, churchId) => syncSongs(churchId));
  ipcMain.handle('bible:load', () => {
    if (!fs.existsSync(BIBLE_DIR)) return [];
    return fs
      .readdirSync(BIBLE_DIR)
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(fs.readFileSync(path.join(BIBLE_DIR, f), 'utf8')));
  });

  ipcMain.handle('media:import', async () => {
    const result = await dialog.showOpenDialog(operatorWindow, {
      title: 'Import background images or videos',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Images & Videos', extensions: ['mp4', 'webm', 'mov', 'm4v', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'] },
        { name: 'Videos', extensions: ['mp4', 'webm', 'mov', 'm4v'] },
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) return { canceled: true, items: [] };
    fs.mkdirSync(CACHE_DIR(), { recursive: true });
    const store = readStore();
    const existing = Array.isArray(store.mediaLibrary) ? store.mediaLibrary : [];
    const added = [];
    for (const src of result.filePaths) {
      const ext = path.extname(src).toLowerCase();
      const kind = VIDEO_EXTS.has(ext) ? 'video' : IMAGE_EXTS.has(ext) ? 'image' : null;
      if (!kind) continue;
      const hash = createHash('sha1').update(fs.readFileSync(src)).digest('hex').slice(0, 16);
      const filename = `media-${hash}${ext}`;
      const dest = path.join(CACHE_DIR(), filename);
      if (!fs.existsSync(dest)) fs.copyFileSync(src, dest);
      const url = `sfcache://media/${filename}`;
      if (!existing.some((m) => m.url === url) && !added.some((m) => m.url === url)) {
        added.push({
          id: hash,
          name: path.basename(src, ext),
          kind,
          url,
          addedAt: new Date().toISOString(),
        });
      }
    }
    const mediaLibrary = [...added, ...existing];
    writeStore({ ...store, mediaLibrary });
    return { canceled: false, added, mediaLibrary };
  });

  ipcMain.handle('media:remove', (_e, id) => {
    const store = readStore();
    const existing = Array.isArray(store.mediaLibrary) ? store.mediaLibrary : [];
    const target = existing.find((m) => m.id === id);
    const mediaLibrary = existing.filter((m) => m.id !== id);
    writeStore({ ...store, mediaLibrary });
    if (target?.url?.startsWith('sfcache://media/')) {
      const file = path.join(CACHE_DIR(), path.basename(target.url));
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
    return mediaLibrary;
  });

  ipcMain.handle('output:open', () => openOutput());
  ipcMain.handle('output:close', () => outputWindow?.close());
  ipcMain.on('live:set', (_e, state) => {
    liveState = state;
    outputWindow?.webContents.send('live:update', state);
  });
  ipcMain.handle('live:get', () => liveState);

  operatorWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 640,
    title: 'Shalom',
    ...(APP_ICON ? { icon: APP_ICON } : {}),
    backgroundColor: '#07090e',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') },
  });
  operatorWindow.setMenuBarVisibility(false);
  load(operatorWindow, 'operator');
  if (process.env.SHALOM_SMOKE) require('./smoke.cjs')(operatorWindow, () => outputWindow, process.env.SHALOM_SMOKE);
  operatorWindow.on('closed', () => {
    operatorWindow = null;
    outputWindow?.close();
  });

  checkForUpdates();
  setInterval(checkForUpdates, 6 * 60 * 60 * 1000);
});

app.on('window-all-closed', () => app.quit());
