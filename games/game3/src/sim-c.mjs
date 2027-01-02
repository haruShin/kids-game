// 試作 c を、ていねいさの違う操作役に遊ばせる: node games/game3/src/sim-c.mjs [回数] [何通り試して選ぶか]
import fs from 'node:fs';
const src = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const { RULES, TUNING } = new Function(`${src('rules-c.js')}\n${src('tuning-c.js')}\nreturn { RULES, TUNING };`)();
const N = Number(process.argv[2] ?? 200), tries = Number(process.argv[3] ?? 10), T = TUNING, rnd = Math.random;
const reach = Array(T.legs + 1).fill(0), sums = Array.from({ length: T.legs }, () => []); let spill = 0, rides = 0, full = 0;
for (let g = 0; g < N; g++) {
  let purse = T.purse, s = 0;
  for (; s < T.legs; s++) {
    const cargo = RULES.cargo(rnd), dir = rnd() < 0.5 ? 1 : -1, f = T.curve[s], best = RULES.solve([], cargo, dir, f, T.limit, rnd, 300).v, goal = Math.round(best * T.quota[s]);
    const me = RULES.solve([], cargo, dir, f, T.limit, rnd, tries), r = RULES.run(me.load, dir, f, T.limit);
    rides++; if (r.fell.length) spill++; if (best >= cargo.reduce((a, c) => a + RULES.CARGO[c.id].value, 0)) full++;
    sums[s].push(r.total / best); purse += r.total - goal; if (purse < 0) break;
  }
  reach[s]++;
}
let left = N;
console.log(`${tries}通り試して選ぶ: 完走 ${Math.round((reach[T.legs] / N) * 100)}%  残る割合 ${sums.map((_, s) => Math.round(((left -= reach[s]) / N) * 100)).join(' ')}  最善に対する割合 ${sums.map((a) => (a.length ? a.sort((x, y) => x - y)[a.length >> 1].toFixed(2) : '-')).join(' ')}  荷崩れ ${Math.round((spill / rides) * 100)}%  全部載せられる区間 ${Math.round((full / rides) * 100)}%`);
