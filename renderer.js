(() => {
'use strict';
const $ = id => document.getElementById(id), api = window.pai, rnd = (a, b) => a + Math.random() * (b - a);
const SC = { tiny: 4, normal: 8, large: 12 };
let S = {}, hasKey = false, lang = 'en', now = 0, scale = 8, W = innerWidth, H = innerHeight, CW = 96, CH = 144;
let mouse = { x: 300, y: 300 }, ignoring = true, hist = [], lastKey = '', bubbleTimer = 0, rec = null;
const st = { mode: 'idle', x: 200, y: 0, dir: 1, tx: 0, ty: 0, t0: 0, dur: 1200, follow: false, next: 0, sleeping: false, speaking: false,
  listening: false, thinking: false, glow: 0, phase: '', cool: { r: 0, u: 0 }, drag: null, lookUntil: 0, shootUntil: 0, after: null, yOff: 0, xOff: 0, step: 0, wasAir: false };
const T = (en, ar) => lang === 'ar' ? ar : en;
const ground = () => H - 16 * scale - 2, air = () => st.y < ground() - 4;
const ch = $('char'), sc = $('sprite'), sx = sc.getContext('2d'), fx = $('fx'), fc = fx.getContext('2d');
sx.imageSmoothingEnabled = false;

/* ---------- effects ---------- */
let parts = [], beam = null, fxDirty = false;
const PAL = ['#4fd8ff', '#ffffff', '#2f7bff'];
function burst(x, y, n, c, sp) {
  n = Math.round(n * (S.fxIntensity / 100) * (S.perfMode ? .4 : 1));
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), v = rnd(.3, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0, m: rnd(.3, .8), s: Math.random() < .5 ? 4 : 8, c: c || PAL[(Math.random() * 3) | 0] }); }
}
function gather(tx, ty, n) {
  if (S.perfMode && Math.random() < .6) return;
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), r = rnd(40, 90) * scale / 8, x = tx + Math.cos(a) * r, y = ty + Math.sin(a) * r, m = rnd(.3, .6); parts.push({ x, y, vx: (tx - x) / m, vy: (ty - y) / m, l: 0, m, s: 4, c: '#9be8ff' }); }
}
function trail(x1, y1, x2, y2) { const d = Math.hypot(x2 - x1, y2 - y1), n = Math.floor(d / 10); for (let i = 0; i <= n; i++) parts.push({ x: x1 + (x2 - x1) * i / n, y: y1 + (y2 - y1) * i / n, vx: 0, vy: 0, l: 0, m: .18, s: 6, c: '#4fd8ff' }); }
function flash(a) { const f = $('flash'); f.style.opacity = a * (S.fxIntensity / 100); setTimeout(() => f.style.opacity = 0, 200); }
function drawBeam() {
  const b = beam, k = Math.min(1, (now - b.t0) / 120), L = b.len * k; fc.globalAlpha = Math.min(1, (b.until - now) / 200);
  const layers = [[b.w, '#2f7bff'], [b.w * .62, '#4fd8ff'], [b.w * .26, '#ffffff']];
  for (let x = 0; x < L; x += 8) { const px = b.dir > 0 ? b.x + x : b.x - x - 8; for (const [h, c] of layers) { const hh = Math.round((h + (Math.random() < .25 ? 4 : 0)) / 4) * 4; fc.fillStyle = c; fc.fillRect(px, Math.round((b.y - hh / 2) / 4) * 4, 8, hh); } }
}
function fxFrame(dt) {
  const bOn = beam && now < beam.until;
  if (!parts.length && !bOn) { if (fxDirty) { fc.clearRect(0, 0, W, H); fxDirty = false; } return; }
  fxDirty = true; fc.clearRect(0, 0, W, H); if (bOn) drawBeam();
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.l += dt; if (p.l >= p.m) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; fc.globalAlpha = 1 - p.l / p.m; fc.fillStyle = p.c; fc.fillRect(Math.round(p.x / 4) * 4, Math.round(p.y / 4) * 4, p.s, p.s);
  }
  fc.globalAlpha = 1;
}

