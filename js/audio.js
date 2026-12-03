'use strict';
// Original synthesized sounds (Web Audio API). No external audio assets.
const Sound = (() => {
  let c = null, m = null, vol = .6, mute = false, hum = null, humGain = null, humWanted = false;
  function ctx() {
    if (!c) { c = new (window.AudioContext || window.webkitAudioContext)(); m = c.createGain(); m.connect(c.destination); }
    if (c.state === 'suspended') c.resume();
    m.gain.value = mute ? 0 : vol; return c;
  }
  function tone(f, d, type, v, sl, dl) {
    const k = ctx(), t = k.currentTime + (dl || 0), o = k.createOscillator(), g = k.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (sl) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + sl), t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(m); o.start(t); o.stop(t + d + .05);
  }
  function noise(d, v, f0, f1, dl) {
    const k = ctx(), n = (k.sampleRate * d) | 0, b = k.createBuffer(1, n, k.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    const s = k.createBufferSource(); s.buffer = b;
    const fl = k.createBiquadFilter(); fl.type = 'bandpass'; const t = k.currentTime + (dl || 0);
    fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    const g = k.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    s.connect(fl); fl.connect(g); g.connect(m); s.start(t);
  }
  const P = {
    click: () => tone(900, .05, 'square', .12, -300),
    notify: () => { tone(660, .1, 'triangle', .2); tone(990, .15, 'triangle', .2, 0, .1); },
    step: () => noise(.05, .2, 400, 200), fly: () => noise(.4, .15, 300, 900),
    takeoff: () => { tone(120, .8, 'sawtooth', .15, 600); noise(.8, .25, 200, 1500); },
    land: () => { tone(400, .5, 'sawtooth', .12, -300); noise(.3, .3, 800, 150); },
    rcharge: () => { tone(200, 1.1, 'sawtooth', .13, 900); tone(400, 1.1, 'sine', .1, 1200); },
    rfire: () => { tone(1200, .3, 'square', .18, -1000); noise(.3, .35, 3000, 300); },
    ucharge: () => { tone(80, 1.8, 'sawtooth', .18, 500); tone(160, 1.8, 'sine', .14, 1000); },
    ufire: () => { tone(300, 1.4, 'sawtooth', .22, -200); tone(150, 1.4, 'square', .13, 50); noise(1.4, .4, 2000, 200); },
    shoot: () => tone(900, .12, 'square', .13, -600), hit: () => { tone(500, .1, 'square', .18, -300); noise(.15, .3, 2000, 400); },
    score: () => tone(880, .08, 'square', .13), gameover: () => tone(400, .7, 'sawtooth', .18, -300),
    sleep: () => tone(500, .8, 'sine', .15, -300), wake: () => tone(300, .5, 'sine', .15, 400)
  };
  function humSync() { if (humGain) humGain.gain.value = (humWanted && !mute) ? .05 : 0; }
  return {
    play(n) { try { ctx(); if (P[n]) P[n](); } catch (e) {} },
    setVolume(v, mu) { vol = v; mute = mu; if (m) m.gain.value = mu ? 0 : v; humSync(); },
    hum(on) {
      humWanted = on;
      try {
        if (on && !hum) {
          const k = ctx(); hum = k.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 55;
          const lp = k.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; humGain = k.createGain();
          hum.connect(lp); lp.connect(humGain); humGain.connect(m); hum.start();
        }
      } catch (e) {} humSync();
    },
    dispose() { try { if (hum) hum.stop(); if (c) c.close(); } catch (e) {} c = null; hum = null; }
  };
})();
window.addEventListener('beforeunload', () => Sound.dispose());
