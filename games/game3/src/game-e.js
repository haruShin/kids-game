/* ========== GAME: 試作 e「詰めて運び、貯金で貨車を改良する」 ========== */
const GAME = (() => {
  const { W, tall, CARGO, GEAR, value, edge } = RULES, { INK, DIM, GOLD, BAD, text, box, inside, mid } = UI, g = KIT.g, rnd = Math.random;
  const TINT = { barrel: '#b5713c', safe: '#8d94b8', crate: '#d3a463', fridge: '#cfe3ea', glass: '#7fd4e8', bike: '#e0705c', steel: '#6f7896', piano: '#7b6bb5', cotton: '#f4ecd8', sofa: '#5fa67a' };
  let phase, leg, purse, cargo, load, dir, force, quota, drag, result, clock, speed, L = {}, t = 0, shift = 0, press = 0, tilt = 0, vt = 0, flying = [], pops = [], plan = null, said = '', earned = 0, note = '', demo = 0, nudge = 0, gear = [], shelf = [], want = -1, played = 0;
  const cap = () => (force ? TUNING.limit : Infinity); // まっすぐな区間では、崩れない
  function begin() { leg = TUNING.from ?? 0; purse = TUNING.purse; earned = played = 0; gear = [...(TUNING.gear ?? [])]; next(); } // from と gear は、後半だけを検査するときに使う
  function next() {
    const set = TUNING.first[leg]; cargo = set ? set.map((id, n) => ({ id, rot: 0, n })) : RULES.cargo(rnd); load = []; demo = 0; dir = rnd() < 0.5 ? 1 : -1; force = TUNING.curve[leg]; drag = plan = result = null; flying = []; said = ''; phase = 'plan'; RULES.equip([]); // 目標は、改良なしの貨車で決める。改良した分だけ、楽になる
    quota = Math.round(RULES.solve([], cargo, dir, force, cap(), rnd, 300).v * TUNING.quota[leg]); RULES.equip(gear); want = -1;
    if (leg >= TUNING.shop) { phase = 'shop'; const pool = Object.keys(GEAR).filter((i) => !gear.includes(i)); shelf = []; while (shelf.length < 3) shelf.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]); }
    if (KIT.w) layout();
  }
  const on = (n) => load.some((p) => p.n === n), worth = () => { const bad = RULES.broken(load); return load.reduce((s, p) => s + (bad.includes(p) ? 0 : value(p.id)), 0); };

  /* --- 並べる場所 --- */
  function layout() {
    const { w, h, pad } = KIT, low = h < 480, fh = h - pad.t - pad.b, hud = low ? 62 : 104, btn = 64, info = 28;
    const sh = low ? Math.min(118, (fh - hud - btn - 16) / 2) : Math.min(120, Math.max(80, fh * 0.13)), side = low ? Math.min(w * 0.5, 470) : Math.min(w - pad.l - pad.r, 560);
    const roomW = low ? w - pad.l - pad.r - side - 20 : side, roomH = low ? fh - hud - info - 30 : fh - hud - info - sh * 2 - btn - 46;
    const c = Math.floor(Math.min(roomH / (tall() + 0.5), (roomW - 40) / W, 96)), cx = low ? pad.l + roomW / 2 : w / 2, floor = pad.t + hud + Math.max((roomH - c * tall()) / 2, c * 0.3) + c * tall();
    const px = low ? w - pad.r - side : (w - side) / 2, py = low ? pad.t + hud : h - pad.b - btn - 10 - sh * 2;
    L = { c, cx, floor, left: cx - (c * W) / 2, info: floor + 40 + info / 2, low, bin: { x: cx - (c * W) / 2, y: floor - c * tall(), w: c * W, h: c * tall() }, area: { x: px, y: py, w: side, h: sh * 2 }, slots: place(px, py, side, sh), go: low ? { x: px + 4, y: h - pad.b - btn, w: side - 8, h: btn } : { x: (w - Math.min(360, w - 40)) / 2, y: h - pad.b - btn, w: Math.min(360, w - 40), h: btn } };
  }

  function place(px, py, side, sh) { // 荷物の数に合わせて、1段か2段に並べる
    const n = cargo.length, top = n > 4 ? Math.ceil(n / 2) : n, w = Math.min(side / top, side / 3);
    return cargo.map((_, i) => { const row = i < top ? 0 : 1, k = row ? n - top : top, c = row ? i - top : i; return { x: px + (side - k * w) / 2 + c * w, y: py + row * sh + (n > 4 ? 0 : sh / 2), w, h: sh }; });
  }

  /* --- 改良を買う --- */
  const cards = () => { const { x, y, w, h } = L.area; return [0, 1, 2].map((i) => ({ x: x + (i * w) / 3 + 3, y, w: w / 3 - 6, h: h - 6 })); };
  function shop(x, y) {
    const i = cards().findIndex((r) => inside(r, x, y));
    if (i >= 0) { const ok = GEAR[shelf[i]].price <= purse; want = ok && want !== i ? i : -1; nudge = ok ? 0 : 1; KIT.react(x, y, ok ? GOLD : DIM, 8); (ok ? SOUND.lift : SOUND.back)(); return true; }
    if (!inside(L.go, x, y)) return false; press = 1;
    if (want >= 0) { const id = shelf[want]; purse -= GEAR[id].price; gear.push(id); RULES.equip(gear); SOUND.clank(1.2); SOUND.boost(6); KIT.react(L.cx, L.floor, GOLD, 24); pops.push({ x: L.cx, y: L.floor - L.c * 1.5, s: GEAR[id].name, t: -0.4, color: GOLD, size: 24 }); vt += 0.4; } else { KIT.react(x, y, DIM, 8); SOUND.clank(0.6); }
    want = -1; nudge = 0; phase = 'plan'; layout(); return true;
  }

  /* --- 積む --- */
  function aim() { // 指の位置から、落ちる列を決める。少しはみ出しても、いちばん近い列にそろえる
    if (!drag?.on) return null; const c = RULES.cells(drag.id, drag.rot), k = RULES.wide(c), b = L.bin;
    if (drag.x < b.x - 50 || drag.x > b.x + b.w + 50 || drag.y < b.y - 90 || drag.y > L.floor + 50) return null;
    const col = Math.max(0, Math.min(W - k, Math.round((drag.x - L.left) / L.c - k / 2))), y = RULES.drop(load, c, col); return { col, y, c };
  }
  const slot = (x, y) => L.slots.findIndex((r) => inside(r, x, y));
  function targets() {
    if (phase === 'end') return [{ id: 'もう一度', ...L.go }]; if (phase === 'shop') return [...cards().map((r, i) => ({ id: `改良${i + 1}`, ...r })), { id: '次へ', ...L.go }]; if (phase !== 'plan') return [];
    return [{ id: '荷台', ...L.bin }, ...cargo.map((c, i) => ({ id: `荷物${i + 1}`, ...L.slots[i] })).filter((_, i) => !on(i)), { id: '発車', ...L.go }];
  }
  function down(x, y, id) {
    if (phase === 'ride' || phase === 'tally') { speed = 2.5; KIT.react(x, y, DIM); return true; }
    if (phase === 'end') { if (clock < 0.7 || !inside(L.go, x, y)) return false; press = 1; KIT.log.replays++; KIT.react(x, y, GOLD, 12); SOUND.clank(); begin(); return true; }
    if (phase === 'shop') return shop(x, y);
    if (drag) return false;
    if (inside(L.go, x, y)) { press = 1; if (!load.length) { nudge = 1; KIT.react(x, y, DIM, 6); SOUND.back(); return true; } KIT.react(x, y, '#8ff0b0', 14); ride(); return true; }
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
  function ride() { phase = 'ride'; speed = 1; clock = TUNING.ride; drag = null; result = RULES.run(load, dir, force, cap()); result.gone = 0; result.before = load; SOUND.clank(); }
  function tally() {
    phase = 'tally'; clock = result.fell.length || result.bad.length ? TUNING.study : TUNING.tally; purse += result.total - quota; earned += result.total; const k = Math.round((result.lean / edge(TUNING.limit)) * 100);
    note = result.kept && !result.fell.length ? '落下よけが、荷物を1つ守った' : result.fell.length ? (RULES.weight(result.before).x * dir > force * RULES.weight(result.before).y * 0.5 ? `重心が${dir > 0 ? '右' : '左'}に寄りすぎた` : '重心が高すぎた') : result.bad.length ? 'ガラスは、上に載せると割れる' : !force ? 'まっすぐなので崩れない。次はカーブ' : k > 75 ? 'ぎりぎり持ちこたえた' : 'まだ余裕がある';
    said = result.total === quota ? '目標ちょうど' : result.total > quota ? `目標より ${result.total - quota} 多い` : `${quota - result.total} 足りない。貯金から払う`; if (purse < 0 && leg < TUNING.first.length) { purse = 0; said = '足りないが、練習区間なので続行'; } (result.total >= quota ? SOUND.pass : SOUND.stop)();
  }
  function settle() { if (purse < 0 || leg + 1 >= TUNING.legs) { result.win = purse >= 0; if (result.win) leg++; phase = 'end'; clock = 0; KIT.log.finished++; } else { leg++; next(); } }

  /* --- 進める --- */
  function update(dt) {
    t += dt; demo += dt; if (phase !== 'end') played += dt; nudge = Math.max(0, nudge - dt * 2); press = Math.max(0, press - dt * 6); for (const p of load) p.fall = Math.max(0, (p.fall ?? 0) - dt * 6);
    for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 1); for (const f of flying) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 900 * dt; f.a += f.va * dt; } flying = flying.filter((f) => f.y < KIT.h + 200);
    const rush = phase === 'ride' || phase === 'tally'; let goal = RULES.weight(load).x * 0.05; // 積んだ重さで、ばねが沈む
    if (phase === 'ride') { const u = 1 - clock / TUNING.ride, k = Math.sin(Math.min(1, u * 1.3) * Math.PI); goal = (dir * Math.min(1.25, result.lean / edge(cap())) * 0.2) * Math.max(0, k) + goal * (1 - k); }
    vt += (goal - tilt) * 120 * dt - vt * 9 * dt; tilt += vt * dt; shift += dt * (rush ? 300 : 0);
    if (phase === 'end') { clock += dt; return; } if (!rush) return; const was = clock; clock -= dt * speed;
    if (phase === 'ride') {
      if (Math.floor(was * 4) !== Math.floor(clock * 4)) SOUND.joint(); if (was > TUNING.ride * 0.8 && clock <= TUNING.ride * 0.8 && result.lean > edge(cap()) * 0.6) SOUND.creak();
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
    box(left - 8, floor, c * W + 16, 14, 4, '#8b6b4a'); box(left - 9, floor - c * tall(), 6, c * tall() + 4, 3, '#8b6b4a'); box(left + c * W + 3, floor - c * tall(), 6, c * tall() + 4, 3, '#8b6b4a');
    if (phase === 'plan') { g.strokeStyle = '#ffffff14'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < W; i++) { g.moveTo(left + i * c, floor); g.lineTo(left + i * c, floor - c * tall()); } for (let i = 1; i <= tall(); i++) { g.moveTo(left, floor - i * c); g.lineTo(left + c * W, floor - i * c); } g.stroke(); }
    if ((phase === 'plan' || phase === 'shop') && force) for (let i = 0; i < W; i++) for (let j = 0; j < tall(); j++) { // 重い物を置くほど危ない所。濃いほど傾く
      const v = ((i + 0.5 - W / 2) * dir + (j + 0.5) * force + 2) / (4 + 3.5 * force); g.fillStyle = `rgba(255,110,80,${Math.max(0, v) ** 1.6 * 0.5})`; g.fillRect(left + i * c + 1, floor - (j + 1) * c + 1, c - 2, c - 2);
    }
    const bad = RULES.broken(load), a = aim();
    for (const p of load) if (p !== drag?.from || !drag.on) { piece(p.id, p.c, left, floor - (p.fall ?? 0) * c * 0.35, c); if (bad.includes(p)) for (const [m, n] of p.c) text('×', left + (m + 0.5) * c, floor - (n + 0.5) * c, c * 0.7, '#d0402b', 'center', true); }
    if (a) { if (a.y >= 0) { const q = a.c.map(([m, n]) => [m + a.col, n + a.y]); piece(drag.id, q, left, floor, c, 0.4); for (const [m, n] of q) { g.strokeStyle = GOLD; g.lineWidth = 2; g.strokeRect(left + m * c + 2, floor - (n + 1) * c + 2, c - 4, c - 4); } } else box(left, floor - c * tall(), c * W, c * tall(), 4, '#ff8f7022', BAD); }
    if (load.length) { const q = RULES.weight(load), x = cx + q.x * c, y = floor - q.y * c; KIT.circle(x, y, 9, '#131a33'); KIT.circle(x, y, 6.5, GOLD); g.strokeStyle = '#ffc85788'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, floor + 12); g.stroke(); if (leg < 3) { box(x + 12, y - 11, 40, 22, 8, '#131a33cc'); text('重心', x + 32, y, 13, GOLD, 'center', true); } }
    g.restore();
    for (const q of [-1, 1]) { KIT.circle(cx + q * c * W * 0.3, floor + 27, 12, '#0b0e1f'); KIT.circle(cx + q * c * W * 0.3, floor + 27, 6, '#8a90ac'); } g.fillStyle = '#4a5078'; g.fillRect(L.low ? left - 30 : 0, floor + 38, L.low ? c * W + 60 : KIT.w, 3);
  }
  function hud() {
    const { w, pad } = KIT, x = Math.max(pad.l + 10, w / 2 - 330), r = w - x, y = pad.t + 15, now = phase === 'shop' ? 0 : phase === 'plan' ? worth() : phase === 'ride' ? load.reduce((s, p) => s + value(p.id), 0) : result.total;
    text(`${Math.min(leg + 1, TUNING.legs)}区間目`, x + 8, y, 18, INK, 'left', true); text(`/ ${TUNING.legs}`, x + 86, y + 1, 14, DIM); text(`貯金 ${purse}`, r, y, 16, purse < 0 ? BAD : INK, 'right', true);
    const by = y + 16, k = Math.min(1, now / quota); box(x, by, r - x, 22, 11, '#0007'); if (k > 0.02) box(x, by, Math.max(22, (r - x) * k), 22, 11, now >= quota ? '#4fc07e' : '#d99a3a'); text(`売上 ${now} / 目標 ${quota}`, w / 2, by + 11.5, 15, '#fff', 'center', true);
    // 次のカーブ。荷物が振られる向きと、きつさ
    const ay = L.low ? L.bin.y - 4 : by + 46, ax = L.low ? L.cx : w / 2, n = Math.round(force * 6), m = L.low ? -10 : 0; if (phase === 'end') return;
    const s = force ? `カーブで${dir > 0 ? '右' : '左'}へ振られる` : 'まっすぐな線路'; if (!L.low) { text(s, ax, ay, 15, INK, 'center', true); if (force) for (let i = 0; i < 5; i++) { g.fillStyle = i < n ? '#9fe3ff' : '#ffffff22'; const X = ax + (i - 2) * 24, d = dir * 6; g.beginPath(); g.moveTo(X - d, ay + 14); g.lineTo(X + d, ay + 21); g.lineTo(X - d, ay + 28); g.fill(); } }
    else { text(s, L.area.x - 14, by + 36, 13, INK, 'right', true); if (force) for (let i = 0; i < 5; i++) { g.fillStyle = i < n ? '#9fe3ff' : '#ffffff22'; const X = L.bin.x - 34 + (dir > 0 ? L.bin.w + 64 : 0), d = dir * 6, Y = L.bin.y + 30 + i * 20; g.beginPath(); g.moveTo(X - d, Y); g.lineTo(X + d, Y + 7); g.lineTo(X - d, Y + 14); g.fill(); } }
  }
  function draw() {
    UI.night(shift, L.floor + 36); hud(); wagon(); g.globalAlpha = 1;
    for (const f of flying) { g.save(); g.translate(f.x, f.y); g.rotate(f.a); const a = Math.min(...f.p.c.map((q) => q[0])), b = Math.min(...f.p.c.map((q) => q[1])); piece(f.p.id, f.p.c.map(([m, n]) => [m - a, n - b]), 0, L.c, L.c); g.restore(); }
    let msg = phase !== 'plan' || drag?.on ? '' : nudge > 0 ? 'まず1つ、荷台へ運ぶ' : leg === 0 ? (!load.length ? '荷物を荷台へ運ぶ' : load.length < 3 ? '荷物をたたくと、向きが変わる' : '準備ができたら発車') : leg === 1 ? (!load.length ? '赤い所に重い物を置くと、傾いて崩れる' : '重い物は、低く、赤くない側へ') : leg === 2 && !load.length ? '全部は載らない。売上と重さで選ぶ' : '';
    if (phase === 'shop') msg = nudge > 0 ? '貯金が足りない' : '貯金で、貨車を1つ改良できる';
    if (!msg && phase === 'plan' && !drag?.on && gear.length) text(`改良: ${gear.map((i) => GEAR[i].name).join('・')}`, L.cx, L.info + (L.low ? 2 : 0), 12, DIM, 'center', false, L.low ? L.area.x - 20 : KIT.w - 20);
    if (msg) text(msg, L.cx, L.info + (L.low ? 2 : 0), L.low ? 13 : 15, INK, 'center', true, L.low ? L.area.x - 20 : KIT.w - 20);
    if (phase === 'end') { ending(); return; }
    if (phase === 'tally') { panel(said, result.total >= quota ? '#8ff0b0' : BAD, ''); text('触ると次へ', L.go.x + L.go.w / 2, L.go.y + L.go.h / 2, 14, DIM, 'center'); return; }
    if (phase === 'shop') { // 3つの候補
      cards().forEach((r, i) => { const q = GEAR[shelf[i]], ok = q.price <= purse, on = want === i; g.globalAlpha = ok ? 1 : 0.45; box(r.x, r.y - (on ? 4 : 0), r.w, r.h, 14, '#262d57', on ? GOLD : '#4a5390', on ? 3 : 1.5); const cx = r.x + r.w / 2, y = r.y - (on ? 4 : 0); text(q.name, cx, y + 24, 15, INK, 'center', true, r.w - 10); UI.wrap(q.text, cx, y + 52, r.w - 16, 13, 18, '#d5daf0', 'center'); text(`貯金 −${q.price}`, cx, y + r.h - 20, 15, ok ? GOLD : BAD, 'center', true, r.w - 10); }); g.globalAlpha = 1;
      UI.button(L.go, want >= 0 ? `${GEAR[shelf[want]].name}にする` : '改良せずに次へ', '', want >= 0 ? UI.GO : '#566089', press);
    } else cargo.forEach((o, i) => {
      const r = L.slots[i], c = RULES.cells(o.id, o.rot), k = RULES.wide(c), q = Math.max(...c.map((p) => p[1])) + 1, gone = on(i) || (drag?.on && drag.n === i); g.globalAlpha = phase === 'plan' ? 1 : 0.3;
      box(r.x + 3, r.y + 3, r.w - 6, r.h - 6, 12, gone ? '#ffffff0a' : '#262d57', '#4a5390', 1.2); if (gone) return; // 下の帯は重さ。重いほど長い
      box(r.x + 10, r.y + r.h - 9, r.w - 20, 3, 1.5, '#ffffff1a'); box(r.x + 10, r.y + r.h - 9, ((r.w - 20) * CARGO[o.id].mass) / 12, 3, 1.5, '#9fe3ff');
      const s = Math.min((r.w - 18) / 4, (r.h - 48) / 3, 30), sway = phase === 'plan' && !load.length && KIT.idle > TUNING.hintAfter ? Math.sin(t * 9 + i) * 2 : 0;
      piece(o.id, c, r.x + r.w / 2 - (k * s) / 2 + sway, r.y + 7 + (r.h - 48) / 2 + (q * s) / 2, s); text(CARGO[o.id].name, r.x + r.w / 2, r.y + r.h - 33, 12, INK, 'center', true); text(`${value(o.id)}`, r.x + r.w / 2 - 4, r.y + r.h - 18, 13, GOLD, 'right', true); text(`重${CARGO[o.id].mass}`, r.x + r.w / 2 + 4, r.y + r.h - 18, 12, DIM);
    }); g.globalAlpha = 1;
    if (phase === 'plan') UI.button(L.go, '発車', load.length ? '' : 'まず荷物を積む', load.length ? UI.GO : '#566089', press); else if (phase === 'ride') text('触ると早送り', L.go.x + L.go.w / 2, L.go.y + L.go.h / 2, 14, DIM, 'center');
    if (phase === 'plan' && leg === 0 && !load.length && !drag && demo > 0.5) { // お手本: 1つ目の荷物が荷台へ動く。触ると消える
      const u = ((demo - 0.5) % 2.6) / 2.6, e = Math.min(1, Math.max(0, (u - 0.12) / 0.5)), k = e * e * (3 - 2 * e), a = mid(L.slots[0]), q = RULES.cells(cargo[0].id, 0), x = a.x + (L.cx - a.x) * k, y = a.y + (L.floor - L.c * 0.6 - a.y) * k; g.globalAlpha = u > 0.8 ? (1 - u) * 5 : 1;
      piece(cargo[0].id, q, x - (RULES.wide(q) * L.c) / 2, y + L.c * 0.6, L.c, 0.45); KIT.circle(x, y, 20, '#ffffff55'); KIT.circle(x, y, 12, '#ffffffcc'); g.globalAlpha = 1;
    }
    if (drag?.on) { const c = RULES.cells(drag.id, drag.rot), k = RULES.wide(c); piece(drag.id, c, drag.x - (k * L.c) / 2, drag.y - TUNING.lift + L.c, L.c, 0.92); }
    for (const p of pops) { g.globalAlpha = Math.min(1, (1 - Math.max(0, p.t)) * 3); text(p.s, p.x, p.y - Math.max(0, p.t) * 20, p.size ?? 22, p.color, 'center', true); } g.globalAlpha = 1;
  }
  function panel(head, color, foot) { // 結果と、傾きのめもり。100%の線をこえると崩れる
    const { x, y, w, h } = L.area, cx = x + w / 2, s = h / (foot ? 5.4 : 4.6), k = force ? Math.max(0, result.lean / edge(TUNING.limit)) : 0; box(x + 4, y, w - 8, h - 6, 16, '#262d57', '#4a5390', 1.5);
    text(head, cx, y + s * 0.8, 19, color, 'center', true, w - 24);
    const bw = Math.min(w - 48, 300), bx = cx - bw / 2, by = y + s * 1.75, line = bx + bw * 0.7; box(bx, by, bw, 14, 7, '#0007'); if (k > 0.03) box(bx, by, Math.max(14, Math.min(bw, bw * 0.7 * k)), 14, 7, k > 1 ? BAD : '#9fe3ff');
    g.fillStyle = '#fff'; g.fillRect(line - 1, by - 6, 2, 26); text('限界', line, by + 29, 12, DIM, 'center'); text(`傾き ${Math.round(k * 100)}%`, bx, by + 29, 13, k > 1 ? BAD : INK, 'left', true);
    text(note, cx, y + s * 3.6, 15, INK, 'center', true, w - 24); if (foot) text(foot, cx, y + s * 4.6, 13, DIM, 'center', false, w - 24);
  }
  function ending() {
    const sec = Math.round(played), foot = `売上の合計 ${earned}　改良 ${gear.length}個　${Math.floor(sec / 60)}分${sec % 60}秒`;
    panel(result.win ? '終着駅まで運びきった' : `${leg + 1}区間目で、今夜の運行は終わり`, result.win ? '#8ff0b0' : INK, result.win ? `残った貯金 ${purse}　${foot}` : `貯金が ${-purse} 不足　${foot}`);
    UI.button(L.go, 'もう一度', '', UI.GO, press);
  }

  /* --- 自動検査が使う、次の操作。たくさん試して、いちばん良かった積み方の続きを返す --- */
  function hint() {
    if (phase === 'end') return { type: 'tap', ...mid(L.go) }; if (phase === 'shop') { const i = shelf.findIndex((q) => GEAR[q].price <= purse - 25); return want < 0 && i >= 0 ? { type: 'tap', ...mid(cards()[i]) } : { type: 'tap', ...mid(L.go) }; } if (phase !== 'plan' || drag) return null;
    const same = plan && load.every((p, i) => plan[i]?.n === p.n && String(plan[i].c) === String(p.c));
    if (!same) { const rest = cargo.filter((c) => !on(c.n)), s = RULES.solve(load, rest, dir, force, cap(), rnd, 120, 0.8); plan = s.v > RULES.run(load, dir, force, cap()).total ? s.load : [...load]; }
    const p = plan[load.length]; if (!p) return { type: 'tap', ...mid(L.go) };
    const r = mid(L.slots[p.n]); if (String(RULES.cells(p.id, cargo[p.n].rot)) !== String(RULES.cells(p.id, p.rot))) return { type: 'tap', ...r };
    const a = Math.min(...p.c.map((q) => q[0])), b = Math.max(...p.c.map((q) => q[0])) + 1; return { type: 'drag', from: r, to: { x: L.left + ((a + b) / 2) * L.c, y: L.floor - (L.c * tall()) / 2 } };
  }
  begin();
  return { layout, down, move, up, update, draw, targets, hint, state: () => ({ scene: phase === 'end' ? 'end' : 'play', round: leg, feedback: KIT.feedback, paused: KIT.paused, replays: KIT.log.replays }) };
})();