/* ---------- state machine ---------- */
function layout() {
  W = innerWidth; H = innerHeight; scale = SC[S.size] || 8; CW = 12 * scale; CH = 18 * scale;
  sc.style.width = CW + 'px'; sc.style.height = CH + 'px'; sc.style.imageRendering = S.pixelScale || 'pixelated';
  fx.width = W; fx.height = H; clampPos(); lastKey = '';
}
function clampPos() { st.x = Math.max(0, Math.min(W - CW, st.x)); st.y = Math.max(0, Math.min(ground(), st.y)); }
function setMode(m, o) { st.mode = m; st.t0 = now; st.phase = ''; st.glow = 0; st.yOff = 0; st.xOff = 0; st.dur = 1200; if (o) Object.assign(st, o); $('stState').textContent = m; }
function rest() { const a = st.after; st.after = null; if (a === 'sleep') return sleepNow(); setMode(air() ? 'hover' : 'idle'); }
function sleepNow() { setMode('sleep'); st.sleeping = true; st.follow = false; Sound.play('sleep'); Sound.hum(false); }
const awake = () => { if (st.sleeping) { say(T('Zzz... say "wake up" first.', 'زززز... قل "اصحى" أولاً.')); return false; } return true; };
const palm = () => ({ x: st.x + (st.dir > 0 ? CW : 0), y: st.y + 7 * scale });
const chest = () => ({ x: st.x + CW / 2, y: st.y + 8 * scale });

