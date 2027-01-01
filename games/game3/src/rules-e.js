/* ========== 試作 e の規則。c の規則に、貨車の改良を足した。絵も音も使わない ========== */
const RULES = (() => {
  const W = 5, BODY = 5; // 荷台のマス目（横・高さ）と、貨車そのものの重さ
  // 改良。price は、強さを自動で測って決めた（sim-e.mjs）
  const GEAR = {
    low: { name: '低い荷台', text: '重心が下がり、傾きにくい', price: 28 },
    spring: { name: '強いばね', text: '崩れる限界が上がる', price: 22 },
    heavy: { name: '重い台車', text: '荷物の偏りが効きにくい', price: 22 },
    tall: { name: '高いあおり', text: '荷台が5段になる', price: 22 },
    glass: { name: 'ガラスの固定', text: '上に載せても割れない', price: 22 },
    guard: { name: '落下よけ', text: '毎回1つ、落ちる荷物を守る', price: 28 },
    bulk: { name: '重量割増', text: '重さ7以上の売上 +20%', price: 60 },
    rush: { name: '急ぎ便', text: '重さ3以下の売上 +25%', price: 60 },
  };
  let own = new Set(); // 今つけている改良
  const equip = (list) => { own = new Set(list); }, tall = () => (own.has('tall') ? 5 : 4);
  const value = (id) => { const { mass, value: v } = CARGO[id]; return Math.round(v * (mass >= 7 && own.has('bulk') ? 1.2 : mass <= 3 && own.has('rush') ? 1.25 : 1)); };
  const edge = (limit) => limit + (own.has('spring') ? 0.35 : 0);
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
    const H = tall(); let y = H + 4; while (free(y - 1)) y--;
    return c.some(([, b]) => y + b >= H) ? -1 : y;
  }
  const put = (load, id, rot, col, n) => { const c = cells(id, rot), y = drop(load, c, col); return y < 0 ? null : [...load, { id, rot, n, c: c.map(([a, b]) => [a + col, b + y]) }]; };
  function settle(load) { // 下から順に落とし直す
    let out = []; for (const p of [...load].sort((a, b) => Math.min(...a.c.map((q) => q[1])) - Math.min(...b.c.map((q) => q[1])))) { const col = Math.min(...p.c.map((q) => q[0])), y0 = Math.min(...p.c.map((q) => q[1])), c = p.c.map(([a, b]) => [a - col, b - y0]), y = drop(out, c, col); out.push({ ...p, c: c.map(([a, b]) => [a + col, b + y]) }); } return out;
  }
  const middle = (p) => [p.c.reduce((s, q) => s + q[0] + 0.5 - W / 2, 0) / p.c.length, p.c.reduce((s, q) => s + q[1] + 0.5, 0) / p.c.length];
  function weight(load) { let m = BODY + (own.has('heavy') ? 18 : 0), x = 0, y = 0; for (const p of load) { const [a, b] = middle(p), k = CARGO[p.id].mass; m += k; x += a * k; y += b * k; } return { m, x: x / m, y: Math.max(0, y / m - (own.has('low') ? 0.65 : 0)) }; }
  const lean = (load, dir, force) => { const w = weight(load); return w.x * dir + w.y * force; }; // dir: 荷物が振られる向き（右が +1）
  const broken = (load) => { if (own.has('glass')) return []; const m = fill(load); return load.filter((p, i) => p.id === 'glass' && p.c.some(([x, y]) => { const j = m.get(x + (y + 1) * 10); return j !== undefined && j !== i; })); };
  function run(load, dir, force, limit) {
    let left = [...load], kept = null; const fell = [], first = lean(left, dir, force); limit = edge(limit);
    while (left.length && lean(left, dir, force) > limit) { // 振られる側の、高い所にある荷物から落ちる
      const out = left.reduce((a, b) => { const [ax, ay] = middle(a), [bx, by] = middle(b); return bx * dir + by * 1.5 > ax * dir + ay * 1.5 ? b : a; });
      left = left.filter((p) => p !== out); if (own.has('guard') && !kept) kept = out; else fell.push(out); // 守った荷物は、別に運ばれて売上になる
    }
    const bad = broken(load).filter((p) => left.includes(p)), total = left.reduce((s, p) => s + (bad.includes(p) ? 0 : value(p.id)), 0) + (kept ? value(kept.id) : 0);
    return { total, left, fell, bad, kept, lean: first };
  }
  // でたらめに積む。残りの荷物 [{id,n}] を、入るだけ載せる。keep: 今の向きのまま積もうとする割合（向きを変える手間を減らす）
  function shuffle(load, rest, rnd, keep) { const a = [...rest]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (const p of a) { if (rnd() < 0.12) continue; for (let k = 0; k < 4; k++) { const rot = keep && rnd() < keep ? p.rot : Math.floor(rnd() * 4), col = Math.floor(rnd() * (W - wide(cells(p.id, rot)) + 1)), u = put(load, p.id, rot, col, p.n); if (u) { load = u; break; } } } return load; }
  function solve(load, rest, dir, force, limit, rnd, tries, keep = 0) { let top = null; for (let i = 0; i < tries; i++) { const u = shuffle(load, rest, rnd, keep), v = run(u, dir, force, limit).total; if (!top || v > top.v) top = { v, load: u }; } return top; }
  function cargo(rnd) { const pool = [...IDS], out = []; while (out.length < 8) out.push({ id: pool.splice(Math.floor(rnd() * pool.length), 1)[0], rot: 0, n: out.length }); return out; }
  return { W, tall, CARGO, IDS, GEAR, equip, value, edge, cells, wide, drop, put, settle, weight, lean, broken, run, solve, cargo };
})();
