/* ========== KIT: 共通の土台。原則さわらない ========== */
const KIT = (() => {
  const cv = document.getElementById('c'), g = cv.getContext('2d');
  const memo = document.getElementById('memo');
  const k = { g, w: 0, h: 0, idle: 0, feedback: 0, paused: false, sparks: [] };
  k.minTarget = TUNING.age <= 5 ? 126 : TUNING.age <= 8 ? 95 : 63;
  k.log = { opened: performance.now(), firstHit: null, hits: 0, misses: 0, finished: 0, replays: 0 };
  let ac = null, last = 0, adult = null;

  k.sound = (freq = 440, dur = 0.18, type = 'sine', slide = 1) => {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime, o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(TUNING.volume, t + 0.01);
    a.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(a).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  };
  k.ctx = () => (ac && ac.state === 'running' ? ac : null); // 連結などの凝った音を作るための窓口
  // 触った場所に出る反応。必ず見える形にし、数を数える
  k.react = (x, y, color = '#c9b48a', n = 5) => {
    k.feedback++;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 160;
      k.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, color });
    }
    if (k.sparks.length > 200) k.sparks.splice(0, k.sparks.length - 200);
  };
  k.circle = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    k.w = window.innerWidth; k.h = window.innerHeight;
    cv.width = k.w * dpr; cv.height = k.h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = getComputedStyle(document.getElementById('safe')), e = ['Left', 'Top', 'Right', 'Bottom'].map((s) => Math.max(10, parseFloat(c['padding' + s]) || 0)); k.pad = { l: e[0], t: e[1], r: e[2], b: e[3] }; // 切り欠きと、ホームへ戻る操作の分を空ける
    GAME.layout();
  }
  function showMemo() {
    const l = k.log, s = l.firstHit === null ? 'まだ' : ((l.firstHit - l.opened) / 1000).toFixed(1) + '秒';
    memo.textContent = `観察メモ（送信も保存もしません）\n最初に正しく触るまで: ${s}\n正しく触った: ${l.hits}回\n外れた: ${l.misses}回\n最後まで遊んだ: ${l.finished}回\nもう一度始めた: ${l.replays}回\n（この枠を触ると閉じます）`;
    memo.hidden = false;
  }
  memo.addEventListener('pointerdown', () => { memo.hidden = true; });

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (C) ac = new C(); }
    if (ac && ac.state !== 'running') ac.resume().catch(() => {});
    if (k.paused) return;
    k.idle = 0;
    if (e.clientX < 44 && e.clientY < 44) adult = setTimeout(showMemo, 1500); // 左上の長押し
    if (GAME.down(e.clientX, e.clientY, e.pointerId)) { k.log.hits++; k.log.firstHit ??= performance.now(); }
    else { k.log.misses++; k.react(e.clientX, e.clientY); k.sound(220, 0.08); }
  });
  cv.addEventListener('pointermove', (e) => { if (!k.paused) GAME.move(e.clientX, e.clientY, e.pointerId); });
  for (const t of ['pointerup', 'pointercancel']) cv.addEventListener(t, (e) => { clearTimeout(adult); GAME.up(e.clientX, e.clientY, e.pointerId, t === 'pointercancel'); });
  for (const t of ['contextmenu', 'dblclick', 'gesturestart', 'selectstart']) document.addEventListener(t, (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  document.addEventListener('visibilitychange', () => {
    k.paused = document.hidden;
    clearTimeout(adult);
    if (ac) (k.paused ? ac.suspend() : ac.resume()).catch(() => {});
    last = 0;
  });

  function frame(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0; last = now;
    if (!k.paused) {
      k.idle += dt;
      GAME.update(dt);
      g.clearRect(0, 0, k.w, k.h);
      GAME.draw();
      k.sparks = k.sparks.filter((p) => (p.t += dt) < 0.5);
      for (const p of k.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; k.circle(p.x, p.y, 7 * (1 - p.t * 2), p.color); }
      k.circle(14, 14, 3, '#fff3');
    }
    requestAnimationFrame(frame);
  }
  k.start = () => { window.addEventListener('resize', resize); resize(); requestAnimationFrame(frame); };
  return k;
})();