const A = {
  greet() { if (!awake()) return; setMode('greet', { dur: 1500 }); Sound.play('notify'); },
  walk(run) { if (!awake()) return; if (air()) return A.land(); st.follow = false; st.tx = rnd(0, W - CW); setMode(run === true ? 'run' : 'walk'); },
  run() { A.walk(true); },
  fly() { if (!awake()) return; st.follow = false; if (!air() && st.mode !== 'takeoff') { setMode('takeoff'); Sound.play('takeoff'); } else { st.tx = rnd(0, W - CW); st.ty = rnd(20, ground() - 60); setMode('fly'); Sound.play('fly'); } },
  hover() { if (!awake()) return; st.follow = false; if (air()) setMode('hover'); else A.fly(); },
  land() { if (!awake()) return; st.follow = false; if (air()) setMode('landing'); else say(T('Already on the ground.', 'أنا على الأرض بالفعل.')); },
  stop() { st.follow = false; if (['walk', 'run', 'fly'].includes(st.mode)) rest(); if (window.speechSynthesis) speechSynthesis.cancel(); },
  follow() { if (awake()) st.follow = true; },
  come() { if (!awake()) return; st.follow = false; st.tx = mouse.x - CW / 2; st.ty = mouse.y - CH / 2; setMode(air() ? 'fly' : 'run'); },
  sleep() { if (st.sleeping) return; st.follow = false; if (air()) setMode('landing', { after: 'sleep' }); else sleepNow(); },
  wake() { if (!st.sleeping) return say(T('I am already awake.', 'أنا مستيقظ بالفعل.')); st.sleeping = false; setMode('waking', { dur: 900 }); Sound.play('wake'); Sound.hum(true); },
  repulsor() {
    if (!awake()) return; if (['repulsor', 'unibeam'].includes(st.mode)) return;
    if (now < st.cool.r) return say(T('Repulsor is cooling down.', 'الريبلسور يبرد.'));
    st.cool.r = now + 4500; st.follow = false; setMode('repulsor');
  },
  unibeam() {
    if (!awake()) return; if (['repulsor', 'unibeam'].includes(st.mode)) return;
    if (now < st.cool.u) return say(T('Unibeam is recharging.', 'اليونيبيم يعيد الشحن.'));
    st.cool.u = now + 10000; st.follow = false; setMode('unibeam');
  },
  charge() { if (!awake()) return; st.follow = false; setMode('charge', { dur: 1800 }); Sound.play('ucharge'); }
};
function stepRep() {
  const t = now - st.t0, p = palm();
  if (t < 1100) { if (st.phase !== 'c') { st.phase = 'c'; Sound.play('rcharge'); } st.glow = t / 1100; if (Math.random() < .6) gather(p.x, p.y, 1); }
  else if (t < 1500) {
    if (st.phase !== 'f') { st.phase = 'f'; Sound.play('rfire'); const len = Math.min(900, st.dir > 0 ? W - p.x : p.x); beam = { x: p.x, y: p.y, dir: st.dir, len, w: Math.max(4, scale * 1.5 * (S.fxIntensity / 70 + .3)), t0: now, until: now + 380 }; burst(p.x + st.dir * len, p.y, 26, null, 260); }
    st.glow = 1;
  } else if (t < 1900) st.glow = 0; else rest();
}
function stepUni() {
  const t = now - st.t0, c = chest();
  if (t < 1800) { if (st.phase !== 'c') { st.phase = 'c'; Sound.play('ucharge'); } st.glow = t / 1800; gather(c.x, c.y, 2); }
  else if (t < 3300) {
    if (st.phase !== 'f') { st.phase = 'f'; Sound.play('ufire'); const len = st.dir > 0 ? W - c.x : c.x; beam = { x: c.x, y: c.y, dir: st.dir, len, w: Math.max(8, scale * 4 * (S.fxIntensity / 70 + .2)), t0: now, until: now + 1500 }; flash(.5); }
    st.glow = 1; st.xOff = (Math.random() < .5 ? -1 : 1) * 2;
    burst(c.x + st.dir * rnd(0, beam ? beam.len : 200), c.y + rnd(-30, 30), 2, null, 300);
  } else if (t < 3800) { st.glow = 0; st.xOff = 0; } else rest();
}
function moveToward(tx, ty, sp, dt, done) {
  const dx = tx - st.x, dy = (ty === null ? st.y : ty) - st.y, d = Math.hypot(dx, dy);
  if (d < 4) { done(); return; }
  const s = Math.min(d, sp * dt); st.x += dx / d * s; st.y += dy / d * s; if (Math.abs(dx) > 2) st.dir = dx > 0 ? 1 : -1;
}
function autonomy() {
  if (!S.autonomous || st.follow || now < st.next) return; st.next = now + rnd(3500, 9000);
  const r = Math.random();
  if (!air()) {
    if (r < .45) { st.tx = rnd(0, W - CW); setMode(r < .08 ? 'run' : 'walk'); }
    else if (r < .6 && S.idleAnim) setMode('greet', { dur: 1400 });
    else if (S.idleAnim) st.lookUntil = now + 1500;
  } else { st.tx = rnd(0, W - CW); st.ty = rnd(20, ground() - 40); setMode('fly'); }
}
function update(dt) {
  const m = st.mode, g = ground(); if (st.drag) return;
  if (st.follow && ['idle', 'walk', 'run', 'hover', 'fly'].includes(m)) {
    const tx = mouse.x - CW / 2, ty = mouse.y - CH / 2, dx = tx - st.x;
    if (air()) { if (Math.hypot(dx, ty - st.y) > 110) { if (m !== 'fly') setMode('fly'); st.tx = tx; st.ty = ty; } else if (m === 'fly') setMode('hover'); }
    else if (Math.abs(dx) > 110) { const w = Math.abs(dx) > 420 ? 'run' : 'walk'; if (m !== w) setMode(w); st.tx = tx; } else if (m === 'walk' || m === 'run') setMode('idle');
  }
  if (S.avoidCursor && m === 'idle' && !air() && Math.hypot(mouse.x - (st.x + CW / 2), mouse.y - (st.y + CH / 2)) < CW * .8) {
    st.tx = Math.max(0, Math.min(W - CW, st.x + (mouse.x < st.x + CW / 2 ? 1 : -1) * rnd(150, 300))); setMode('walk');
  }
  switch (st.mode) {
    case 'walk': case 'run': {
      if (now > st.step) { Sound.play('step'); st.step = now + (st.mode === 'run' ? 150 : 300); }
      moveToward(st.tx, null, st.mode === 'run' ? S.walkSpeed * 2 : S.walkSpeed, dt, rest); break; }
    case 'fly': if (now > st.step) { Sound.play('fly'); st.step = now + 700; } moveToward(st.tx, st.ty, S.flySpeed, dt, () => { if (!st.follow) setMode('hover'); else rest(); }); break;
    case 'takeoff': st.y -= S.flySpeed * dt; if (st.y <= g - 140 || now - st.t0 > 900) setMode('hover'); break;
    case 'landing': st.y += S.flySpeed * .7 * dt; if (st.y >= g) { st.y = g; Sound.play('land'); rest(); } break;
    case 'repulsor': stepRep(); break;
    case 'unibeam': stepUni(); break;
    case 'charge': st.glow = Math.min(1, (now - st.t0) / 1800); gather(chest().x, chest().y, 1); if (now - st.t0 > st.dur) rest(); break;
    case 'greet': case 'victory': case 'error': case 'surprise': case 'waking': if (now - st.t0 > st.dur) rest(); break;
    case 'idle': case 'hover': autonomy(); break;
  }
  clampPos();
}
function pose() {
  const t = now, m = st.mode, p = { bob: Math.floor(t / 700) % 2, leg: 0, arm: '', glow: 0, eyes: t % 3800 < 140 ? 'closed' : 'open', mouth: false, flame: false, fl: 0, look: 0, err: false, z: false, eyeY: 3 };
  if (now < st.lookUntil) p.look = Math.floor(t / 500) % 2 ? 1 : -1;
  switch (m) {
    case 'walk': case 'run': { const f = m === 'run' ? 90 : 180; p.leg = 1 + Math.floor(t / f) % 2; p.bob = Math.floor(t / f) % 2; break; }
    case 'fly': case 'takeoff': case 'landing': case 'hover': p.flame = true; p.fl = Math.floor(t / 90) % 2; p.bob = Math.floor(t / 300) % 2; break;
    case 'sleep': p.eyes = 'closed'; p.z = Math.floor(t / 800) % 2 === 0; p.bob = Math.floor(t / 1200) % 2; break;
    case 'waking': p.eyes = 'half'; break;
    case 'greet': p.arm = Math.floor(t / 180) % 2 ? 'up' : 'up2'; break;
    case 'victory': p.arm = 'up'; st.yOff = -Math.abs(Math.sin(t / 140)) * 10; break;
    case 'error': p.err = true; st.xOff = Math.floor(t / 60) % 2 ? 3 : -3; break;
    case 'surprise': p.eyes = 'wide'; st.yOff = -Math.max(0, 12 - (t - st.t0) / 20); break;
    case 'drag': p.eyes = 'wide'; p.arm = 'up'; p.flame = true; break;
    case 'repulsor': p.arm = 'fwd'; p.glow = st.glow; break;
    case 'unibeam': case 'charge': p.glow = st.glow; break;
  }
  if (now < st.shootUntil && (m === 'idle' || m === 'hover')) { p.arm = 'fwd'; p.glow = 1; }
  if (st.listening && m === 'idle') p.glow = .5 + .5 * Math.sin(t / 200);
  if (st.thinking) { p.eyeY = 2; p.look = Math.floor(t / 400) % 2 ? 1 : -1; }
  p.mouth = st.speaking && Math.floor(t / 120) % 2 === 0;
  return p;
}
function render() {
  const p = pose(), k = Object.values(p).join('|');
  if (k !== lastKey) { lastKey = k; Sprite.draw(sx, 1, p); }
  ch.style.transform = `translate(${Math.round(st.x + st.xOff)}px,${Math.round(st.y + st.yOff)}px)`;
  sc.style.transform = st.dir < 0 ? 'scaleX(-1)' : '';
  $('bubble').classList.toggle('below', st.y < 90);
}
let last = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  const minDt = 1000 / (S.perfMode ? 20 : S.animQuality === 'low' ? 30 : 60);
  if (ts - last < minDt - 1) return;
  const dt = Math.min(.1, (ts - last) / 1000); last = ts; now = ts;
  if (document.hidden) return;
  update(dt); render(); fxFrame(dt);
}

