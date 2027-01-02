/* ========== GAME: 試作 a「並べて伸ばす」 ========== */
const GAME = (() => {
  const { CARS, TOP } = RULES, { INK, DIM, GOLD, BAD, text, wrap, box, inside, mid } = UI, g = KIT.g, CAP = TUNING.cap, LAST = TUNING.goals.length;
  const TINT = { 客: '#3f78b5', 貨: '#a9683c', 補: '#7a559c' };
  let phase, station, train, offers, pick, sel, drag, steps, at, clock, sum, shown, boost, speed, result, L = {}, t = 0, shift = 0, press = 0, pops = [], best = 0, plan = null;
  const goal = () => TUNING.goals[Math.min(station, LAST - 1)];
  function begin() { phase = 'plan'; station = 0; train = RULES.start(); next(); }
  function next() { offers = RULES.offers(Math.random); pick = sel = drag = plan = null; steps = []; sum = shown = 0; boost = 1; phase = 'plan'; }

  /* --- 並べる場所 --- */
  function layout() {
    const { w, h, pad } = KIT, wide = w >= 620, low = h < 480, cols = wide ? CAP : 4, gap = 6;
    const cw = Math.min(112, (w - pad.l - pad.r) / cols), x0 = (w - cw * cols) / 2, hud = low ? 66 : 92, rows = CAP / cols, free = h - pad.t - pad.b;
    const btn = 68, info = low ? 30 : 48, card = low ? free - hud - info - 100 - 18 : Math.min(190, Math.max(140, free * 0.24));
    const ch = Math.min(118, low ? 100 : (free - hud - info - card - btn - 30) / rows), y0 = pad.t + hud + (low ? 2 : Math.max(0, (free - hud - info - card - btn - 30 - ch * rows) / 2));
    const cells = Array.from({ length: CAP }, (_, i) => { const r = Math.floor(i / cols), c = r % 2 ? cols - 1 - (i % cols) : i % cols; return { x: x0 + c * cw, y: y0 + r * ch, w: cw, h: ch }; }); // 2段のときは、線路が折り返す
    const infoY = y0 + ch * rows + 4, cy = low ? infoY + info : h - pad.b - btn - 12 - card, bw = low ? 170 : 0, all = Math.min(w - pad.l - pad.r - (bw ? bw + gap * 2 : 0), low ? 700 : 560), cardW = (all - gap * 2) / 3, cx = (w - all - (bw ? bw + gap * 2 : 0)) / 2;
    const cards = [0, 1, 2].map((i) => ({ x: cx + i * (cardW + gap), y: cy, w: cardW, h: card }));
    const go = low ? { x: cx + all + gap * 2, y: cy + (card - 76) / 2, w: bw, h: 76 } : { x: (w - Math.min(360, w - 40)) / 2, y: h - pad.b - btn, w: Math.min(360, w - 40), h: btn };
    L = { cells, cards, go, cols, rows, cw, ch, x0, y0, infoY, info, hud, low };
  }

  /* --- つなぐ・戻す --- */
  function undo() { // この駅で選んだ車両を、ホームへ戻す
    if (!pick) return; const i = train.indexOf(pick.car);
    if (pick.how === 'add') train.splice(i, 1); else if (pick.how === 'swap') train[i] = pick.old; else pick.car.lv--;
    offers[pick.from] = { id: pick.id }; pick = null;
  }
  const howAt = (id, i, list = train) => { const c = list[i]; return c && c.id === id && (c.lv ?? 1) < TOP ? 'stack' : list.length < CAP ? 'add' : c ? 'swap' : null; };
  function place(from, i) {
    const id = offers[from]?.id; if (!id) return false;
    if (pick) { const j = train.indexOf(pick.car), was = pick.how; undo(); if (was === 'add' && j < i) i--; }
    i = Math.min(i, train.length); const how = howAt(id, i); if (!how) return false;
    if (how === 'stack') { train[i].lv = (train[i].lv ?? 1) + 1; pick = { from, id, how, car: train[i] }; }
    else { const car = { id }; pick = { from, id, how, car, old: train[i] }; if (how === 'add') train.splice(i, 0, car); else train[i] = car; }
    pick.car.hit = 1; offers[from] = null; sel = null; SOUND.clank(how === 'stack' ? 1.2 : 1); if (how === 'stack') SOUND.boost(6);
    return true;
  }
  function depart() { phase = 'run'; sel = drag = null; steps = RULES.run(train).steps; at = -1; clock = 0.35; sum = shown = 0; boost = 1; speed = 1; for (const c of train) c.got = 0; SOUND.clank(0.8); }

  function work(s, k) { // 1両が働く
    const r = L.cells[s.i], p = mid(r), car = train[s.i]; car.hit = 1; car.got += s.add; for (const j of s.from) if (train[j]) train[j].glow = 1;
    const before = sum; sum = s.sum; if (s.boost) boost = s.boost;
    const label = s.boost ? `勢い ×${s.boost.toFixed(1)}` : s.add ? `+${s.add}` : ''; if (label) pops.push({ x: p.x, y: r.y + 10, s: label, t: 0, big: Math.min(1, s.add / 120), color: s.boost ? '#9fe3ff' : GOLD });
    if (s.boost) SOUND.boost(k); else SOUND.earn(Math.min(k + Math.floor(s.add / 40), 16)); SOUND.clank(0.35);
    KIT.react(p.x, p.y, s.boost ? '#9fe3ff' : GOLD, 3 + Math.min(14, s.add >> 3));
    if (before < goal() && sum >= goal()) { SOUND.pass(); pops.push({ x: KIT.w / 2, y: L.y0 - 8, s: '目標達成', t: -0.3, big: 0.8, color: '#8ff0b0' }); }
  }
  function settle() { // 駅の結果
    best = Math.max(best, sum);
    if (sum < goal() || station + 1 >= LAST) {
      const top = train.reduce((a, b) => (b.got > a.got ? b : a)); result = { win: sum >= goal(), short: goal() - sum, top }; if (result.win) station++;
      phase = 'end'; clock = 0; KIT.log.finished++; (result.win ? SOUND.pass : SOUND.stop)();
    } else { RULES.grow(train); station++; next(); }
  }

  /* --- 触る --- */
  const cells = () => L.cells.slice(0, Math.min(CAP, train.length + 1));
  function targets() {
    if (phase === 'end') return [{ id: 'もう一度', ...L.go }];
    if (phase !== 'plan') return [];
    return [...cells().map((r, i) => ({ id: `線路${i + 1}`, ...r })), ...L.cards.map((r, i) => ({ id: `車両${i + 1}`, ...r })), { id: '発車', ...L.go }];
  }
  function cellAt(x, y) { let hit = -1, d = 1e9; cells().forEach((r, i) => { const p = mid(r), q = Math.hypot(p.x - x, p.y - y); if (inside(r, x, y, 26) && q < d) { d = q; hit = i; } }); return hit; }
  function down(x, y, id) {
    if (phase === 'run' || phase === 'tally') { speed = 3; KIT.react(x, y, DIM); return true; } // 急ぐ
    if (phase === 'end') { if (clock < 0.7 || !inside(L.go, x, y)) return false; press = 1; KIT.log.replays++; KIT.react(x, y, GOLD, 12); SOUND.clank(); begin(); return true; }
    if (drag) return false;
    if (inside(L.go, x, y)) { press = 1; KIT.react(x, y, '#8ff0b0', 14); depart(); return true; }
    const c = L.cards.findIndex((r) => inside(r, x, y)), i = cells().findIndex((r) => inside(r, x, y));
    if (c >= 0) { KIT.react(x, y, INK, 6); if (!offers[c]) { undo(); SOUND.back(); return true; } sel = { card: c }; drag = { id, card: c, x, y, x0: x, y0: y }; SOUND.lift(); return true; }
    if (i >= 0) {
      if (sel?.card >= 0 && place(sel.card, i)) { KIT.react(x, y, GOLD, 12); return true; }
      if (!train[i]) return false;
      sel = { car: train[i] }; drag = { id, car: train[i], x, y, x0: x, y0: y }; KIT.react(x, y, INK, 6); SOUND.lift(); return true;
    }
    sel = null; return false;
  }
  function move(x, y, id) { if (!drag || drag.id !== id) return; drag.x = x; drag.y = y; if (Math.hypot(x - drag.x0, y - drag.y0) > 9) drag.on = true; }
  function up(x, y, id, cancel) {
    if (!drag || drag.id !== id) return; const d = drag; drag = null; if (!d.on || cancel) return;
    const i = cellAt(x, y);
    if (d.card >= 0) { if (i >= 0 && place(d.card, i)) KIT.react(x, y, GOLD, 12); else SOUND.back(); return; }
    const j = train.indexOf(d.car); if (j < 0) return;
    if (i < 0) { if (pick?.car === d.car && L.cards.some((r) => inside(r, x, y, 10))) { undo(); sel = null; } SOUND.back(); return; }
    const to = Math.min(i, train.length - 1); if (to !== j) { train.splice(to, 0, train.splice(j, 1)[0]); d.car.hit = 1; SOUND.clank(0.8); KIT.react(x, y, GOLD, 8); } sel = null;
  }

  /* --- 進める --- */
  function update(dt) {
    t += dt; press = Math.max(0, press - dt * 6); for (const c of train) { c.hit = Math.max(0, (c.hit ?? 0) - dt * 5); c.glow = Math.max(0, (c.glow ?? 0) - dt * 2.5); }
    for (const p of pops) p.t += dt; pops = pops.filter((p) => p.t < 0.9); shown += (sum - shown) * Math.min(1, dt * 14);
    const rush = phase === 'run' || phase === 'tally'; shift += dt * (rush ? 260 : phase === 'end' ? 0 : 6);
    if (phase === 'end') { clock += dt; return; } if (!rush) return;
    clock -= dt * speed; if (clock > 0) return;
    if (phase === 'tally') return settle();
    if (++at < steps.length) { work(steps[at], at); clock = TUNING.step * TUNING.hurry ** at; } else { phase = 'tally'; clock = TUNING.tally; }
  }

  /* --- 描く --- */
  function car(c, x, y, w, h) { // 車両の絵。色は種類、中の絵は車種
    const { kind } = CARS[c.id], bh = h * 0.62, by = y + h * 0.14, u = Math.min(w, h) / 10, cx = x + w / 2, cy = by + bh / 2;
    for (const q of [0.24, 0.76]) { KIT.circle(x + w * q, by + bh + u * 0.5, u * 1.1, '#0b0e1f'); KIT.circle(x + w * q, by + bh + u * 0.5, u * 0.5, '#8a90ac'); }
    box(x, by, w, bh, u * 0.9, TINT[kind]); box(x, by, w, u * 0.9, [u * 0.9, u * 0.9, 0, 0], '#fff3');
    const win = (wx, ww, col = '#ffe2a0') => box(wx, cy - u * 1.2, ww, u * 2.3, u * 0.4, col), line = (col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); };
    switch (c.id) {
      case 'coach': for (const q of [-3, -0.9, 1.2]) win(cx + q * u, u * 1.7); break;
      case 'sleeper': KIT.circle(cx, cy, u * 1.6, '#ffe2a0'); KIT.circle(cx + u * 0.8, cy - u * 0.5, u * 1.4, TINT[kind]); break;
      case 'lounge': win(cx - u * 3.2, u * 6.4, '#bfe8ff'); g.fillStyle = TINT[kind]; g.fillRect(cx - u * 0.15, cy - u * 1.2, u * 0.3, u * 2.3); break;
      case 'cabin': win(cx - u * 0.9, u * 1.8); line('#ffe2a0', u * 0.3); g.strokeRect(cx - u * 2.2, cy - u * 1.9, u * 4.4, u * 3.7); break;
      case 'freight': box(cx - u * 2.9, cy - u * 1.1, u * 2.6, u * 2.6, 2, '#e0b27a'); box(cx + u * 0.3, cy - u * 1.7, u * 2.6, u * 3.2, 2, '#c98f52'); break;
      case 'mail': box(cx - u * 2.3, cy - u * 1.5, u * 4.6, u * 3, 2, '#f4ecd8'); line('#a9683c', u * 0.35); g.moveTo(cx - u * 2.2, cy - u * 1.3); g.lineTo(cx, cy + u * 0.3); g.lineTo(cx + u * 2.2, cy - u * 1.3); g.stroke(); break;
      case 'vault': KIT.circle(cx, cy, u * 1.9, '#d8c27a'); KIT.circle(cx, cy, u * 1.2, '#7b6430'); line('#ffe9a8', u * 0.35); g.moveTo(cx, cy - u); g.lineTo(cx, cy + u); g.moveTo(cx - u, cy); g.lineTo(cx + u, cy); g.stroke(); break;
      case 'diner': KIT.circle(cx, cy, u * 1.8, '#f4ecd8'); KIT.circle(cx, cy, u * 1.1, '#f0a35e'); break;
      case 'coal': for (const [a, b, r] of [[-1.7, 0.5, 1.2], [1.6, 0.5, 1.2], [0, -0.3, 1.6]]) KIT.circle(cx + a * u, cy + b * u, r * u, '#1a1730'); KIT.circle(cx, cy + u * 0.3, u * 0.6, '#ff8f4a'); break;
      case 'pusher': line('#ffe2a0', u * 0.7); for (const q of [-1.4, 0.6]) { g.moveTo(cx + (q + 1) * u, cy - u * 1.2); g.lineTo(cx + (q - 0.2) * u, cy); g.lineTo(cx + (q + 1) * u, cy + u * 1.2); } g.stroke(); break; // 後ろへ効く印
      case 'twin': KIT.circle(cx - u * 0.9, cy, u * 1.5, '#ffe2a0'); KIT.circle(cx + u * 0.9, cy, u * 1.5, '#ffe2a088'); break;
      case 'bank': KIT.circle(cx, cy, u * 1.8, GOLD); text('+%', cx, cy, u * 1.7, '#5a3d00', 'center', true); break;
    }
    KIT.circle(x + u * 1.1, by + u * 0.9, u * 1.15, '#131a33'); text(kind, x + u * 1.1, by + u * 0.95, u * 1.35, INK, 'center', true);
    if ((c.lv ?? 1) > 1) { box(x + w - u * 3.9, by - u * 1.1, u * 4.2, u * 2.2, u, GOLD); text(`Lv${c.lv}`, x + w - u * 1.8, by, u * 1.6, '#3a2800', 'center', true); }
  }
  function rail() { // 折り返す線路
    const ah = L.ch - 20, y = (r) => L.y0 + r * L.ch + 4 + ah * 0.76 + Math.min(L.cw - 10, ah) * 0.16, xr = L.x0 + L.cols * L.cw; g.strokeStyle = '#4a5078'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y(0));
    if (L.rows === 1) g.lineTo(KIT.w, y(0)); else { g.lineTo(xr - 14, y(0)); g.bezierCurveTo(xr + 14, y(0), xr + 14, y(1), xr - 14, y(1)); g.lineTo(0, y(1)); } g.stroke();
    g.setLineDash([3, 9]); g.lineDashOffset = phase === 'run' || phase === 'tally' ? shift % 12 : 0; g.lineWidth = 9; g.strokeStyle = '#4a507866'; g.stroke(); g.setLineDash([]);
  }
  function hud() {
    const { w, pad } = KIT, x = Math.max(pad.l + 8, w / 2 - 330), r = w - x, y = pad.t, n = Math.min(station + 1, LAST), G = phase === 'end' && result.win ? TUNING.goals[LAST - 1] : goal(), on = phase !== 'plan';
    text(`${n}駅目`, x + 10, y + 16, 18, INK, 'left', true); text(`/ ${LAST}`, x + 70 + (n > 9 ? 10 : 0), y + 17, 14, DIM);
    if (boost > 1) text(`勢い ×${boost.toFixed(1)}`, w / 2 + 20, y + 16, 15, '#9fe3ff', 'center', true);
    text(`目標 ${G}`, r, y + 16, 18, GOLD, 'right', true);
    const by = y + 32, bw = r - x, k = Math.min(1, shown / G); box(x, by, bw, 22, 11, '#0007'); if (k > 0.02) box(x, by, Math.max(22, bw * k), 22, 11, sum >= G ? '#4fc07e' : '#d99a3a');
    text(on ? `売上 ${Math.round(shown)}` : '発車すると、先頭から順に働く', w / 2, by + 11.5, on ? 16 : 13, '#fff', 'center', on);
  }
  const say = () => {
    if (phase === 'tally') return sum >= goal() ? `目標より ${sum - goal()} 多い` : `目標まで あと ${goal() - sum}`;
    if (phase === 'run') return '';
    if (drag?.on && drag.card >= 0) { const i = cellAt(drag.x, drag.y), id = offers[drag.card].id, how = i >= 0 && howAt(id, i); if (pick) return i >= 0 ? '離すと、さっき選んだ車両と取りかえる' : ''; if (how === 'stack') return `重ねて Lv${(train[i].lv ?? 1) + 1} にする`; if (how === 'swap') return `${CARS[train[i].id].name}を降ろして、入れかえる`; if (how === 'add') return 'ここに差し込む'; }
    const s = sel?.car ?? (sel?.card >= 0 ? offers[sel.card] : null); if (s) return `${CARS[s.id].name}：${CARS[s.id].text}${s.grown ? `（今は +${6 + s.grown * 5}）` : ''}`;
    if (pick) return station < 2 ? '並べかえは何度でもできる。よければ発車' : '';
    return train.length < CAP ? '1両を選んで、好きな所につなぐ' : '満員。同じ車両に重ねるか、入れかえる';
  };
  function draw() {
    UI.night(shift, L.y0 + L.ch * 0.6); rail(); hud();
    const over = drag?.on ? cellAt(drag.x, drag.y) : -1, open = phase === 'plan' && (sel?.card >= 0 || drag?.on), iw = L.cw - 10;
    L.cells.forEach((r, i) => {
      const c = train[i];
      if (phase === 'plan' && i <= train.length && i < CAP) { if (i === over) box(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 12, '#ffc85744', GOLD, 3); else if (open) box(r.x + 3, r.y + 3, r.w - 6, r.h - 6, 12, null, '#ffffff33', 1.5); }
      if (!c) { if (phase === 'plan' && i === train.length) text('＋', r.x + r.w / 2, r.y + r.h * 0.45, 24, '#ffffff55', 'center'); return; }
      if (drag?.on && drag.car === c) return;
      const rush = phase === 'run' ? Math.sin(t * 30 + i) * 0.6 : 0, hop = Math.sin((c.hit ?? 0) * Math.PI) * 9;
      if (c.glow > 0) box(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 12, `rgba(159,227,255,${c.glow * 0.35})`);
      if (sel?.car === c || pick?.car === c) box(r.x + 3, r.y + 1, r.w - 6, r.h - 2, 12, sel?.car === c ? '#ffffff26' : '#ffc8571f', pick?.car === c ? '#ffc857aa' : null, 1.5);
      car(c, r.x + 5, r.y + 2 - hop + rush, iw, r.h - 20); text(CARS[c.id].name, r.x + r.w / 2, r.y + r.h - 19, 13, INK, 'center', true, iw);
      if (c.got !== undefined) text(`+${c.got}`, r.x + r.w / 2, r.y + r.h - 5, 12, c.got ? GOLD : DIM, 'center');
      if (i === 0 || i === train.length - 1) text(i ? '最後尾' : '先頭', r.x + r.w / 2, r.y + 9, 11, DIM, 'center');
    });
    const msg = say(); if (msg && phase !== 'end') text(msg, KIT.w / 2, L.infoY + L.info / 2, phase === 'tally' ? 20 : 15, phase === 'tally' ? (sum >= goal() ? '#8ff0b0' : BAD) : INK, 'center', phase === 'tally', KIT.w - 24);
    if (phase === 'end') ending();
    else {
      g.globalAlpha = phase === 'plan' ? 1 : 0.35;
      L.cards.forEach((r, i) => {
        const o = offers[i], lift = sel?.card === i ? 4 : 0, sway = phase === 'plan' && !pick && !sel && KIT.idle > TUNING.hintAfter ? Math.sin(t * 9 + i) * 2.5 : 0;
        if (!o) { box(r.x, r.y, r.w, r.h, 14, '#ffffff0d', '#ffffff40', 1.5); text('戻す', r.x + r.w / 2, r.y + r.h / 2, 16, DIM, 'center', true); return; }
        const c = CARS[o.id], y = r.y - lift, x = r.x + sway, same = train.find((q) => q.id === o.id && (q.lv ?? 1) < TOP);
        g.globalAlpha *= drag?.on && drag.card === i ? 0.35 : 1; box(x, y, r.w, r.h, 14, '#262d57', sel?.card === i ? GOLD : '#4a5390', sel?.card === i ? 3 : 1.5);
        const ah = Math.min(r.h * 0.4, 62), aw = Math.min(r.w - 26, ah * 1.45); car({ id: o.id }, x + (r.w - aw) / 2, y + 5, aw, ah); text(c.name, x + r.w / 2, y + ah + 13, 15, INK, 'center', true);
        wrap(c.text, x + 8, y + ah + 32, r.w - 14, 13, 16, '#d5daf0'); if (same) { box(x + r.w - 46, y - 8, 50, 19, 9, GOLD); text('重ねる', x + r.w - 21, y + 2, 12, '#3a2800', 'center', true); }
        g.globalAlpha = phase === 'plan' ? 1 : 0.35;
      });
      if (phase === 'plan') UI.button(L.go, '発車', pick ? '' : '何もつながずに', pick ? UI.GO : '#566089', press); g.globalAlpha = 1;
      if (phase !== 'plan') text('触ると早送り', L.go.x + L.go.w / 2, L.go.y + L.go.h / 2, 14, DIM, 'center');
    }
    if (drag?.on) { const c = drag.car ?? offers[drag.card]; car(c, drag.x - iw / 2, drag.y - L.ch * 0.85, iw, L.ch - 20); }
    for (const p of pops) { const k = Math.max(0, p.t), a = Math.min(1, (0.9 - k) * 3); g.globalAlpha = a; const s = (20 + p.big * 18) * Math.min(1, 0.6 + k * 5); text(p.s, Math.min(KIT.w - 40, Math.max(40, p.x)) + 1.5, p.y - k * 26 + 2, s, '#000a', 'center', true); text(p.s, Math.min(KIT.w - 40, Math.max(40, p.x)), p.y - k * 26, s, p.color, 'center', true); } g.globalAlpha = 1;
  }
  function ending() {
    const c = L.cards, x = L.low ? c[0].x : KIT.w / 2 - Math.min(360, KIT.w - 32) / 2, w = L.low ? c[2].x + c[2].w - x : Math.min(360, KIT.w - 32), y = L.low ? c[0].y : c[0].y - 24, h = c[0].y + c[0].h - y;
    box(x, y, w, h, 16, '#262d57', '#4a5390', 1.5); const cx = x + w / 2, s = h / 5.2;
    text(result.win ? '終着駅まで走りきった' : `${station + 1}駅目で、今夜の運行は終わり`, cx, y + s, 19, result.win ? '#8ff0b0' : INK, 'center', true, w - 20);
    text(result.win ? `最後の売上 ${sum}` : `目標まで あと ${result.short}`, cx, y + s * 2.1, 17, GOLD, 'center', true);
    text(`いちばん稼いだ車両: ${CARS[result.top.id].name}（+${result.top.got}）`, cx, y + s * 3.2, 14, INK, 'center', false, w - 20); text(`1駅の最高売上 ${best}`, cx, y + s * 4.2, 13, DIM, 'center');
    UI.button(L.go, 'もう一度', '', UI.GO, press);
  }

  /* --- 自動検査が使う、次の操作。1手先だけ見て、売上がいちばん増える置き方を選ぶ --- */
  function hint() {
    if (phase === 'end') return { type: 'tap', ...mid(L.go) }; if (phase !== 'plan' || drag) return null; if (pick) return { type: 'tap', ...mid(L.go) };
    if (!plan) { for (let o = 0; o < 3; o++) for (let i = 0; i < cells().length; i++) { const id = offers[o].id, how = howAt(id, i), u = [...train]; if (!how) continue; if (how === 'stack') u[i] = { ...u[i], lv: (u[i].lv ?? 1) + 1 }; else u.splice(i, how === 'swap' ? 1 : 0, { id }); const s = RULES.run(u).total; if (!plan || s > plan.s) plan = { s, o, i }; } }
    const to = mid(L.cells[plan.i]); return sel?.card === plan.o ? { type: 'tap', ...to } : { type: 'drag', from: mid(L.cards[plan.o]), to };
  }
  begin();
  return { layout, down, move, up, update, draw, targets, hint, state: () => ({ scene: phase === 'end' ? 'end' : 'play', round: station, feedback: KIT.feedback, paused: KIT.paused, replays: KIT.log.replays }) };
})();
