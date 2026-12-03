// The only bridge between the renderer and Node: a small, fixed API.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('shalom', {
  store: { get: () => ipcRenderer.invoke('store:get'), patch: (patch) => ipcRenderer.invoke('store:patch', patch) },
  api: (path, init) => ipcRenderer.invoke('api', path, init),
  login: (input) => ipcRenderer.invoke('login', input),
  logout: () => ipcRenderer.invoke('logout'),
  register: (input) => ipcRenderer.invoke('register', input),
  invite: {
    onOpen: (fn) => ipcRenderer.on('invite', (_e, code) => fn(code)),
    set: (code) => ipcRenderer.invoke('invite:set', code),
    accept: () => ipcRenderer.invoke('invite:accept'),
    dismiss: () => ipcRenderer.invoke('invite:dismiss'),
  },
  sync: (churchId, serviceId) => ipcRenderer.invoke('sync', churchId, serviceId),
  syncSongs: (churchId) => ipcRenderer.invoke('syncSongs', churchId),
  loadBibles: () => ipcRenderer.invoke('bible:load'),
  media: {
    import: () => ipcRenderer.invoke('media:import'),
    remove: (id) => ipcRenderer.invoke('media:remove', id),
  },
  output: { open: () => ipcRenderer.invoke('output:open'), close: () => ipcRenderer.invoke('output:close') },
  onOutputClosed: (fn) => ipcRenderer.on('output:closed', () => fn()),
  update: {
    onReady: (fn) => ipcRenderer.on('update:ready', (_e, version) => fn(version)),
    install: () => ipcRenderer.invoke('update:install'),
  },
  live: {
    set: (state) => ipcRenderer.send('live:set', state),
    get: () => ipcRenderer.invoke('live:get'),
    onUpdate: (fn) => ipcRenderer.on('live:update', (_e, state) => fn(state)),
  },
});