/* ---------- speech bubble, log, voice ---------- */
function chip(id, text, cls) { const e = $(id); e.textContent = text; e.className = 'chip ' + (cls || ''); }
function bubble(t) { const b = $('bubble'); b.textContent = t; b.classList.add('show'); clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => b.classList.remove('show'), Math.min(9000, 2500 + t.length * 40)); }
function addLog(who, t) { const d = document.createElement('div'); d.className = who; d.textContent = (who === 'you' ? '> ' : '') + t; const l = $('log'); l.appendChild(d); while (l.children.length > 40) l.removeChild(l.firstChild); l.scrollTop = l.scrollHeight; }
function setSpeaking(b) { st.speaking = b; }
function say(t) {
  addLog('bot', t); bubble(t);
  if (S.voiceEnabled && !S.muteAll && 'speechSynthesis' in window) {
    try {
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t);
      u.lang = /[\u0600-\u06FF]/.test(t) ? (S.voiceLang.startsWith('ar') ? S.voiceLang : 'ar-SA') : (S.voiceLang.startsWith('ar') ? 'en-US' : S.voiceLang);
      u.volume = S.voiceVolume / 100; u.onstart = () => setSpeaking(true); u.onend = u.onerror = () => setSpeaking(false); speechSynthesis.speak(u); return;
    } catch (e) {}
  }
  setSpeaking(true); setTimeout(() => setSpeaking(false), Math.min(4000, t.length * 60));
}
async function toggleMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return say(T('Speech recognition is not supported here. Please type your command.', 'التعرف على الصوت غير مدعوم هنا. اكتب أمرك من فضلك.'));
  if (st.listening && rec) { rec.stop(); return; }
  try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); }
  catch (e) { return say(T('Microphone permission denied or no microphone found.', 'تم رفض إذن الميكروفون أو لا يوجد ميكروفون.')); }
  rec = new SR(); rec.lang = S.voiceLang; rec.interimResults = false;
  rec.onstart = () => { st.listening = true; chip('stMic', 'listening', 'on'); };
  rec.onend = () => { st.listening = false; chip('stMic', 'mic off'); };
  rec.onresult = e => handle(e.results[0][0].transcript);
  rec.onerror = e => { st.listening = false; chip('stMic', 'mic off'); say(e.error === 'not-allowed' ? T('Microphone permission denied.', 'تم رفض إذن الميكروفون.') : T('Speech recognition service is unavailable in this app build. Please type instead.', 'خدمة التعرف على الصوت غير متاحة في هذا الإصدار. اكتب بدلاً من ذلك.')); };
  try { rec.start(); } catch (e) {}
}

