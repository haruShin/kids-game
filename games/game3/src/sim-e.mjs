// 試作 e の改良の強さと、完走率を測る: node games/game3/src/sim-e.mjs worth|play [回数] [何通り試して積むか] [買い方]
import fs from 'node:fs';
const src = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const { RULES: R, TUNING: T } = new Function(`${src('rules-e.js')}\n${src('tuning-e.js')}\nreturn { RULES, TUNING };`)();
const [, , mode, n = '60', tr = '12', how = 'なし'] = process.argv, N = +n, tries = +tr, rnd = Math.random, ids = Object.keys(R.GEAR);
const SET = { 割増: ['bulk', 'rush'], 安定: ['low', 'spring', 'heavy', 'guard'], 詰め込み: ['tall', 'glass', 'rush'] }; // 買い方。慎重=残高を見て何でも、早め=6区間目までに何でも
const deal = (s) => { const cargo = T.first[s] ? T.first[s].map((id, k) => ({ id, rot: 0, n: k })) : R.cargo(rnd), dir = rnd() < 0.5 ? 1 : -1, f = T.curve[s], lim = f ? T.limit : Infinity; R.equip([]); return { cargo, dir, f, lim, best: R.solve([], cargo, dir, f, lim, rnd, 200).v }; };
const earn = (d, own) => { R.equip(own); return R.solve([], d.cargo, d.dir, d.f, d.lim, rnd, tries).v; };
if (mode === 'worth') { // 同じ荷物で、改良があるときとないときの売上の差。4〜8区間目の平均
  const gain = Object.fromEntries(ids.map((i) => [i, 0])); let base = 0, c = 0;
  for (let g = 0; g < N; g++) for (let s = 3; s < T.legs; s++) { const d = deal(s), b = (earn(d, []) + earn(d, [])) / 2; base += b; c++; for (const i of ids) gain[i] += earn(d, [i]) - b; }
  console.log(`${tries}通り: 改良なしの売上 ${(base / c).toFixed(0)}。1区間あたりの増え方  ` + ids.map((i) => `${R.GEAR[i].name} ${(gain[i] / c).toFixed(1)}`).join('  '));
} else {
  const reach = Array(T.legs + 1).fill(0), purses = Array.from({ length: T.legs }, () => []), had = {}, won = {}; let bought = 0;
  for (let g = 0; g < N; g++) {
    let purse = T.purse, own = [], s = 0;
    for (; s < T.legs; s++) {
      if (s >= T.shop && how !== 'なし' && !(how !== '慎重' && s > 5)) { const pool = ids.filter((i) => !own.includes(i)).sort(() => rnd() - 0.5).slice(0, 3).sort((a, b) => (SET[how] ?? []).includes(b) - (SET[how] ?? []).includes(a)), can = pool.filter((i) => R.GEAR[i].price <= purse - 25), pick = ids.includes(how) ? can.find((i) => i === how) : can[0]; if (pick) { own.push(pick); purse -= R.GEAR[pick].price; bought++; } }
      const d = deal(s); purse += earn(d, own) - Math.round(d.best * T.quota[s]); if (purse < 0) { if (s < T.first.length) purse = 0; else break; } purses[s].push(purse);
    }
    reach[s]++; for (const i of own) { had[i] = (had[i] ?? 0) + 1; if (s === T.legs) won[i] = (won[i] ?? 0) + 1; }
  }
  let left = N; console.log(`${how} ${tries}通り: 完走 ${Math.round((reach[T.legs] / N) * 100)}%  残る割合 ${purses.map((_, s) => Math.round(((left -= reach[s]) / N) * 100)).join(' ')}  貯金の真ん中 ${purses.map((a) => a.sort((x, y) => x - y)[a.length >> 1] ?? '-').join(' ')}  買った数 ${(bought / N).toFixed(1)}  ${ids.filter((i) => had[i]).map((i) => `${R.GEAR[i].name}${Math.round(((won[i] ?? 0) / had[i]) * 100)}`).join(' ')}`);
}
