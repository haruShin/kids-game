// 試作 a を、腕前の違う操作役に何千回も遊ばせる: node games/game3/src/sim-a.mjs [回数] [操作役の名前の一部]
import fs from 'node:fs';
const src = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const { RULES, TUNING } = new Function(`${src('rules-a.js')}\n${src('tuning-a.js')}\nreturn { RULES, TUNING };`)();
const N = Number(process.argv[2] ?? 1000), { run, grow, offers, start, IDS, CARS, TOP } = RULES, { goals, cap } = TUNING;
const score = (t) => run(t).total;
function tidy(t) { // 入れかえて良くなる間、入れかえ続ける
  let best = score(t), moved = true;
  while (moved) { moved = false; for (let i = 0; i < t.length; i++) for (let j = 0; j < t.length; j++) { if (i === j) continue; const u = [...t]; u.splice(j, 0, u.splice(i, 1)[0]); const s = score(u); if (s > best) { best = s; t = u; moved = true; } } }
  return t;
}
function best(t, opts, rank) { let top = null; for (const o of opts) t.forEach((c, i) => { if (c.id === o.id && (c.lv ?? 1) < TOP) { const u = [...t]; u[i] = { ...c, lv: (c.lv ?? 1) + 1 }; const v = rank ? tidy(u) : u, s = score(v); if (!top || s > top.s) top = { s, v }; } }); for (const o of opts) for (let i = 0; i <= t.length; i++) { if (rank && t.length < cap && i) break; const u = [...t]; if (t.length >= cap) { if (i === t.length) continue; u[i] = o; } else u.splice(i, 0, o); const v = rank ? tidy(u) : u, s = score(v); if (!top || s > top.s) top = { s, v }; } return top.v; }
const PLAY = {
  '適当に選んで最後尾につなぐ': (t, o) => { const c = o[Math.floor(Math.random() * 3)]; if (t.length < cap) return [...t, c]; const u = [...t]; u[Math.floor(Math.random() * cap)] = c; return u; },
  '目の前の売上だけ考える': (t, o) => best(t, o, false),
  '毎回いちばん良く並べかえる': (t, o) => best(t, o, true),
};
const want = { 客車づくし: ['coach', 'sleeper', 'lounge', 'diner'], 貨物づくし: ['freight', 'mail', 'vault', 'coal'], 個室と食堂: ['cabin', 'diner', 'pusher'], 育てる: ['vault', 'twin', 'pusher', 'coal'] };
for (const [name, ids] of Object.entries(want)) PLAY[`作戦「${name}」`] = (t, o) => { const like = o.filter((c) => ids.includes(c.id)); return best(t, like.length ? like : o, true); };
const only = process.argv[3];
for (const [name, pick] of Object.entries(PLAY)) {
  if (only && !name.includes(only)) continue;
  const reach = Array(goals.length + 1).fill(0), sums = goals.map(() => []), have = {}, won = {};
  for (let g = 0; g < N; g++) {
    let t = start(), dead = -1;
    for (let s = 0; s < goals.length; s++) { t = pick(t, offers(Math.random)); const v = score(t); sums[s].push(v); if (v < goals[s] && dead < 0) dead = s; grow(t); }
    const r = dead < 0 ? goals.length : dead; reach[r]++;
    for (const id of new Set(t.map((c) => c.id))) { have[id] = (have[id] ?? 0) + 1; if (dead < 0) won[id] = (won[id] ?? 0) + 1; }
  }
  const win = reach[goals.length] / N; let left = N;
  console.log(`\n${name}: 完走 ${(win * 100).toFixed(1)}%`);
  console.log('  駅ごとに残る割合: ' + goals.map((_, s) => `${Math.round(((left -= reach[s]) / N) * 100)}`).join(' '));
  console.log('  売上の真ん中: ' + sums.map((a) => a.sort((x, y) => x - y)[N >> 1]).join(' '));
  console.log('  最後に編成にある割合/あるときの完走率: ' + IDS.map((id) => `${CARS[id].name}${Math.round(((have[id] ?? 0) / N) * 100)}/${have[id] ? Math.round(((won[id] ?? 0) / have[id]) * 100) : '-'}`).join(' '));
}
