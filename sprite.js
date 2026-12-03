'use strict';
// Original pixel-art robot. 1 unit = 1 pixel on a 12x18 canvas (character 12x16 + 2 rows for jet flame).
const Sprite = (() => {
  const K = { r: '#d62828', r2: '#8f1d1d', g: '#ffc233', g2: '#b8860b', b: '#4fd8ff', bw: '#eaffff', d: '#1b2038', e: '#ff4d4d', dim: '#2a8cb0' };
  function draw(c, s, p) {
    c.clearRect(0, 0, 12 * s, 18 * s);
    const F = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x * s, y * s, w * s, h * s); };
    const R = (x, y, w, h, col) => F(x, y + p.bob, w, h, col);
    const l1 = p.leg === 1 ? -1 : 0, l2 = p.leg === 2 ? -1 : 0;
    F(3, 11 + l1, 2, 3, K.r2); F(3, 14 + l1, 2, 2, K.g); F(7, 11 + l2, 2, 3, K.r2); F(7, 14 + l2, 2, 2, K.g);
    if (p.flame) { const h = p.fl ? 2 : 1; F(3, 16, 2, h, K.b); F(7, 16, 2, h, K.b); F(3, 16, 1, 1, K.bw); F(7, 16, 1, 1, K.bw); }
    R(2, 6, 8, 5, K.r); R(2, 6, 8, 1, K.g); R(3, 10, 6, 1, K.g2); R(2, 7, 1, 3, K.r2); R(9, 7, 1, 3, K.r2);
    R(5, 7, 2, 2, K.b); R(5, 7, 1, 1, K.bw);
    if (p.glow > 0) { c.globalAlpha = Math.min(1, p.glow) * .6; R(4, 7, 4, 3, K.b); c.globalAlpha = 1; if (p.glow > .6) R(5, 7, 2, 2, K.bw); }
    R(0, 6, 2, 3, K.r); R(0, 9, 2, 1, K.g);
    if (p.arm === 'up') { R(10, 3, 2, 4, K.r); R(10, 2, 2, 1, K.g); }
    else if (p.arm === 'up2') { R(10, 4, 2, 3, K.r); R(10, 3, 2, 1, K.g); R(11, 2, 1, 1, K.g); }
    else if (p.arm === 'fwd') { R(10, 6, 2, 2, K.r); R(11, 6, 1, 2, K.g); if (p.glow > 0) { c.globalAlpha = Math.min(1, p.glow); R(11, 6, 1, 2, K.bw); c.globalAlpha = 1; } }
    else { R(10, 6, 2, 3, K.r); R(10, 9, 2, 1, K.g); }
    R(3, 0, 6, 1, K.r); R(5, 0, 2, 1, K.g); R(2, 1, 8, 5, K.r); R(3, 2, 6, 3, K.g); R(2, 2, 1, 2, K.g2); R(9, 2, 1, 2, K.g2); R(3, 5, 6, 1, K.r2);
    const lx = p.look > 0 ? 4 : 3, rx = p.look < 0 ? 6 : 7, ey = p.eyeY, col = p.err ? K.e : (p.eyes === 'half' ? K.dim : K.b);
    if (p.eyes === 'closed') { R(3, 3, 2, 1, K.g2); R(7, 3, 2, 1, K.g2); }
    else if (p.eyes === 'wide') { R(lx, 3, 2, 2, col); R(rx, 3, 2, 2, col); }
    else { R(lx, ey, 2, 1, col); R(rx, ey, 2, 1, col); }
    if (p.mouth) R(5, 4, 2, 1, K.d);
    if (p.z) { F(10, 0, 2, 1, K.bw); F(11, 1, 1, 1, K.bw); F(10, 2, 2, 1, K.bw); }
  }
  function drawDrone(c, x, y, s) { // 8x5 pixel drone centred on x,y
    const R = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(x + (a - 4) * s, y + (b - 2.5) * s, w * s, h * s); };
    R(0, 0, 3, 1, '#c0c8d8'); R(5, 0, 3, 1, '#c0c8d8'); R(2, 1, 4, 3, '#5a6a8a'); R(3, 2, 2, 1, '#ff4d4d'); R(1, 4, 1, 1, '#c0c8d8'); R(6, 4, 1, 1, '#c0c8d8');
  }
  return { draw, drawDrone };
})();