/* ---------- brain: local commands first, optional AI second ---------- */
const act = async (id, en, ar) => { const r = await api.action(id); say(r && r.ok ? T(en, ar) : T('That action failed.', 'فشل هذا الإجراء.')); };
const showScore = () => { const r = Games.lastResult; say(r ? T(`Last game: ${r.kind === 'drone' ? 'Drone Practice' : 'Asteroid Dodge'}, score ${r.score}.`, `آخر لعبة: النتيجة ${r.score}.`) : T('No game played yet.', 'لم تُلعب أي لعبة بعد.')); };
const helpText = () => say(T('Try: follow me, walk, run, fly, hover, land, sleep, wake up, repulsor, unibeam, charge reactor, start drone training, start asteroid dodge, stop game, show score, open calculator, open notepad, open browser, what time is it, system info.', 'جرّب: تابعني، امشي، اجري، طير، ثبت، اهبط، نام، اصحى، ريبلسور، يوني بيم، اشحن، لعبة الدرون، لعبة الكويكبات، أوقف اللعبة، النتيجة، افتح الحاسبة، افتح المفكرة، افتح المتصفح، كم الساعة، معلومات النظام.'));
function goTo(x) { if (!awake()) return; st.follow = false; st.tx = x; if (air()) { st.ty = st.y; setMode('fly'); } else setMode('run'); }
const INT = [
    [/(go|move|walk|run|fly|روح|اذهب|امشي|اجري|طير).*(left|يسار)|(left|يسار).*(corner|edge|side|زاوية|ركن|جنب|حافة)/, () => goTo(0), 'Going to the left corner.', 'ذاهب إلى الركن الأيسر.'],
  [/(go|move|walk|run|fly|روح|اذهب|امشي|اجري|طير).*(right|يمين)|(right|يمين).*(corner|edge|side|زاوية|ركن|جنب|حافة)/, () => goTo(W - CW), 'Going to the right corner.', 'ذاهب إلى الركن الأيمن.'],
  [/(go|move|walk|run|fly|روح|اذهب|امشي|اجري|طير).*(center|middle|وسط|نص)/, () => goTo((W - CW) / 2), 'Going to the center.', 'ذاهب إلى المنتصف.'],
  [/stop game|(اوقف|أوقف|وقف|انهي|أنهي) (ال)?لعبة/, () => closeGame(), 'Game stopped.', 'تم إيقاف اللعبة.'],
  [/drone|درون/, () => openGame('drone'), 'Drone training started. Click the drones!', 'بدأ تدريب الدرون. اضغط على الدرونات!'],
  [/asteroid|كويكب/, () => openGame('dodge'), 'Asteroid dodge started. Good luck!', 'بدأت لعبة الكويكبات. حظاً موفقاً!'],
  [/score|النتيجة|السكور|النقاط/, showScore],
  [/wake|اصحى|اصحي|استيقظ|صحي/, () => A.wake()],
  [/sleep|نام|نوم/, () => A.sleep(), 'Going to sleep. Good night.', 'سأنام الآن. تصبح على خير.'],
  [/unibeam|uni beam|يوني ?بيم|شعاع/, () => A.unibeam(), 'Charging Unibeam.', 'أشحن اليونيبيم.'],
  [/charge|اشحن|شحن/, () => A.charge(), 'Charging reactor.', 'أشحن المفاعل.'],
  [/repulsor|ريبلسور|ريبولسور|بلاستر/, () => A.repulsor(), 'Firing repulsor.', 'أطلق الريبلسور.'],
  [/follow|تابعني|اتبعني/, () => A.follow(), 'Following you.', 'سأتبعك.'],
  [/come here|come|تعال/, () => A.come(), 'On my way.', 'قادم إليك.'],
  [/\bland\b|اهبط|انزل|هبوط/, () => A.land()],
  [/take ?off|\bfly\b|طير|حلق|طيران/, () => A.fly(), 'Taking off.', 'أقلع.'],
  [/hover|ثبت|تحليق/, () => A.hover(), 'Hovering.', 'أحلّق في مكاني.'],
  [/\brun\b|اجري|اركض/, () => A.run(), 'Running.', 'أجري.'],
  [/walk|امشي|تمشى/, () => A.walk(), 'Walking.', 'أمشي.'],
  [/^(stop|قف|توقف|وقف)\b/, () => A.stop(), 'Stopped.', 'توقفت.'],
  [/calculator|calc|حاسبة/, () => act('calc', 'Opening calculator.', 'أفتح الحاسبة.')],
  [/notepad|مفكرة|نوت ?باد/, () => act('notepad', 'Opening Notepad.', 'أفتح المفكرة.')],
  [/browser|متصفح/, () => act('browser', 'Opening your browser.', 'أفتح المتصفح.')],
  [/what time|what's the time|كم الساعة|الساعة كام|الوقت الآن/, () => say(new Date().toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US'))],
  [/system info|system information|معلومات النظام|معلومات الجهاز/, async () => { const r = await api.action('sysinfo'); say(r.info || T('Not available.', 'غير متاح.')); }],
  [/^(help|مساعدة|الاوامر|الأوامر)[.!?؟]*$/, helpText],
  [/^(hello|hi|hey)\b|hello assistant|مرحبا|مرحباً|اهلا|أهلا|السلام عليكم|هاي/, () => { A.greet(); say(T('Hello! I am Pixel, your desktop assistant.', 'مرحباً! أنا بيكسل، مساعدك على سطح المكتب.')); }]
];
function localReply(t) {
  const l = t.toLowerCase();
  if (/who are you|من انت|مين انت/.test(l)) return T('I am Pixel, a small armored AI robot living on your desktop.', 'أنا بيكسل، روبوت مدرع صغير يعيش على سطح مكتبك.');
  if (/how are you|ازيك|كيف حالك/.test(l)) return T('All systems nominal. Reactor stable.', 'كل الأنظمة تعمل. المفاعل مستقر.');
  if (/thank|شكرا|شكراً/.test(l)) return T('Anytime.', 'على الرحب والسعة.');
  return T('I am in local mode. Add an API endpoint and key in Settings for open conversation, or type "help".', 'أنا في الوضع المحلي. أضف مفتاح API في الإعدادات للمحادثة الحرة، أو اكتب "مساعدة".');
}
async function chat(text) {
  hist.push({ role: 'user', content: text }); if (hist.length > 12) hist.splice(0, hist.length - 12);
  const ready = !S.localOnly && (hasKey || /^http:\/\/(localhost|127\.0\.0\.1)/i.test(S.endpoint || ''));
  if (!ready) return say(localReply(text));
  st.thinking = true; chip('stAI', 'AI: thinking...');
  const r = await api.ai(hist); st.thinking = false;
  if (r.ok) { hist.push({ role: 'assistant', content: r.text }); chip('stAI', 'AI: online', 'ok'); say(r.text); }
  else { chip('stAI', 'AI: error', 'bad'); if (!st.sleeping) setMode('error', { dur: 900 }); say(T('AI error: ', 'خطأ في الذكاء الاصطناعي: ') + r.error + T('. Using local mode.', '. سأستخدم الوضع المحلي.')); }
}
async function handle(raw) {
  const text = String(raw || '').trim().slice(0, 500); if (!text) return;
  lang = /[\u0600-\u06FF]/.test(text) ? 'ar' : 'en'; addLog('you', text);
  const low = text.toLowerCase();
  if (text.length <= 60) for (const [re, fn, en, ar] of INT) if (re.test(low)) { await fn(); if (en) say(T(en, ar)); return; }
  await chat(text);
}

