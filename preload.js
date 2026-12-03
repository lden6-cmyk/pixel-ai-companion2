'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const inv = (c, a) => ipcRenderer.invoke(c, a);
contextBridge.exposeInMainWorld('pai', {
  getSettings: () => inv('settings:get'),
  setSettings: p => inv('settings:set', p),
  resetSettings: () => inv('settings:reset'),
  setKey: k => inv('key:set', k),
  hasKey: () => inv('key:has'),
  ai: m => inv('ai:chat', m),
  action: id => inv('action:run', id),
  nextDisplay: () => inv('display:next'),
  setIgnore: b => ipcRenderer.send('win:ignore', !!b),
  hide: () => ipcRenderer.send('win:hide'),
  quit: () => ipcRenderer.send('app:quit'),
  onToggleUI: cb => ipcRenderer.on('toggle-ui', () => cb())
});
