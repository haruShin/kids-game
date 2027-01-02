/* ========== GAME: 試作 c「詰めて運ぶ」 ========== */
const GAME = (() => {
  const { W, H, CARGO } = RULES, { INK, DIM, GOLD, BAD, text, box, inside, mid } = UI, g = KIT.g, rnd = Math.random;
  const TINT = { barrel: '#b5713c', safe: '#8d94b8', crate: '#d3a463', fridge: '#cfe3ea', glass: '#7fd4e8', bike: '#e0705c', steel: '#6f7896', piano: '#7b6bb5', cotton: '#f4ecd8', sofa: '#5fa67a' };
  let phase, leg, purse, cargo, load, dir, force, quota, drag, result, clock, speed, L = {}, t = 0, shift = 0, press = 0, tilt = 0, vt = 0, flying = [], pops = [], plan = null, said = '', earned = 0, note = '';
  function begin() { leg = 0; purse = TUNING.purse; earned = 0; next(); }
  function next() {
    cargo = RULES.cargo(rnd); load = []; dir = rnd() < 0.5 ? 1 : -1; force = TUNING.curve[leg]; drag = plan = result = null; flying = []; said = ''; phase = 'plan';
    quota = Math.round(RULES.solve([], cargo, dir, force, TUNING.limit, rnd, 300).v * TUNING.quota[leg]);
  }
  const on = (n) => load.some((p) => p.n === n), worth = () => { const bad = RULES.broken(load); return load.reduce((s, p) => s + (bad.includes(p) ? 0 : CARGO[p.id].value), 0); };

  /* --- 並べる場所 --- */
  function layout() {
    const { w, h, pad } = KIT, low = h < 480, fh = h - pad.t - pad.b, hud = low ? 62 : 104, btn = 64, info = 28;
    const sh = low ? Math.min(118, (fh - hud - btn - 16) / 2) : Math.min(120, Math.max(80, fh * 0.13)), side = low ? Math.min(w * 0.5, 470) : Math.min(w - pad.l - pad.r, 560);
    const roomW = low ? w - pad.l - pad.r - side - 20 : side, roomH = low ? fh - hud - info - 30 : fh - hud - info - sh * 2 - btn - 46;
    const c = Math.floor(Math.min(roomH / (H + 0.5), (roomW - 40) / W, 96)), cx = low ? pad.l + roomW / 2 : w / 2, floor = pad.t + hud + Math.max((roomH - c * H) / 2, c * 0.3) + c * H;
    const px = low ? w - pad.r - side : (w - side) / 2, py = low ? pad.t + hud : h - pad.b - btn - 10 - sh * 2;
    L = { c, cx, floor, left: cx - (c * W) / 2, info: floor + 40 + info / 2, low, bin: { x: cx - (c * W) / 2, y: floor - c * H, w: c * W, h: c * H }, slots: cargo.map((_, i) => ({ x: px + (i % 4) * (side / 4), y: py + (i >> 2) * sh, w: side / 4, h: sh })), go: low ? { x: px + 4, y: h - pad.b - btn, w: side - 8, h: btn } : { x: (w - Math.min(360, w - 40)) / 2, y: h - pad.b - btn, w: Math.min(360, w - 40), h: btn } };
  }

  /* --- 積む --- */
  function aim() { // 指の位置から、落ちる列を決める。少しはみ出しても、いちばん近い列にそろえる
    if (!drag?.on) return null; const c = RULES.cells(drag.id, drag.rot), k = RULES.wide(c), b = L.bin;
    if (drag.x < b.x - 50 || drag.x > b.x + b.w + 50 || drag.y < b.y - 90 || drag.y > L.floor + 50) return null;
    const col = Math.max(0, Math.min(W - k, Math.round((drag.x - L.left) / L.c - k / 2))), y = RULES.drop(load, c, col); return { col, y, c };
  }
  const slot = (x, y) => L.slots.findIndex((r) => inside(r, x, y));
  function targets() {
    if (phase === 'end') return [{ id: 'もう一度', ...L.go }]; if (phase !== 'plan') return [];
    return [{ id: '荷台', ...L.bin }, ...cargo.map((c, i) => ({ id: `荷物${i + 1}`, ...L.slots[i] })).filter((_, i) => !on(i)), { id: '発車', ...L.go }];
  }
  function down(x, y, id) {
    if (phase === 'ride' || phase === 'tally') { speed = 2.5; KIT.react(x, y, DIM); return true; }
    if (phase === 'end') { if (clock < 0.7 || !inside(L.go, x, y)) return false; press = 1; KIT.log.replays++; KIT.react(x, y, GOLD, 12); SOUND.clank(); begin(); return true; }
    if (drag) return false;
    if (inside(L.go, x, y)) { press = 1; KIT.react(x, y, '#8ff0b0', 14); ride(); return true; }
    const i = slot(x, y);
    if (i >= 0 && !on(i)) { drag = { pid: id, id: cargo[i].id, rot: cargo[i].rot, n: i, x, y, x0: x, y0: y }; KIT.react(x, y, INK, 6); SOUND.lift(); return true; }
    if (inside(L.bin, x, y, 12)) { // 積んだ荷物をつかむ
      const a = Math.floor((x - L.left) / L.c), b = Math.floor((L.floor - y) / L.c), p = load.find((q) => q.c.some(([m, n]) => m === a && n === b)); if (!p) return false;
      drag = { pid: id, id: p.id, rot: p.rot, n: p.n, x, y, x0: x, y0: y, from: p }; KIT.react(x, y, INK, 6); SOUND.lift(); return true;
    }
    return false;
  }
  function move(x, y, id) { if (drag?.pid !== id) return; drag.x = x; drag.y = y; if (!drag.on && Math.hypot(x - drag.x0, y - drag.y0) > 9) { drag.on = true; if (drag.from) { load = RULES.settle(load.filter((p) => p !== drag.from)); plan = null; } } }
  function up(x, y, id, cancel) {
    if (drag?.pid !== id) return; const d = drag, a = aim(); drag = null; if (cancel) return;
    if (!d.from && !a && inside(L.slots[d.n], x, y, 24)) { cargo[d.n].rot = (cargo[d.n].rot + 1) % 4; KIT.react(x, y, INK, 4); SOUND.back(); return; } // その場で離したら、向きを変える
    if (!d.on) return; if (!a || a.y < 0) { SOUND.back(); return; }
    load = RULES.put(load, d.id, d.rot, a.col, d.n); const m = CARGO[d.id].mass; SOUND.thud(m); vt += (a.col + RULES.wide(a.c) / 2 - W / 2) * m * 0.02; KIT.react(L.left + (a.col + RULES.wide(a.c) / 2) * L.c, L.floor - a.y * L.c, GOLD, 4 + m);
    const p = load.at(-1); p.fall = 1; if (RULES.broken(load).length) { SOUND.crash(); pops.push({ x: L.cx, y: L.bin.y + L.c, s: 'ガラスが割れる積み方', t: -0.5, color: BAD, size: 17 }); }
  }
  function ride() { phase = 'ride'; speed = 1; clock = TUNING.ride; drag = null; result = RULES.run(load, dir, force, TUNING.limit); result.gone = 0; SOUND.clank(); }
  function tally() {
    phase = 'tally'; clock = TUNING.tally; purse += result.total - quota; earned += result.total; const k = Math.round((result.lean / TUNING.limit) * 100);
    note = result.fell.length ? `荷崩れ：傾き ${k}%（${RULES.weight(load).x * dir > force * RULES.weight(load).y * 0.5 ? '重い物が外側に寄っている' : '重い物が高い所にある'}）` : result.bad.length ? 'ガラスは、上に載せると割れる' : load.length ? `傾き ${Math.max(0, k)}%（100%をこえると荷崩れ）` : '';
    said = result.total >= quota ? `目標より ${result.total - quota} 多い` : `${quota - result.total} 足りない。貯金から払う`; (result.total >= quota ? SOUND.pass : SOUND.stop)();
  }
  function settle() { if (purse < 0 || leg + 1 >= TUNING.legs) { result.win = purse >= 0; if (result.win) leg++; phase = 'end'; clock = 0; KIT.log.finished++; } else { leg++; next(); } }

  /* --- 進める --- */
  function update(dt) {
    t += dt; press = Math.max(0, press - dt * 6); for (const p of load) p.fall = Math.max(0, (p.fall ?? 0) - dt * 6);
    for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 1); for (const f of flying) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 900 * dt; f.a += f.va * dt; } flying = flying.filter((f) => f.y < KIT.h + 200);
    const rush = phase === 'ride' || phase === 'tally'; let goal = RULES.weight(load).x * 0.11; // 積んだ重さで、ばねが沈む
    if (phase === 'ride') { const u = 1 - clock / TUNING.ride, k = Math.sin(Math.min(1, u * 1.3) * Math.PI); goal = (dir * Math.min(1.25, result.lean / TUNING.limit) * 0.2) * Math.max(0, k) + goal * (1 - k); }
    vt += (goal - tilt) * 120 * dt - vt * 9 * dt; tilt += vt * dt; shift += dt * (rush ? 300 : 0);
    if (phase === 'end') { clock += dt; return; } if (!rush) return; const was = clock; clock -= dt * speed;
    if (phase === 'ride') {
      if (Math.floor(was * 4) !== Math.floor(clock * 4)) SOUND.joint(); if (was > TUNING.ride * 0.8 && clock <= TUNING.ride * 0.8 && result.lean > TUNING.limit * 0.6) SOUND.creak();
      const due = Math.ceil(Math.max(0, 1 - clock / TUNING.ride - 0.38) * 8);
      while (result.gone < Math.min(due, result.fell.length)) { const p = result.fell[result.gone++], a = Math.min(...p.c.map((q) => q[0])), b = Math.max(...p.c.map((q) => q[1])); load = load.filter((q) => q.n !== p.n); flying.push({ p, x: L.left + a * L.c, y: L.floor - (b + 1) * L.c, vx: dir * 210, vy: -260, a: 0, va: dir * 3 }); SOUND.crash(); KIT.react(L.cx + (dir * L.c * W) / 2, L.floor - b * L.c, BAD, 12); }
    }
    if (clock <= 0) (phase === 'ride' ? tally : settle)();
  }

  /* --- 描く --- */
  function piece(id, c, x, y, s, alpha = 1) { // c のマスを、(x, y) を左下として描く
    const has = (a, b) => c.some((q) => q[0] === a && q[1] === b); g.save(); g.globalAlpha *= alpha; g.fillStyle = TINT[id]; const m = 1.5;
    for (const [a, b] of c) { const X = x + a * s, Y = y - (b + 1) * s, l = has(a - 1, b) ? 0 : m, r = has(a + 1, b) ? 0 : m, u = has(a, b + 1) ? 0 : m, d = has(a, b - 1) ? 0 : m; g.fillRect(X + l, Y + u, s - l - r + (r ? 0 : 0.5), s - u - d + (d ? 0 : 0.5)); if (u) { g.fillStyle = '#ffffff40'; g.fillRect(X + l, Y + u, s - l - r, Math.max(2, s * 0.1)); g.fillStyle = TINT[id]; } }
    const [fa, fb] = [...c].sort((p, q) => q[1] - p[1] || p[0] - q[0])[0], dark = ['cotton', 'fridge', 'crate', 'glass'].includes(id) ? '#1b2040' : '#fff';
    if (s > 30) text(String(CARGO[id].mass), x + (fa + 0.5) * s, y - (fb + 0.5) * s, s * 0.36, dark, 'center', true); g.restore(); // 数字は重さ
  }
  function wagon() {
    const { c, left, floor, cx } = L; g.save(); g.translate(cx, floor + 24); g.rotate(tilt); g.translate(-cx, -floor - 24);
    box(left - 8, floor, c * W + 16, 14, 4, '#8b6b4a'); box(left - 9, floor - c * H, 6, c * H + 4, 3, '#8b6b4a'); box(left + c * W + 3, floor - c * H, 6, c * H + 4, 3, '#8b6b4a');
    if (phase === 'plan') { g.strokeStyle = '#ffffff14'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < W; i++) { g.moveTo(left + i * c, floor); g.lineTo(left + i * c, floor - c * H); } for (let i = 1; i <= H; i++) { g.moveTo(left, floor - i * c); g.lineTo(left + c * W, floor - i * c); } g.stroke(); }
    const bad = RULES.broken(load), a = aim();
    for (const p of load) if (p !== drag?.from || !drag.on) { piece(p.id, p.c, left, floor - (p.fall ?? 0) * c * 0.35, c); if (bad.includes(p)) for (const [m, n] of p.c) text('×', left + (m + 0.5) * c, floor - (n + 0.5) * c, c * 0.7, '#d0402b', 'center', true); }
    if (a) { if (a.y >= 0) { const q = a.c.map(([m, n]) => [m + a.col, n + a.y]); piece(drag.id, q, left, floor, c, 0.4); for (const [m, n] of q) { g.strokeStyle = GOLD; g.lineWidth = 2; g.strokeRect(left + m * c + 2, floor - (n + 1) * c + 2, c - 4, c - 4); } } else box(left, floor - c * H, c * W, c * H, 4, '#ff8f7022', BAD); }
    if (load.length) { const q = RULES.weight(load), x = cx + q.x * c, y = floor - q.y * c; KIT.circle(x, y, 9, '#131a33'); KIT.circle(x, y, 6.5, GOLD); g.strokeStyle = '#ffc85788'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, floor + 12); g.stroke(); }
    g.restore();
    for (const q of [-1, 1]) { KIT.circle(cx + q * c * W * 0.3, floor + 27, 12, '#0b0e1f'); KIT.circle(cx + q * c * W * 0.3, floor + 27, 6, '#8a90ac'); } g.fillStyle = '#4a5078'; g.fillRect(L.low ? left - 30 : 0, floor + 38, L.low ? c * W + 60 : KIT.w, 3);
  }
  function hud() {
    const { w, pad } = KIT, x = Math.max(pad.l + 10, w / 2 - 330), r = w - x, y = pad.t + 15, now = phase === 'plan' ? worth() : phase === 'ride' ? load.reduce((s, p) => s + CARGO[p.id].value, 0) : result.total;
    text(`${Math.min(leg + 1, TUNING.legs)}区間目`, x + 8, y, 18, INK, 'left', true); text(`/ ${TUNING.legs}`, x + 86, y + 1, 14, DIM); text(`貯金 ${purse}`, r, y, 16, purse < 0 ? BAD : INK, 'right', true);
    const by = y + 16, k = Math.min(1, now / quota); box(x, by, r - x, 22, 11, '#0007'); if (k > 0.02) box(x, by, Math.max(22, (r - x) * k), 22, 11, now >= quota ? '#4fc07e' : '#d99a3a'); text(`売上 ${now} / 目標 ${quota}`, w / 2, by + 11.5, 15, '#fff', 'center', true);
    // 次のカーブ。荷物が振られる向きと、きつさ
    const ay = L.low ? L.bin.y - 4 : by + 46, ax = L.low ? L.cx : w / 2, n = Math.round(force * 6), m = L.low ? -10 : 0; if (phase === 'end') return;
    const s = `カーブで荷物が${dir > 0 ? '右' : '左'}へ振られる`; if (!L.low) { text(s, ax, ay, 15, INK, 'center', true); for (let i = 0; i < 5; i++) { g.fillStyle = i < n ? '#9fe3ff' : '#ffffff22'; const X = ax + (i - 2) * 24, d = dir * 6; g.beginPath(); g.moveTo(X - d, ay + 14); g.lineTo(X + d, ay + 21); g.lineTo(X - d, ay + 28); g.fill(); } }
    else { text(s, L.slots[0].x - 14, by + 36, 13, INK, 'right', true); for (let i = 0; i < 5; i++) { g.fillStyle = i < n ? '#9fe3ff' : '#ffffff22'; const X = L.bin.x - 34 + (dir > 0 ? L.bin.w + 64 : 0), d = dir * 6, Y = L.bin.y + 30 + i * 20; g.beginPath(); g.moveTo(X - d, Y); g.lineTo(X + d, Y + 7); g.lineTo(X - d, Y + 14); g.fill(); } }
  }
  function draw() {
    UI.night(shift, L.floor + 36); hud(); wagon(); g.globalAlpha = 1;
    for (const f of flying) { g.save(); g.translate(f.x, f.y); g.rotate(f.a); const a = Math.min(...f.p.c.map((q) => q[0])), b = Math.min(...f.p.c.map((q) => q[1])); piece(f.p.id, f.p.c.map(([m, n]) => [m - a, n - b]), 0, L.c, L.c); g.restore(); }
    const msg = phase === 'tally' ? said : phase === 'plan' ? (drag?.on ? '' : load.length ? '黄色い点が重心。低く、振られる側と反対へ' : '荷物を荷台へ運ぶ。たたくと向きが変わる') : ''; if (msg) text(msg, L.cx, L.info + (L.low ? 2 : 0), L.low ? 13 : 15, phase === 'tally' ? (result.total >= quota ? '#8ff0b0' : BAD) : INK, 'center', phase === 'tally', L.low ? L.slots[0].x - 20 : KIT.w - 20);
    if (phase === 'end') { ending(); return; }
    cargo.forEach((o, i) => {
      const r = L.slots[i], c = RULES.cells(o.id, o.rot), k = RULES.wide(c), q = Math.max(...c.map((p) => p[1])) + 1, gone = on(i) || (drag?.on && drag.n === i); g.globalAlpha = phase === 'plan' ? 1 : 0.3;
      box(r.x + 3, r.y + 3, r.w - 6, r.h - 6, 12, gone ? '#ffffff0a' : '#262d57', '#4a5390', 1.2); if (gone) return;
      const s = Math.min((r.w - 18) / 4, (r.h - 42) / 3, 24), sway = phase === 'plan' && !load.length && KIT.idle > TUNING.hintAfter ? Math.sin(t * 9 + i) * 2 : 0;
      piece(o.id, c, r.x + r.w / 2 - (k * s) / 2 + sway, r.y + 8 + (r.h - 42) / 2 + (q * s) / 2, s); text(CARGO[o.id].name, r.x + r.w / 2, r.y + r.h - 27, 12, INK, 'center', true); text(`${CARGO[o.id].value}`, r.x + r.w / 2 - 4, r.y + r.h - 12, 13, GOLD, 'right', true); text(`重${CARGO[o.id].mass}`, r.x + r.w / 2 + 4, r.y + r.h - 12, 12, DIM);
    }); g.globalAlpha = 1;
    if (phase === 'plan') UI.button(L.go, '発車', load.length ? '' : '何も積まずに', load.length ? UI.GO : '#566089', press); else text(phase === 'tally' ? note : '触ると早送り', L.go.x + L.go.w / 2, L.go.y + L.go.h / 2, 14, phase === 'tally' ? INK : DIM, 'center', false, L.low ? L.go.w : KIT.w - 20);
    if (drag?.on) { const c = RULES.cells(drag.id, drag.rot), k = RULES.wide(c); piece(drag.id, c, drag.x - (k * L.c) / 2, drag.y - TUNING.lift + L.c, L.c, 0.92); }
    for (const p of pops) { g.globalAlpha = Math.min(1, (1 - Math.max(0, p.t)) * 3); text(p.s, p.x, p.y - Math.max(0, p.t) * 20, p.size ?? 22, p.color, 'center', true); } g.globalAlpha = 1;
  }
  function ending() {
    const a = L.slots[0], b = L.slots[7], x = a.x + 4, y = a.y, w = b.x + b.w - a.x - 8, h = b.y + b.h - y - 6, cx = x + w / 2, s = h / 5; box(x, y, w, h, 16, '#262d57', '#4a5390', 1.5);
    text(result.win ? '終着駅まで運びきった' : `${leg + 1}区間目で、今夜の運行は終わり`, cx, y + s, 19, result.win ? '#8ff0b0' : INK, 'center', true, w - 20); text(result.win ? `残った貯金 ${purse}` : `貯金が ${-purse} 足りなかった`, cx, y + s * 2, 17, GOLD, 'center', true); text(note, cx, y + s * 3, 13, INK, 'center', false, w - 20); text(`売上の合計 ${earned}`, cx, y + s * 4, 14, DIM, 'center');
    UI.button(L.go, 'もう一度', '', UI.GO, press);
  }

  /* --- 自動検査が使う、次の操作。たくさん試して、いちばん良かった積み方の続きを返す --- */
  function hint() {
    if (phase === 'end') return { type: 'tap', ...mid(L.go) }; if (phase !== 'plan' || drag) return null;
    const same = plan && load.every((p, i) => plan[i]?.n === p.n && String(plan[i].c) === String(p.c));
    if (!same) { const rest = cargo.filter((c) => !on(c.n)), s = RULES.solve(load, rest, dir, force, TUNING.limit, rnd, 120, 0.8); plan = s.v > RULES.run(load, dir, force, TUNING.limit).total ? s.load : [...load]; }
    const p = plan[load.length]; if (!p) return { type: 'tap', ...mid(L.go) };
    const r = mid(L.slots[p.n]); if (String(RULES.cells(p.id, cargo[p.n].rot)) !== String(RULES.cells(p.id, p.rot))) return { type: 'tap', ...r };
    const a = Math.min(...p.c.map((q) => q[0])), b = Math.max(...p.c.map((q) => q[0])) + 1; return { type: 'drag', from: r, to: { x: L.left + ((a + b) / 2) * L.c, y: L.floor - (L.c * H) / 2 } };
  }
  begin();
  return { layout, down, move, up, update, draw, targets, hint, state: () => ({ scene: phase === 'end' ? 'end' : 'play', round: leg, feedback: KIT.feedback, paused: KIT.paused, replays: KIT.log.replays }) };
})();