/* ---------- games ---------- */
function openGame(kind) {
  if (st.sleeping) A.wake();
  $('game').hidden = false; $('gtitle').textContent = kind === 'drone' ? 'DRONE TARGET PRACTICE' : 'ASTEROID DODGE'; Games.start(kind);
}
function closeGame() { Games.stop(); $('game').hidden = true; }
Games.init($('gcv'), {
  hud: t => $('ghud').textContent = t, sfx: n => Sound.play(n),
  shoot: (x, y) => { st.shootUntil = now + 260; st.dir = x > st.x + CW / 2 ? 1 : -1; const p = palm(); trail(p.x, p.y, x, y); },
  end: r => { say(T(`Game over. Score ${r.score}.`, `انتهت اللعبة. النتيجة ${r.score}.`)); if (!st.sleeping) setMode(r.score > 0 ? 'victory' : 'error', { dur: 1800 }); }
});
$('gStart').onclick = () => { Sound.play('click'); Games.restart() || 0; if (!Games.kind) openGame('drone'); };
$('gPause').onclick = () => { Sound.play('click'); Games.pause(); };
$('gRestart').onclick = () => { Sound.play('click'); if (Games.kind) Games.restart(); };
$('gClose').onclick = () => { Sound.play('click'); closeGame(); };

