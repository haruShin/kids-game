/* ========== 試作 c の規則。絵も音も使わない ========== */
const RULES = (() => {
  const W = 5, H = 4, BODY = 5; // 荷台のマス目（横・高さ）と、貨車そのものの重さ
  // at: マスの並び [横, 高さ]、mass: 重さ、value: 売上
  const CARGO = {
    barrel: { name: '酒樽', mass: 3, value: 10, at: [[0, 0]] },
    safe: { name: '金庫', mass: 9, value: 24, at: [[0, 0]] },
    crate: { name: '木箱', mass: 3, value: 14, at: [[0, 0], [1, 0]] },
    fridge: { name: '冷蔵庫', mass: 7, value: 26, at: [[0, 0], [0, 1]] },
    glass: { name: 'ガラス', mass: 3, value: 40, at: [[0, 0], [1, 0], [2, 0]] },
    bike: { name: '自転車', mass: 3, value: 22, at: [[0, 0], [1, 0], [0, 1]] },
    steel: { name: '鉄骨', mass: 12, value: 36, at: [[0, 0], [1, 0], [2, 0], [3, 0]] },
    piano: { name: 'ピアノ', mass: 11, value: 44, at: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    cotton: { name: '綿', mass: 1, value: 18, at: [[0, 0], [1, 0], [0, 1], [1, 1]] },
    sofa: { name: 'ソファ', mass: 5, value: 30, at: [[0, 0], [1, 0], [2, 0], [0, 1]] },
  };
  const IDS = Object.keys(CARGO);
  const norm = (c) => { const x = Math.min(...c.map((p) => p[0])), y = Math.min(...c.map((p) => p[1])); return c.map((p) => [p[0] - x, p[1] - y]); };
  const cells = (id, rot) => { let c = CARGO[id].at; for (let i = 0; i < rot % 4; i++) c = c.map(([x, y]) => [y, -x]); return norm(c); };
  const wide = (c) => Math.max(...c.map((p) => p[0])) + 1;
  const fill = (load) => { const m = new Map(); load.forEach((p, i) => { for (const [x, y] of p.c) m.set(x + y * 10, i); }); return m; };
  // 上から落として止まる高さ。入らなければ -1
  function drop(load, c, col) {
    if (col < 0 || col + wide(c) > W) return -1;
    const m = fill(load), free = (y) => c.every(([a, b]) => y + b >= 0 && !m.has(a + col + (y + b) * 10));
    let y = H + 4; while (free(y - 1)) y--;
    return c.some(([, b]) => y + b >= H) ? -1 : y;
  }
  const put = (load, id, rot, col, n) => { const c = cells(id, rot), y = drop(load, c, col); return y < 0 ? null : [...load, { id, rot, n, c: c.map(([a, b]) => [a + col, b + y]) }]; };
  function settle(load) { // 下から順に落とし直す
    let out = []; for (const p of [...load].sort((a, b) => Math.min(...a.c.map((q) => q[1])) - Math.min(...b.c.map((q) => q[1])))) { const col = Math.min(...p.c.map((q) => q[0])), y0 = Math.min(...p.c.map((q) => q[1])), c = p.c.map(([a, b]) => [a - col, b - y0]), y = drop(out, c, col); out.push({ ...p, c: c.map(([a, b]) => [a + col, b + y]) }); } return out;
  }
  const middle = (p) => [p.c.reduce((s, q) => s + q[0] + 0.5 - W / 2, 0) / p.c.length, p.c.reduce((s, q) => s + q[1] + 0.5, 0) / p.c.length];
  function weight(load) { let m = BODY, x = 0, y = 0; for (const p of load) { const [a, b] = middle(p), k = CARGO[p.id].mass; m += k; x += a * k; y += b * k; } return { m, x: x / m, y: y / m }; }
  const lean = (load, dir, force) => { const w = weight(load); return w.x * dir + w.y * force; }; // dir: 荷物が振られる向き（右が +1）
  const broken = (load) => { const m = fill(load); return load.filter((p, i) => p.id === 'glass' && p.c.some(([x, y]) => { const j = m.get(x + (y + 1) * 10); return j !== undefined && j !== i; })); };
  function run(load, dir, force, limit) {
    let left = [...load]; const fell = [], first = lean(left, dir, force);
    while (left.length && lean(left, dir, force) > limit) { // 振られる側の、高い所にある荷物から落ちる
      const out = left.reduce((a, b) => { const [ax, ay] = middle(a), [bx, by] = middle(b); return bx * dir + by * 1.5 > ax * dir + ay * 1.5 ? b : a; });
      left = left.filter((p) => p !== out); fell.push(out);
    }
    const bad = broken(load).filter((p) => left.includes(p)), total = left.reduce((s, p) => s + (bad.includes(p) ? 0 : CARGO[p.id].value), 0);
    return { total, left, fell, bad, lean: first };
  }
  // でたらめに積む。残りの荷物 [{id,n}] を、入るだけ載せる。keep: 今の向きのまま積もうとする割合（向きを変える手間を減らす）
  function shuffle(load, rest, rnd, keep) { const a = [...rest]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (const p of a) { if (rnd() < 0.12) continue; for (let k = 0; k < 4; k++) { const rot = keep && rnd() < keep ? p.rot : Math.floor(rnd() * 4), col = Math.floor(rnd() * (W - wide(cells(p.id, rot)) + 1)), u = put(load, p.id, rot, col, p.n); if (u) { load = u; break; } } } return load; }
  function solve(load, rest, dir, force, limit, rnd, tries, keep = 0) { let top = null; for (let i = 0; i < tries; i++) { const u = shuffle(load, rest, rnd, keep), v = run(u, dir, force, limit).total; if (!top || v > top.v) top = { v, load: u }; } return top; }
  function cargo(rnd) { const pool = [...IDS], out = []; while (out.length < 8) out.push({ id: pool.splice(Math.floor(rnd() * pool.length), 1)[0], rot: 0, n: out.length }); return out; }
  return { W, H, CARGO, IDS, cells, wide, drop, put, settle, weight, lean, broken, run, solve, cargo };
})();
