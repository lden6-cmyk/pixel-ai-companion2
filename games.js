'use strict';
// Two playable mini-games: Drone Target Practice and Asteroid Dodge.
const Games = (() => {
  const W = 480, HH = 300, rnd = (a, b) => a + Math.random() * (b - a);
  let cv, cx, hk, g = null, raf = 0, last = 0, mouse = { x: 240, y: 150 }, keys = {}, ship, stars = [], lastResult = null;
  function init(canvas, hooks) {
    cv = canvas; cx = cv.getContext('2d'); hk = hooks; cx.imageSmoothingEnabled = false;
    for (let i = 0; i < 50; i++) stars.push({ x: rnd(0, W), y: rnd(0, HH), s: Math.random() < .3 ? 3 : 2 });
    ship = document.createElement('canvas'); ship.width = 12; ship.height = 18;
    Sprite.draw(ship.getContext('2d'), 1, { bob: 0, leg: 0, arm: '', glow: .5, eyes: 'open', flame: true, fl: 1, look: 0, eyeY: 3 });
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * HH / r.height }; };
    cv.addEventListener('pointermove', e => { mouse = pos(e); if (g) g.ptr = true; });
    cv.addEventListener('pointerdown', e => { mouse = pos(e); if (g && g.kind === 'drone' && g.run && !g.pause) shoot(e); });
    window.addEventListener('keydown', e => {
      if (!g || !g.run || e.target.tagName === 'INPUT') return;
      const k = e.key.toLowerCase(); keys[k] = true; g.ptr = false;
      if (k === 'p') pause();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', e => { delete keys[e.key.toLowerCase()]; });
    idle();
  }
  function idle() { cx.fillStyle = '#070b1e'; cx.fillRect(0, 0, W, HH); text('Choose a game and press Start', 240, 150, 16); }
  function text(t, x, y, sz) { cx.fillStyle = '#d8f4ff'; cx.font = 'bold ' + sz + 'px Consolas, monospace'; cx.textAlign = 'center'; cx.fillText(t, x, y); }
  function start(kind) {
    cancelAnimationFrame(raf);
    g = { kind, t: 0, limit: 60, score: 0, shots: 0, hits: 0, L: 1, items: [], sp: 0, fx: [], run: true, pause: false, px: 80, py: 150, ptr: true };
    last = performance.now(); raf = requestAnimationFrame(loop); hk.hud(''); }
  function pause() { if (g && g.run) g.pause = !g.pause; }
  function restart() { if (g) start(g.kind); }
  function stop() { cancelAnimationFrame(raf); g = null; if (cx) idle(); hk.hud(''); }
  function loop(ts) {
    raf = requestAnimationFrame(loop); const dt = Math.min(.05, (ts - last) / 1000); last = ts;
    if (g.run && !g.pause) update(dt); draw();
  }
  function boom(x, y) { for (let i = 0; i < 12; i++) g.fx.push({ x, y, vx: rnd(-120, 120), vy: rnd(-120, 120), l: 0 }); }
  function shoot(e) {
    g.shots++; hk.shoot(e.clientX, e.clientY); hk.sfx('shoot');
    for (let k = g.items.length - 1; k >= 0; k--) {
      const i = g.items[k];
      if (Math.hypot(i.x - mouse.x, i.y - mouse.y) < i.r + 6) { g.items.splice(k, 1); g.hits++; g.score += 10 * g.L; boom(i.x, i.y); hk.sfx('hit'); break; }
    }
  }
  function update(dt) {
    g.t += dt; g.sp -= dt;
    for (let i = g.fx.length - 1; i >= 0; i--) { const p = g.fx[i]; p.l += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.l > .5) g.fx.splice(i, 1); }
    if (g.kind === 'drone') {
      g.L = 1 + Math.floor(g.t / 12);
      if (g.sp <= 0) { g.sp = Math.max(.3, 1 - .1 * g.L); const d = Math.random() < .5 ? 1 : -1; g.items.push({ x: d > 0 ? -20 : W + 20, y: rnd(30, HH - 40), vx: d * rnd(60, 100) * (1 + .18 * g.L), ph: rnd(0, 6), r: 14 }); }
      for (const i of g.items) { i.x += i.vx * dt; i.y += Math.sin(g.t * 3 + i.ph) * 40 * dt; }
      g.items = g.items.filter(i => i.x > -40 && i.x < W + 40);
      hk.hud(`Score ${g.score} | Acc ${g.shots ? Math.round(100 * g.hits / g.shots) : 0}% | Lv ${g.L} | ${Math.max(0, Math.ceil(g.limit - g.t))}s`);
      if (g.t >= g.limit) finish();
    } else {
      g.L = 1 + Math.floor(g.t / 10); g.score = Math.floor(g.t * 10);
      let dx = 0, dy = 0;
      if (keys.arrowleft || keys.a) dx--; if (keys.arrowright || keys.d) dx++; if (keys.arrowup || keys.w) dy--; if (keys.arrowdown || keys.s) dy++;
      if (g.ptr) { g.px += (mouse.x - g.px) * Math.min(1, 6 * dt); g.py += (mouse.y - g.py) * Math.min(1, 6 * dt); }
      else { g.px += dx * 180 * dt; g.py += dy * 180 * dt; }
      g.px = Math.max(12, Math.min(W - 12, g.px)); g.py = Math.max(18, Math.min(HH - 18, g.py));
      if (g.sp <= 0) { g.sp = Math.max(.22, .9 - .06 * g.L); g.items.push({ x: W + 30, y: rnd(0, HH), r: rnd(10, 24), vx: -rnd(110, 190) * (1 + .1 * g.L), vy: rnd(-30, 30) }); }
      for (const i of g.items) { i.x += i.vx * dt; i.y += i.vy * dt; if (Math.hypot(i.x - g.px, i.y - g.py) < i.r + 7) { boom(g.px, g.py); finish(true); break; } }
      g.items = g.items.filter(i => i.x > -40);
      hk.hud(`Score ${g.score} | Time ${g.t.toFixed(1)}s | Lv ${g.L}`);
    }
  }
  function finish(crash) {
    g.run = false; hk.sfx('gameover');
    lastResult = { kind: g.kind, score: g.score, time: +g.t.toFixed(1), accuracy: g.shots ? Math.round(100 * g.hits / g.shots) : 0, hits: g.hits, shots: g.shots };
    hk.end(lastResult);
  }
  function draw() {
    cx.fillStyle = '#070b1e'; cx.fillRect(0, 0, W, HH);
    cx.fillStyle = '#9fb7d8';
    for (const s of stars) { if (g.kind === 'dodge' && g.run && !g.pause) { s.x -= s.s * .6; if (s.x < 0) s.x = W; } cx.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s); }
    if (g.kind === 'drone') {
      for (const i of g.items) Sprite.drawDrone(cx, Math.round(i.x), Math.round(i.y), 3);
      cx.fillStyle = '#4fd8ff'; const mx = Math.round(mouse.x), my = Math.round(mouse.y);
      cx.fillRect(mx - 10, my - 1, 6, 3); cx.fillRect(mx + 4, my - 1, 6, 3); cx.fillRect(mx - 1, my - 10, 3, 6); cx.fillRect(mx - 1, my + 4, 3, 6);
    } else {
      for (const i of g.items) {
        for (let py = -i.r; py < i.r; py += 4) { const w = Math.floor(Math.sqrt(i.r * i.r - py * py)); cx.fillStyle = '#7b6f64'; cx.fillRect(Math.round(i.x - w), Math.round(i.y + py), w * 2, 4); }
        cx.fillStyle = '#4e463f'; cx.fillRect(Math.round(i.x - i.r / 3), Math.round(i.y - i.r / 3), 4, 4);
      }
      if (g.run) cx.drawImage(ship, Math.round(g.px - 12), Math.round(g.py - 18), 24, 36);
    }
    cx.fillStyle = '#ffc233'; for (const p of g.fx) cx.fillRect(Math.round(p.x), Math.round(p.y), 4, 4);
    if (g.pause) text('PAUSED (P)', 240, 150, 24);
    if (!g.run) {
      cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(0, 0, W, HH);
      text(g.kind === 'drone' ? 'TIME UP' : 'GAME OVER', 240, 100, 26);
      text(`Score: ${lastResult.score}   Time: ${lastResult.time}s`, 240, 140, 16);
      if (g.kind === 'drone') text(`Hits ${lastResult.hits}/${lastResult.shots}  Accuracy ${lastResult.accuracy}%`, 240, 170, 16);
      text('Press Restart to play again', 240, 210, 14);
    }
  }
  return { init, start, pause, restart, stop, get kind() { return g && g.kind; }, get lastResult() { return lastResult; } };
})();