/* ---------- UI + settings ---------- */
const togglePanel = () => { const p = $('panel'); p.hidden = !p.hidden; if (!p.hidden) $('txt').focus(); };
const BTN = [['Voice', toggleMic], ['Mute voice', () => window.speechSynthesis && speechSynthesis.cancel()], ['Fly', () => A.fly()], ['Land', () => A.land()],
  ['Repulsor', () => A.repulsor()], ['Unibeam', () => A.unibeam()], ['Sleep', () => A.sleep()], ['Wake', () => A.wake()],
  ['Games', () => { $('gamesBox').open = !$('gamesBox').open; }], ['Settings', () => { $('setBox').open = !$('setBox').open; }], ['Hide', () => api.hide()], ['Exit', () => api.quit()]];
for (const [l, fn] of BTN) { const b = document.createElement('button'); b.textContent = l; b.onclick = () => { Sound.play('click'); fn(); }; $('btns').appendChild(b); }
for (const [l, fn] of [['Drone Practice', () => openGame('drone')], ['Asteroid Dodge', () => openGame('dodge')], ['Show score', showScore], ['Stop game', closeGame]]) {
  const b = document.createElement('button'); b.textContent = l; b.onclick = () => { Sound.play('click'); fn(); }; $('gbtns').appendChild(b);
}
$('btnMin').onclick = () => { $('panel').hidden = true; };
$('chatForm').onsubmit = e => { e.preventDefault(); const v = $('txt').value; $('txt').value = ''; Sound.play('click'); handle(v); };

const SCHEMA = [
  ['Character', [['size', 'select', ['tiny', 'normal', 'large']], ['walkSpeed', 'range', [30, 300, 10]], ['flySpeed', 'range', [80, 600, 10]], ['autonomous', 'check'], ['idleAnim', 'check'], ['avoidCursor', 'check']]],
  ['Visual', [['pixelScale', 'select', ['pixelated', 'crisp-edges']], ['animQuality', 'select', ['high', 'low']], ['fxIntensity', 'range', [0, 100, 5]], ['uiScale', 'range', [80, 150, 5]], ['theme', 'select', ['dark', 'light']], ['perfMode', 'check']]],
  ['Audio', [['sfxVolume', 'range', [0, 100, 5]], ['voiceVolume', 'range', [0, 100, 5]], ['voiceEnabled', 'check'], ['muteAll', 'check'], ['voiceLang', 'select', ['en-US', 'ar-SA', 'ar-EG']]]],
  ['AI', [['endpoint', 'text'], ['model', 'text'], ['localOnly', 'check']]],
  ['App', [['startup', 'check'], ['alwaysOnTop', 'check']]]
];
let patch = {}, patchTimer = 0;
function queue(k, v) { S[k] = v; patch[k] = v; clearTimeout(patchTimer); patchTimer = setTimeout(() => { api.setSettings(patch); patch = {}; }, 250); apply(); }
function buildSettings() {
  const root = $('settings'); root.textContent = '';
  for (const [title, items] of SCHEMA) {
    const h = document.createElement('div'); h.className = 'sec'; h.textContent = title; root.appendChild(h);
    for (const [k, type, opt] of items) {
      const row = document.createElement('label'); row.className = 'row'; const s = document.createElement('span'); s.textContent = k.replace(/([A-Z])/g, ' $1').toLowerCase(); row.appendChild(s);
      let el;
      if (type === 'select') { el = document.createElement('select'); for (const o of opt) { const op = document.createElement('option'); op.value = o; op.textContent = o; el.appendChild(op); } el.value = S[k]; el.onchange = () => queue(k, el.value); }
      else if (type === 'range') { el = document.createElement('input'); el.type = 'range'; [el.min, el.max, el.step] = opt; el.value = S[k]; el.oninput = () => queue(k, Number(el.value)); }
      else if (type === 'check') { el = document.createElement('input'); el.type = 'checkbox'; el.checked = !!S[k]; el.onchange = () => queue(k, el.checked); }
      else { el = document.createElement('input'); el.type = 'text'; el.value = S[k]; el.maxLength = 300; el.onchange = () => queue(k, el.value); }
      row.appendChild(el); root.appendChild(row);
    }
  }
  const kr = document.createElement('div'); kr.className = 'row';
  const ki = document.createElement('input'); ki.type = 'password'; ki.placeholder = 'API key (stored encrypted)'; ki.autocomplete = 'off';
  const kb = document.createElement('button'); kb.textContent = 'Save key';
  kb.onclick = async () => { const r = await api.setKey(ki.value); ki.value = ''; hasKey = await api.hasKey(); aiChip(); say(r.ok ? T('API key saved securely.', 'تم حفظ المفتاح بأمان.') : T('Could not save key: ', 'تعذر حفظ المفتاح: ') + r.error); };
  kr.append(ki, kb); root.appendChild(kr);
  const br = document.createElement('div'); br.className = 'row';
  const tb = document.createElement('button'); tb.textContent = 'Test connection';
  tb.onclick = async () => { chip('stAI', 'AI: testing...'); const r = await api.ai([{ role: 'user', content: 'Reply with the single word OK.' }]); chip('stAI', r.ok ? 'AI: online' : 'AI: error', r.ok ? 'ok' : 'bad'); say(r.ok ? T('Connection OK.', 'الاتصال سليم.') : T('Connection failed: ', 'فشل الاتصال: ') + r.error); };
  const mb = document.createElement('button'); mb.textContent = 'Next monitor'; mb.onclick = () => api.nextDisplay();
  const rb = document.createElement('button'); rb.textContent = 'Reset settings'; rb.onclick = async () => { S = await api.resetSettings(); buildSettings(); apply(); };
  br.append(tb, mb, rb); root.appendChild(br);
}
function aiChip() { const ready = !S.localOnly && (hasKey || /^http:\/\/(localhost|127\.0\.0\.1)/i.test(S.endpoint || '')); chip('stAI', ready ? 'AI: ready' : 'AI: local', ready ? 'ok' : ''); }
function apply() {
  layout(); document.body.classList.toggle('light', S.theme === 'light');
  $('panel').style.zoom = $('game').style.zoom = (S.uiScale || 100) / 100;
  Sound.setVolume((S.sfxVolume || 0) / 100, !!S.muteAll); aiChip();
}

