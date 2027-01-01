// 機関車の音。本物の音の成り立ちをまねて、その場で合成する。音楽は、band（録音した楽器の演奏。band.js）があればそれを流し、なければその場で合成する
export function createAudio(ctx, volume, band = null) { // ctx(): 使えるときだけ AudioContext を返す
  let ac = null, out = null, noise = null, horn = null;
  function ready() {
    const c = ctx(); if (!c) return null;
    if (c !== ac) {
      ac = c; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; out = c.createGain(); out.gain.value = volume * 4; out.connect(comp).connect(c.destination);
      noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return c;
  }
  const env = (t, a, peak, d) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return g; };
  function hiss(t, type, freq, q, a, peak, d) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(env(t, a, peak, d)).connect(out); s.start(t, Math.random() * 1.5); s.stop(t + a + d + 0.05); }
  function tone(t, type, f0, f1, a, peak, d) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(env(t, a, peak, d)).connect(out); o.start(t); o.stop(t + a + d + 0.05); }
  // 音楽: 32小節でひとめぐり（この作品のために書いた曲）。[和音の低い音, 和音, ふし8つ（0=のばす、-1=休み）]
  const hz = (m) => 440 * 2 ** ((m - 69) / 12), C = [48, [60, 64, 67]], G = [43, [59, 62, 67]], Am = [45, [57, 60, 64]], F = [41, [57, 60, 65]], Em = [40, [59, 64, 67]], Dm = [50, [57, 62, 65]], n = (ch, ...m) => [...ch, m];
  const SONG = [
    n(C, 76, 0, 79, 0, 76, 0, 72, 0), n(G, 74, 0, 0, 0, 67, 0, 0, 0), n(Am, 72, 0, 76, 0, 81, 0, 79, 0), n(F, 77, 0, 0, 0, -1, 0, 69, 0), n(C, 79, 0, 76, 0, 72, 0, 76, 0), n(F, 81, 0, 79, 0, 77, 0, 81, 0), n(G, 79, 0, 74, 0, 71, 0, 74, 0), n(G, 79, 0, 0, 0, -1, 0, 0, 0),
    n(C, 76, 0, 79, 0, 76, 0, 72, 0), n(G, 74, 0, 0, 71, 67, 0, 0, 0), n(Am, 72, 0, 76, 0, 81, 0, 79, 0), n(F, 77, 0, 0, 0, -1, 0, 81, 0), n(C, 79, 0, 76, 0, 72, 0, 76, 0), n(G, 74, 0, 77, 0, 79, 0, 71, 0), n(C, 72, 0, 0, 0, 76, 0, 79, 0), n(C, 84, 0, 0, 0, -1, 0, 0, 0),
    n(F, 81, 0, 0, 81, 79, 0, 77, 0), n(G, 79, 0, 0, 77, 74, 0, 71, 0), n(Em, 76, 0, 0, 79, 83, 0, 79, 0), n(Am, 84, 0, 83, 0, 81, 0, 0, 0), n(F, 77, 0, 81, 0, 84, 0, 81, 0), n(G, 83, 0, 79, 0, 74, 0, 77, 0), n(C, 76, 0, 0, 0, 79, 0, 0, 0), n(C, 72, 0, 0, 0, -1, 0, 0, 0),
    n(Am, 81, 0, 76, 0, 72, 0, 76, 0), n(Em, 79, 0, 76, 0, 71, 0, 76, 0), n(F, 77, 0, 72, 0, 69, 0, 72, 0), n(C, 76, 0, 0, 0, -1, 0, 67, 0), n(Dm, 74, 0, 77, 0, 81, 0, 77, 0), n(G, 79, 0, 77, 0, 74, 0, 71, 0), n(C, 72, 0, 76, 0, 79, 0, 76, 0), n(G, 74, 0, 0, 0, -1, 0, 0, 0),
  ];
  let tune = null;
  function note(t, type, f, peak, d) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(env(t, 0.008, peak, d)).connect(tune.g); o.start(t); o.stop(t + d + 0.1); }
  function beat(t, i, mood, pace, half) {
    const [low, ch, m] = SONG[i >> 3], k = i % 8, night = mood > 2.4, soft = night ? 0.72 : mood > 1.4 ? 0.88 : 1;
    if (m[k] > 0) { let l = 1; while (k + l < 8 && m[k + l] === 0) l++; const d = Math.min(1.6, half * l * 0.9 + 0.25), up = night ? -12 : 0; note(t, night ? 'sine' : 'triangle', hz(m[k] + up), 0.1 * soft, d); note(t, 'sine', hz(m[k] + up + 12), 0.03 * soft, d * 0.6); }
    if (k === 0 || (k === 4 && !night)) note(t, 'triangle', hz(k ? low + 7 : low), 0.13 * soft, half * 3);
    if (night ? k % 2 === 0 : k % 2 === 1 || k === 2 || k === 6) note(t, 'sine', hz(ch[night ? (k / 2) % 3 : ((k * 2) >> 1) % 3]), 0.045 * soft, half * 2.2); // 伴奏
    if (pace && !night && k % 2 === 1) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = 'highpass'; f.frequency.value = 6000; s.connect(f).connect(env(t, 0.002, 0.02, 0.05)).connect(tune.g); s.start(t, 0.3); s.stop(t + 0.08); }
  }
  /* --- 録音した楽器の演奏 --- */
  const takes = {}, HEAD = 0.5; let deck = null, prev = null; // HEAD: くり返す曲の前後につけた、つなぎの秒数
  const decode = (u8) => { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; let o; try { o = new O(1, 1, 32000); } catch { o = new O(1, 1, 44100); } return new Promise((ok, no) => { const p = o.decodeAudioData(u8.slice().buffer, ok, no); if (p) p.then(ok, no); }); };
  function take(name) { // 先に読みほぐしておく。スマホの記憶を使いすぎないよう、使うときだけ持つ
    if (!takes[name]) { const q = (takes[name] = { buf: null, bad: false }); Promise.all(band[name].slice(0, 2).filter(Boolean).map(decode)).then((b) => { q.buf = b; }).catch(() => { q.bad = true; }); }
    return takes[name];
  }
  if (band) take('day');
  function lift(c, buf, to, at, loop) { const s = c.createBufferSource(); s.buffer = buf; if (loop) { s.loop = true; s.loopStart = HEAD; s.loopEnd = HEAD + loop; } s.connect(to); s.start(at, loop ? HEAD : 0); return s; }
  const hush = (c, d, at, fade) => { d.g.gain.setValueAtTime(d.g.gain.value, c.currentTime); d.g.gain.setTargetAtTime(0.0001, at, fade); for (const s of d.list) s.stop(at + fade * 7); delete takes[d.name]; };
  function perform(c, mood, pace, on) { // 昼・夕方・夜で曲が変わる。4小節の区切りに合わせ、前の曲の響きに重ねて次の曲を始める（音を途切れさせない）。走っている間は、リズム隊が重なる
    if (!on) { for (const d of [prev, deck]) if (d) hush(c, d, c.currentTime, 0.3); prev = deck = null; return true; }
    const now = c.currentTime, name = mood < 1.3 ? 'day' : mood < 2.3 ? 'dusk' : 'night', q = take(name); if (mood > 0.8 && mood < 1.3) take('dusk'); if (mood > 1.8) { take('night'); take('party'); take('bye'); }
    if (q.bad && !deck) return false;
    if (prev && now > prev.end) prev = null;
    if (deck?.name !== name && !prev && q.buf) {
      const len = band[name][2], unit = deck ? deck.unit : 0, at = deck ? deck.at + Math.ceil((now + 0.15 - deck.at) / unit) * unit : now + 0.05; // 次の区切りの時刻
      if (deck) { hush(c, deck, at - 0.03, 0.28); prev = deck; prev.end = at + 2; }
      const g = c.createGain(), go = c.createGain(); g.gain.value = 0.55; go.gain.value = pace ? 1 : 0.0001; go.connect(g); g.connect(out); deck = { name, g, go, at, unit: len / band[name][3], list: [lift(c, q.buf[0], g, at, len)] }; if (q.buf[1]) deck.list.push(lift(c, q.buf[1], go, at, len));
    }
    for (const d of [prev, deck]) if (d) d.go.gain.setTargetAtTime(pace ? 1 : 0.0001, now, pace ? 0.35 : 0.7); return true;
  }
  function once(c, name, vol) { const q = band && takes[name]; if (!q?.buf) return false; const g = c.createGain(); g.gain.value = vol; g.connect(out); lift(c, q.buf[0], g, c.currentTime + 0.03); return true; }
  function brass(t, f, peak, d) { const g = env(t, 0.03, peak, d), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(700, t); l.frequency.linearRampToValueAtTime(2600, t + 0.06); l.connect(g).connect(out); for (const e of [-4, 5]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = e; const q = ac.createGain(); q.gain.value = 0.4; o.connect(q).connect(l); o.start(t); o.stop(t + d + 0.1); } }
  return {
    // シュッ: 蒸気が煙突から吹き出す。4回に1回を強くすると、機関車らしい拍になる
    chuff(power, strong, dark) { const c = ready(); if (!c) return; const t = c.currentTime, p = (strong ? 0.5 : 0.32) * (0.35 + power * 0.65); hiss(t, 'bandpass', dark ? 380 : 750, 0.7, 0.012, p, dark ? 0.26 : 0.15); hiss(t, 'highpass', 2600, 0.5, 0.008, p * 0.22, 0.09); tone(t, 'sine', 105, 55, 0.008, p * 0.5, 0.12); },
    // ガタン／ゴトン: 車輪がレールの継ぎ目を越える。重い低音と、鉄の短い響き
    joint(heavy, speed) { const c = ready(); if (!c) return; const t = c.currentTime, p = 0.24 + Math.min(1, speed / 5) * 0.24, k = heavy ? 1 : 0.7; tone(t, 'sine', heavy ? 92 : 118, 46, 0.004, p * k * 1.1, 0.13); hiss(t, 'lowpass', 420, 0.8, 0.003, p * k, 0.08); hiss(t, 'bandpass', heavy ? 1500 : 2050, 7, 0.002, p * 0.34, 0.07); },
    // ポーッ: 5つの管が同時に鳴る汽笛。押している間、鳴り続ける
    hornOn() {
      const c = ready(); if (!c || horn) return; const t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(), list = []; f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(2100, t + 0.16); f.Q.value = 0.6;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.05); g.gain.linearRampToValueAtTime(0.42, t + 0.2); f.connect(g).connect(out);
      const lfo = c.createOscillator(), dep = c.createGain(); lfo.frequency.value = 5.2; dep.gain.value = 5; lfo.connect(dep); lfo.start(t); list.push(lfo);
      [311, 370, 440, 523, 622].forEach((hz, i) => {
        for (const cents of [-5, 6]) { const o = c.createOscillator(), a = c.createGain(); o.type = 'triangle'; o.detune.setValueAtTime(cents - 150, t); o.detune.linearRampToValueAtTime(cents, t + 0.2); dep.connect(o.detune); o.frequency.value = hz; a.gain.value = [0.2, 0.17, 0.17, 0.13, 0.1][i]; o.connect(a).connect(f); o.start(t); list.push(o); }
        const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = hz * 2; b.Q.value = 14; a.gain.value = 0.32; s.connect(b).connect(a).connect(f); s.start(t); list.push(s);
      });
      const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = noise; s.loop = true; b.type = 'highpass'; b.frequency.value = 1800; a.gain.value = 0.035; s.connect(b).connect(a).connect(g); s.start(t); list.push(s);
      horn = { g, list, c };
    },
    hornOff() { if (!horn) return; const { g, list, c } = horn, t = c.currentTime; horn = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0.0001, t, 0.11); list.forEach((o) => { if (o.detune && o.frequency) o.detune.setTargetAtTime(-120, t, 0.18); o.stop(t + 0.7); }); },
    bell() { const c = ready(); if (!c) return; const t = c.currentTime; for (const [hz, p] of [[735, 0.16], [1190, 0.09], [1985, 0.05]]) tone(t, 'sine', hz, hz * 0.995, 0.003, p, 0.36); },
    squeal(speed) { const c = ready(); if (!c) return; const t = c.currentTime, p = Math.min(0.09, speed * 0.02); hiss(t, 'bandpass', 2700, 16, 0.05, p * 3, 0.4); tone(t, 'sine', 2350, 2050, 0.05, p * 0.35, 0.35); },
    // ぽすん: 席に座る。続けて乗るほど、音の高さが上がる
    plop(n) { const c = ready(); if (!c) return; const t = c.currentTime, f = 392 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][n % 8] / 12); tone(t, 'sine', 210, 90, 0.004, 0.6, 0.12); hiss(t, 'lowpass', 700, 0.6, 0.004, 0.25, 0.07); tone(t + 0.03, 'triangle', f, f * 1.01, 0.006, 0.3, 0.26); },
    // 声のかわり: 人は「わっ」、動物は鳴き声、物はコトン
    voice(kind, hi = 0) {
      const c = ready(); if (!c) return; const t = c.currentTime;
      const beast = { ひつじ: [430, 350, 11, 26, 0.45, 1100], うし: [150, 112, 5, 5, 0.95, 620], にわとり: [620, 1050, 17, 130, 0.38, 1700] }[kind]; // 高さの始まりと終わり、ふるえの速さと深さ、長さ、こもり方
      if (beast) { const [f0, f1, hz, deep, len, tone1] = beast, o = c.createOscillator(), a = c.createGain(), l = c.createOscillator(), d = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * (1 + hi * 0.06), t); o.frequency.linearRampToValueAtTime(f1, t + len); l.frequency.value = hz; d.gain.value = deep; l.connect(d).connect(o.frequency); f.type = 'bandpass'; f.frequency.value = tone1; f.Q.value = 1.1; a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(0.34, t + 0.05); a.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(f).connect(a).connect(out); o.start(t); l.start(t); o.stop(t + len + 0.05); l.stop(t + len + 0.05); }
      else if (['はこ', 'かぼちゃ', 'りんご', 'ケーキ', 'たまご'].includes(kind)) tone(t, 'triangle', 260, 180, 0.004, 0.35, 0.09);
      else { const f = { 帽子の子: 620, リボンの子: 700, おじいさん: 330, 麦わらの人: 480, ねこ: 820, くま: 250, うさぎ: 900, ペンギン: 560 }[kind] * (1 + hi * 0.12); tone(t, 'triangle', f, f * 1.45, 0.02, 0.28, 0.12); tone(t + 0.1, 'triangle', f * 1.45, f * 1.2, 0.02, 0.2, 0.12); }
    },
    splash() { const c = ready(); if (!c) return; const t = c.currentTime; hiss(t, 'lowpass', 900, 0.5, 0.03, 0.75, 0.6); hiss(t + 0.06, 'highpass', 2200, 0.5, 0.1, 0.22, 0.8); tone(t, 'sine', 120, 50, 0.01, 0.6, 0.25); }, // ザブーン
    // うしろで小さく鳴り続ける音楽。昼は明るく、夕方はゆっくり、夜は静かに。mood: 0=昼 〜 3=夜、pace: 走っている間は軽い拍子が入る
    music(mood, pace, on = true) {
      const c = ready(); if (!c) return; if (band && perform(c, mood, pace, on)) return; if (!tune || tune.c !== c) { const g = c.createGain(); g.gain.value = 0.0001; g.connect(out); tune = { c, g, n: 0, at: c.currentTime + 0.1 }; }
      tune.g.gain.setTargetAtTime(on ? 1.4 : 0.0001, c.currentTime, on ? 0.8 : 0.5); if (!on) { tune.off = true; return; } if (tune.off) { tune.off = false; tune.n = 0; tune.at = c.currentTime + 0.3; }
      if (tune.at < c.currentTime) tune.at = c.currentTime + 0.05; const half = 60 / (mood < 1.4 ? 108 : mood < 2.4 ? 94 : 76) / 2;
      while (tune.at < c.currentTime + 0.35) { beat(tune.at, tune.n, mood, pace, half); tune.at += half; tune.n = (tune.n + 1) % (SONG.length * 8); }
    },
    fanfare() { // おいわい: 短いファンファーレのあと、にぎやかな和音で結ぶ
      const c = ready(); if (!c || once(c, 'party', 1)) return; const t = c.currentTime + 0.05, b = 0.16; [[0, 67], [1, 67], [2, 67], [3, 72], [6, 76], [8, 79], [11, 76], [12, 79], [16, 84]].forEach(([k, m], i, l) => { const d = i === l.length - 1 ? 1.6 : 0.26; for (const [q, p] of [[0, 0.3], [-5, 0.15], [-12, 0.15]]) brass(t + k * b, hz(m + q), p, d); });
      const s = t + 24 * b; [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79]].forEach((ch, i) => ch.forEach((m) => { for (const k of [0, 1.5, 2]) if (i < 3 || !k) brass(s + (i * 4 + k) * b * 1.15, hz(m), 0.11, i < 3 ? 0.2 : 2.2); })); [79, 81, 83, 84, 86, 88, 91, 96].forEach((m, i) => tone(s + i * b * 0.9, 'triangle', hz(m), hz(m), 0.004, 0.14, 0.5)); for (let i = 0; i < 16; i++) hiss(s + i * b * 1.15, 'highpass', 5200, 0.6, 0.002, i % 4 ? 0.05 : 0.1, 0.07);
    },
    cheer() { const c = ready(); if (!c) return; const t = c.currentTime; for (let i = 0; i < 22; i++) hiss(t + Math.random() * 2.4, 'bandpass', 1100 + Math.random() * 1500, 1.2, 0.003, 0.1 + Math.random() * 0.08, 0.05); for (let i = 0; i < 5; i++) { const f = 420 + Math.random() * 380; tone(t + i * 0.16, 'triangle', f, f * 1.6, 0.06, 0.09, 0.35); } }, // 拍手と歓声
    rocket() { const c = ready(); if (!c) return; tone(c.currentTime, 'sine', 500, 1500, 0.08, 0.05, 0.5); }, // ヒュー
    boom(big) { const c = ready(); if (!c) return; const t = c.currentTime; tone(t, 'sine', 120, 38, 0.004, big ? 0.6 : 0.34, 0.4); hiss(t, 'lowpass', 700, 0.5, 0.004, big ? 0.5 : 0.28, 0.4); for (let i = 0; i < 9; i++) hiss(t + 0.15 + Math.random() * 0.6, 'highpass', 4200, 0.8, 0.002, 0.07, 0.03); }, // ドーン、パチパチ
    pop(hi = 1) { const c = ready(); if (!c) return; const t = c.currentTime; hiss(t, 'highpass', 1400, 0.6, 0.001, 0.7, 0.05); hiss(t, 'bandpass', 900 * hi, 1.2, 0.001, 0.8, 0.07); tone(t, 'triangle', 760 * hi, 190 * hi, 0.001, 0.4, 0.08); }, // パン: 風船が割れる。小さい風船ほど高い音
    farewell() { const c = ready(); if (!c || once(c, 'bye', 0.7)) return; const t = c.currentTime; [[0, 76], [0.6, 74], [1.2, 72], [1.8, 67], [2.9, 69], [3.5, 71], [4.1, 72]].forEach(([d, m], i) => { tone(t + d, 'sine', hz(m), hz(m), 0.02, 0.16, i === 6 ? 2.4 : 0.9); tone(t + d, 'sine', hz(m - 12), hz(m - 12), 0.03, 0.1, i === 6 ? 2.4 : 0.9); }); }, // おしまいの音
    meet() { const c = ready(); if (!c) return; const t = c.currentTime; for (const [d, l] of [[0, 0.16], [0.24, 0.42]]) for (const f of [466, 587]) tone(t + d, 'triangle', f, f * 0.985, 0.03, 0.13, l); }, // 対向列車のあいさつ
    pass() { const c = ready(); if (!c) return; const t = c.currentTime; hiss(t, 'bandpass', 620, 0.6, 0.18, 0.34, 0.95); hiss(t + 0.1, 'lowpass', 260, 0.6, 0.15, 0.4, 0.9); for (let i = 0; i < 7; i++) hiss(t + 0.1 + i * 0.15, 'lowpass', 480, 0.9, 0.003, 0.2, 0.06); }, // すれ違う音
    plane() { const c = ready(); if (!c) return; const t = c.currentTime, g = env(t, 2.2, 0.035, 2.8), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.connect(g).connect(out); for (const hzz of [92, 96]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hzz * 1.08, t); o.frequency.linearRampToValueAtTime(hzz * 0.9, t + 5); o.connect(f); o.start(t); o.stop(t + 5.1); } }, // 飛行機
    shutter() { const c = ready(); if (!c) return; const t = c.currentTime; for (const d of [0, 0.09]) { hiss(t + d, 'highpass', 3200, 0.7, 0.002, 0.5, 0.035); tone(t + d, 'square', 900, 300, 0.002, 0.08, 0.03); } }, // カシャッ
    lullaby() { const c = ready(); if (!c) return; const t = c.currentTime; [659, 523, 587, 392, 392, 587, 659, 523].forEach((hz, i) => { tone(t + 0.2 + i * 0.42, 'sine', hz, hz, 0.02, 0.2, i % 4 === 3 ? 0.9 : 0.55); tone(t + 0.2 + i * 0.42, 'sine', hz * 2, hz * 2, 0.01, 0.05, 0.4); }); }, // おやすみの音
    knock(n) { const c = ready(); if (!c) return; const t = c.currentTime; tone(t, 'triangle', 240 + n * 45, 90, 0.003, 0.7, 0.13); hiss(t, 'bandpass', 900, 1.5, 0.002, 0.5, 0.08); }, // 岩や木が転がる
    steam() { const c = ready(); if (c) hiss(c.currentTime, 'highpass', 1700, 0.5, 0.08, 0.13, 0.9); }, // 止まったときの、プシュー
    clank() { const c = ready(); if (!c) return; const t = c.currentTime; tone(t, 'sine', 150, 60, 0.003, 0.9, 0.14); for (const [hz, p] of [[1130, 0.2], [1730, 0.15], [2610, 0.08]]) tone(t, 'sine', hz, hz * 0.98, 0.002, p, 0.2); hiss(t, 'bandpass', 1900, 2, 0.002, 0.7, 0.06); hiss(t + 0.07, 'bandpass', 1500, 3, 0.002, 0.16, 0.05); },
  };
}
