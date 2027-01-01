/* ========== 試作 a の規則。絵も音も使わない。自動で何千回も遊ばせて、強さの偏りを調べるため（sim-a.mjs） ========== */
const RULES = (() => {
  // kind: 客=人を運ぶ / 貨=荷物を運ぶ / 補=手伝う
  const CARS = {
    coach: { name: '客車', kind: '客', text: '+12。隣の「客」1両につき +8' },
    freight: { name: '貨車', kind: '貨', text: '+8。前に続く「貨」1両につき +9' },
    sleeper: { name: '寝台車', kind: '客', text: '後ろの車両1両につき +5' },
    lounge: { name: '展望車', kind: '客', text: '+6。最後尾なら +40' },
    cabin: { name: '個室車', kind: '客', text: '+6。隣に「客」がなければ +22' },
    diner: { name: '食堂車', kind: '補', text: '両隣の「客」の売上を2倍' },
    mail: { name: '郵便車', kind: '貨', text: '編成の車種の数 ×5' },
    vault: { name: '金庫車', kind: '貨', text: '+6。走るたび +5 育つ' },
    coal: { name: '石炭車', kind: '補', text: 'これより後ろの売上を +40%' },
    pusher: { name: '補機', kind: '補', text: 'すぐ後ろの車両が2回働く' },
    twin: { name: '双子車', kind: '補', text: '前の車両と同じ働きをする' },
    bank: { name: '両替車', kind: '補', text: 'ここまでの売上を +30%' },
  };
  const IDS = Object.keys(CARS);
  const kindOf = (c) => (c ? CARS[c.id].kind : '');
  // 先頭から順に働く。steps は、画面で1両ずつ見せるための記録
  function run(train) {
    let sum = 0, boost = 1; const steps = [];
    const n = train.length, kinds = new Set(train.map((c) => c.id)).size;
    for (let i = 0; i < n; i++) {
      let role = train[i], lv = role.lv ?? 1; for (let j = i; role && role.id === 'twin';) { role = train[--j]; if (role && role.id !== 'twin') lv += (role.lv ?? 1) - 1; } // 双子車は、前の車両の役をする
      const times = i > 0 && train[i - 1].id === 'pusher' ? 1 + (train[i - 1].lv ?? 1) : 1;
      for (let k = 0; k < times; k++) {
        const s = { i, add: 0, boost: 0, note: '', from: [], again: k > 0 };
        if (role?.id === 'coal') { boost += 0.4 + (lv - 1) * 0.2; s.boost = boost; s.note = '勢い'; }
        else if (role?.id === 'bank') { s.add = Math.round(sum * (0.3 + (lv - 1) * 0.15)); s.note = `+${30 + (lv - 1) * 15}%`; }
        else if (role && role.id !== 'diner' && role.id !== 'pusher') {
          const near = [i - 1, i + 1].filter((j) => train[j]); let v = 0;
          if (role.id === 'coach') { const c = near.filter((j) => kindOf(train[j]) === '客'); v = 12 + c.length * 8; s.from.push(...c); }
          if (role.id === 'freight') { v = 8; for (let j = i - 1; j >= 0 && kindOf(train[j]) === '貨'; j--) { v += 9; s.from.push(j); } }
          if (role.id === 'sleeper') v = (n - 1 - i) * 5;
          if (role.id === 'lounge') v = i === n - 1 ? 40 : 6;
          if (role.id === 'cabin') v = near.some((j) => kindOf(train[j]) === '客') ? 6 : 22;
          if (role.id === 'mail') v = kinds * 5;
          if (role.id === 'vault') v = 6 + (role.grown ?? 0) * 5;
          v *= 1 + (lv - 1) * 0.6;
          let by = 1; if (kindOf(role) === '客') for (const j of near) if (train[j].id === 'diner') { by *= 2 + ((train[j].lv ?? 1) - 1) * 0.5; s.from.push(j); }
          if (by > 1) { v *= by; s.note = `×${+by.toFixed(1)}`; }
          s.add = Math.round(v * boost);
        }
        sum += s.add; s.sum = sum; steps.push(s);
      }
    }
    return { total: sum, steps };
  }
  const TOP = 3; // 同じ車種を重ねると上がる段の、いちばん上
  const grow = (train) => { for (const c of train) if (c.id === 'vault') c.grown = (c.grown ?? 0) + 1; };
  function offers(rnd) { const pool = [...IDS], out = []; while (out.length < 3) out.push({ id: pool.splice(Math.floor(rnd() * pool.length), 1)[0] }); return out; }
  const start = () => [{ id: 'coach' }, { id: 'freight' }];
  return { CARS, IDS, TOP, run, grow, offers, start };
})();