/* ---------- pointer: click-through, drag, click ---------- */
window.addEventListener('mousemove', e => {
  mouse = { x: e.clientX, y: e.clientY }; if (st.drag) return;
  const el = document.elementFromPoint(e.clientX, e.clientY), hit = !!(el && el.closest && el.closest('.hit'));
  if (hit === ignoring) { ignoring = !hit; api.setIgnore(ignoring); }
});
ch.addEventListener('pointerdown', e => {
  if (e.button !== 0) return; ch.setPointerCapture(e.pointerId); ignoring = false; api.setIgnore(false);
  st.drag = { ox: e.clientX - st.x, oy: e.clientY - st.y, sx: e.clientX, sy: e.clientY, moved: false, prev: st.mode };
  st.wasAir = air();
});
ch.addEventListener('pointermove', e => {
  const d = st.drag; if (!d) return;
  if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) { d.moved = true; if (!st.sleeping) setMode('drag'); }
  if (d.moved) { st.x = e.clientX - d.ox; st.y = e.clientY - d.oy; clampPos(); }
});
ch.addEventListener('pointerup', e => {
  const d = st.drag; if (!d) return; st.drag = null; ch.releasePointerCapture(e.pointerId);
  if (d.moved) { if (st.sleeping) return setMode('sleep'); if (air()) { if (st.wasAir) setMode('hover'); else setMode('landing'); } else { Sound.play('land'); setMode('surprise', { dur: 700 }); } }
  else { if (st.sleeping) { A.wake(); } else { A.greet(); togglePanel(); } }
});
ch.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePanel(); } });
window.addEventListener('keydown', e => { if (e.key === 'Escape') $('panel').hidden = true; });
window.addEventListener('resize', () => { layout(); });

/* ---------- boot ---------- */
(async () => {
  S = await api.getSettings(); hasKey = await api.hasKey();
  layout(); st.x = rnd(100, Math.max(120, W - 300)); st.y = ground(); st.next = 4000;
  buildSettings(); apply(); api.onToggleUI(togglePanel);
  setTimeout(() => { A.greet(); say(T('Pixel online. Click me or press Ctrl+Alt+P to open the panel.', 'بيكسل يعمل. اضغط عليّ أو Ctrl+Alt+P لفتح اللوحة.')); Sound.hum(true); }, 700);
  requestAnimationFrame(loop);
})();
})();
