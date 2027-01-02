/* ========== 音。game2 の連結・継ぎ目の音を引き継ぎ、数字が伸びる音を足した ========== */
const SOUND = (() => {
  let ac = null, out = null, noise = null;
  function ready() {
    const c = KIT.ctx(); if (!c) return null;
    if (c !== ac) {
      ac = c; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; out = c.createGain(); out.gain.value = TUNING.volume * 3; out.connect(comp).connect(c.destination);
      noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return c;
  }
  const env = (t, a, peak, d) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return g; };
  function hiss(t, type, freq, q, a, peak, d) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(env(t, a, peak, d)).connect(out); s.start(t, Math.random() * 0.4); s.stop(t + a + d + 0.05); }
  function tone(t, type, f0, f1, a, peak, d) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(env(t, a, peak, d)).connect(out); o.start(t); o.stop(t + a + d + 0.05); }
  const SCALE = [0, 2, 4, 7, 9], hz = (i) => 262 * 2 ** ((Math.floor(i / 5) * 12 + SCALE[i % 5]) / 12);
  const on = (f) => (...a) => { const c = ready(); if (c) f(c.currentTime, ...a); };
  return {
    clank: on((t, k = 1) => { tone(t, 'sine', 150, 60, 0.003, 0.9 * k, 0.14); for (const [f, p] of [[1130, 0.2], [1730, 0.15], [2610, 0.08]]) tone(t, 'sine', f, f * 0.98, 0.002, p * k, 0.2); hiss(t, 'bandpass', 1900, 2, 0.002, 0.7 * k, 0.06); }),
    lift: on((t) => { tone(t, 'sine', 420, 560, 0.004, 0.2, 0.07); hiss(t, 'highpass', 3000, 0.7, 0.002, 0.08, 0.04); }),
    back: on((t) => tone(t, 'sine', 330, 240, 0.005, 0.2, 0.1)),
    earn: on((t, i) => { tone(t, 'triangle', hz(i), hz(i), 0.004, 0.42, 0.22); tone(t, 'sine', hz(i) * 2, hz(i) * 2, 0.004, 0.14, 0.16); }),
    boost: on((t, i) => { tone(t, 'sawtooth', hz(i) / 2, hz(i), 0.01, 0.14, 0.2); hiss(t, 'bandpass', 800, 0.8, 0.02, 0.3, 0.2); }),
    thud: on((t, heavy) => { tone(t, 'sine', 130 - heavy * 5, 42, 0.003, 0.5 + heavy * 0.045, 0.12 + heavy * 0.012); hiss(t, 'lowpass', 500, 0.8, 0.002, 0.25 + heavy * 0.03, 0.08); }),
    creak: on((t) => { tone(t, 'sawtooth', 190, 150, 0.08, 0.05, 0.5); hiss(t, 'bandpass', 2600, 9, 0.1, 0.25, 0.7); }),
    crash: on((t) => { hiss(t, 'lowpass', 900, 0.6, 0.003, 0.8, 0.3); tone(t, 'sine', 110, 38, 0.003, 0.8, 0.25); }),
    joint: on((t) => { tone(t, 'sine', 100, 46, 0.004, 0.3, 0.12); hiss(t, 'lowpass', 420, 0.8, 0.003, 0.25, 0.08); }),
    pass: on((t) => [7, 9, 10, 12].forEach((i, k) => tone(t + k * 0.08, 'triangle', hz(i), hz(i), 0.005, 0.34, 0.35))),
    stop: on((t) => [5, 3, 0].forEach((i, k) => tone(t + k * 0.16, 'triangle', hz(i), hz(i), 0.01, 0.3, 0.4))),
  };
})();
