'use strict';
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, safeStorage, shell, session, globalShortcut } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os'), { spawn } = require('child_process');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const DEFAULTS = {
  size: 'normal', walkSpeed: 90, flySpeed: 220, autonomous: true, idleAnim: true, avoidCursor: false,
  pixelScale: 'pixelated', animQuality: 'high', fxIntensity: 70, uiScale: 100, theme: 'dark', perfMode: false,
  sfxVolume: 60, voiceVolume: 80, voiceEnabled: true, muteAll: false, voiceLang: 'en-US',
  endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', localOnly: false,
  startup: false, alwaysOnTop: true, display: 0
};
const RULES = {
  size: v => ['tiny', 'normal', 'large'].includes(v), theme: v => ['dark', 'light'].includes(v),
  pixelScale: v => ['pixelated', 'crisp-edges'].includes(v), animQuality: v => ['high', 'low'].includes(v),
  voiceLang: v => ['en-US', 'ar-SA', 'ar-EG'].includes(v),
  endpoint: v => v.length < 300, model: v => v.length < 100
};
let S = { ...DEFAULTS }, win = null, tray = null;
const cfgFile = () => path.join(app.getPath('userData'), 'settings.json');
const keyFile = () => path.join(app.getPath('userData'), 'api.key');

function valid(k, v) {
  if (!(k in DEFAULTS) || typeof v !== typeof DEFAULTS[k]) return false;
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 && v <= 1000;
  return RULES[k] ? RULES[k](v) : true;
}
function load() {
  try { const j = JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); for (const k in j) if (valid(k, j[k])) S[k] = j[k]; } catch {}
}
function save() { try { fs.writeFileSync(cfgFile(), JSON.stringify(S, null, 2)); } catch (e) { console.error(e); } }
function getKey() {
  try { if (!safeStorage.isEncryptionAvailable()) return ''; return safeStorage.decryptString(fs.readFileSync(keyFile())); } catch { return ''; }
}
function place() {
  if (!win) return;
  const ds = screen.getAllDisplays();
  const d = ds[Math.min(S.display, ds.length - 1)] || screen.getPrimaryDisplay();
  win.setBounds(d.workArea);
}
function applyWin() {
  if (!win) return;
  win.setAlwaysOnTop(S.alwaysOnTop, 'screen-saver');
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: S.startup });
  place();
}
function createWindow() {
  win = new BrowserWindow({
    transparent: true, frame: false, alwaysOnTop: S.alwaysOnTop, skipTaskbar: true, hasShadow: false,
    resizable: false, movable: false, fullscreenable: false, show: false, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  applyWin();
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile('index.html');
  win.webContents.once('did-finish-load', () => win.showInactive());
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}
function toggleVisible() { if (!win) return; if (win.isVisible()) win.hide(); else win.showInactive(); }
function togglePanel() { if (!win) return; if (!win.isVisible()) win.showInactive(); win.focus(); win.webContents.send('toggle-ui'); }

const ok = e => win && e.sender === win.webContents;
ipcMain.handle('settings:get', e => ok(e) ? S : null);
ipcMain.handle('settings:set', (e, patch) => {
  if (!ok(e) || !patch || typeof patch !== 'object') return S;
  for (const k of Object.keys(patch)) if (valid(k, patch[k])) S[k] = patch[k];
  save(); applyWin(); return S;
});
ipcMain.handle('settings:reset', e => { if (!ok(e)) return null; S = { ...DEFAULTS }; save(); applyWin(); return S; });
ipcMain.handle('key:has', e => ok(e) && !!getKey());
ipcMain.handle('key:set', (e, k) => {
  if (!ok(e) || typeof k !== 'string' || k.length > 300) return { ok: false, error: 'invalid' };
  try {
    if (!k.trim()) { if (fs.existsSync(keyFile())) fs.unlinkSync(keyFile()); return { ok: true }; }
    if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'Secure storage unavailable' };
    fs.writeFileSync(keyFile(), safeStorage.encryptString(k.trim())); return { ok: true };
  } catch (err) { return { ok: false, error: 'Could not save key' }; }
});
const SYS = 'You are Pixel, a calm, witty, professional futuristic AI robot assistant living on the user\'s desktop. Answer concisely (max 3 sentences) in the user\'s language (English or Arabic). You cannot run commands or control the computer; never present shell commands as something you will execute.';
ipcMain.handle('ai:chat', async (e, msgs) => {
  if (!ok(e)) return { ok: false, error: 'denied' };
  if (!Array.isArray(msgs) || msgs.length > 20) return { ok: false, error: 'bad input' };
  const clean = [];
  for (const m of msgs) {
    if (!m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || m.content.length > 4000) return { ok: false, error: 'bad input' };
    clean.push({ role: m.role, content: m.content });
  }
  const base = S.endpoint.trim().replace(/\/+$/, '');
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(base);
  if (!/^https:\/\//i.test(base) && !local) return { ok: false, error: 'Endpoint must be https (or http://localhost)' };
  const key = getKey();
  if (!key && !local) return { ok: false, error: 'No API key set' };
  const url = /\/chat\/completions$/.test(base) ? base : base + '/chat/completions';
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 30000);
  try {
    const r = await fetch(url, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
      body: JSON.stringify({ model: S.model, max_tokens: 400, messages: [{ role: 'system', content: SYS }, ...clean] })
    });
    if (!r.ok) return { ok: false, error: 'HTTP ' + r.status };
    const j = await r.json(); const t = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    return t ? { ok: true, text: String(t).slice(0, 2000) } : { ok: false, error: 'Empty response' };
  } catch (err) { return { ok: false, error: err.name === 'AbortError' ? 'Timeout' : 'Network error' }; }
  finally { clearTimeout(to); }
});
const run = exe => { const c = spawn(exe, [], { detached: true, stdio: 'ignore' }); c.on('error', () => {}); c.unref(); return { ok: true }; };
const GB = n => (n / 1073741824).toFixed(1);
const ACTIONS = {
  calc: () => run('calc.exe'),
  notepad: () => run('notepad.exe'),
  browser: () => { shell.openExternal('https://www.google.com'); return { ok: true }; },
  sysinfo: () => ({ ok: true, info: `${os.type()} ${os.release()} | ${(os.cpus()[0] || {}).model || 'CPU'} x${os.cpus().length} | RAM free ${GB(os.freemem())}/${GB(os.totalmem())} GB` })
};
ipcMain.handle('action:run', (e, id) => (ok(e) && typeof id === 'string' && Object.prototype.hasOwnProperty.call(ACTIONS, id)) ? ACTIONS[id]() : { ok: false });
ipcMain.handle('display:next', e => {
  if (!ok(e)) return 0;
  S.display = (S.display + 1) % screen.getAllDisplays().length; save(); place(); return S.display;
});
ipcMain.on('win:ignore', (e, b) => { if (ok(e)) win.setIgnoreMouseEvents(!!b, { forward: true }); });
ipcMain.on('win:hide', e => { if (ok(e)) win.hide(); });
ipcMain.on('app:quit', e => { if (ok(e)) app.quit(); });

app.whenReady().then(() => {
  load();
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'media'));
  createWindow();
  try {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 16, height: 16 }));
    tray.setToolTip('Pixel AI Companion');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Show / Hide character', click: toggleVisible },
      { label: 'Open control panel (Ctrl+Alt+P)', click: togglePanel },
      { label: 'Next monitor', click: () => { S.display = (S.display + 1) % screen.getAllDisplays().length; save(); place(); } },
      { type: 'separator' }, { label: 'Exit', click: () => app.quit() }
    ]));
    tray.on('click', toggleVisible);
  } catch (e) { console.error('Tray failed', e); }
  globalShortcut.register('Control+Alt+P', togglePanel);
  for (const ev of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(ev, place);
});
app.on('second-instance', togglePanel);
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => globalShortcut.unregisterAll());
