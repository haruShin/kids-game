// 線路・地形・景色。長さの単位は車両1両ぶん（=1）。xは進む向き、yは高さ、zは手前。
// 試作 f 用。world-b.js に、複線（対向列車の線路）と、車の通りを足したもの
// もり(0) → まち(70) → うみ(140) → もり… と、ぐるっとつながった1本の線路
import * as THREE from 'three';
import { Geo, material } from './geo.js';

export const LEG = 70, SPAN = LEG * 3, HALT = 2.2, JOINT = -8.8; // 駅の中心から見た、機関車が止まる所と、つなぐ所
export const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
export const mod = (x, m) => ((x % m) + m) % m;
const lerp = (a, b, u) => a + (b - a) * u, TAU = Math.PI * 2;
const rand = (a, b, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

// 駅と駅の間に、線路が2本ある。0=手前の道 / 1=奥の道。駅を出てすぐ分かれ、次の駅の前で1本に戻る
export const FORK = 7, MERGE = 61; // 分かれる所と、戻る所（駅から見た位置）
const FAR = 9.5, BEND = [
  [[8, 0], [17, 2.5], [27, 2], [43, 2], [52, 2.5], [60, 0]],
  [[8, 0], [15, 1], [25, 3], [35, 2.5], [52, 2.5], [60, 0]],
  [[8, 0], [18, 2.5], [28, 1], [47, 1], [52, 2], [60, 0]],
];
const HILLS = [ // 坂: 中心, 半分の幅, 高さ。[手前の道, 奥の道]
  [[24, 9, 3], [49.5, 6.5, 1.7], [LEG + 27, 9, 3.2], [LEG * 2 + 25, 9, 2.6]],
  [[35, 17, 5], [LEG + 22, 4.5, 1.3], [LEG + 31, 4.5, 1.8], [LEG + 40, 4, 1.3]], // 雪山 / 遊園地の小さな山3つ
];
const TUNNELS = [[35, 41], [LEG * 2 + 41, LEG * 2 + 47]]; // 抜けると景色が変わる（手前の道だけ）
const ROADS = [LEG + 39.5, LEG * 2 + 37]; // 踏切（手前の道だけ）
const RIVER = LEG + 48; // 鉄橋
export const PAIR = 2.35; // 複線: どの道も、すぐ奥に対向列車の線路がある。駅では、ホームをはさんだ向こう側
export const STREETS = [{ a: LEG + 22.5, b: LEG + 43, t: LEG + 39.5, z: -4.7 }, { a: LEG * 2 + 21, b: LEG * 2 + 39.2, t: LEG * 2 + 37, z: -4.7 }]; // 車の走る通り。a〜bの東西の道に、踏切の道tがつながる
export const WHEEL = { x: LEG + 33, z: -16.5, y: 4.1, r: 3.3 }, WHALE = { x: LEG * 2 + 31, z: -14.5 }; // 奥の道の見どころ

const wind = (u, b) => { for (let i = 1; i < b.length; i++) if (u < b[i][0]) return lerp(b[i - 1][1], b[i][1], smooth(b[i - 1][0], b[i][0], u)); return 0; };
export function bend(x, r = 0) { x = mod(x, SPAN); const u = x % LEG; return r ? -FAR * smooth(FORK, 25, u) * (1 - smooth(45, MERGE, u)) : wind(u, BEND[Math.floor(x / LEG)]); }
export function rise(x, r = 0) { x = mod(x, SPAN); let y = 0; for (const [c, w, h] of HILLS[r]) if (Math.abs(x - c) < w) y += h * Math.cos((x - c) / w * Math.PI / 2) ** 2; return y; }
const split = (x) => { const u = mod(x, LEG); return u > FORK && u < MERGE; };

/* 走る道のり: 出発した駅を0として、選んだ道に沿って測る。駅の前後はまっすぐで、どちらの道も同じ */
const ROUTES = [0, 1, 2].map((k) => [0, 1].map((r) => { const s = [0]; for (let i = 1; i <= LEG * 10; i++) { const a = k * LEG + (i - 1) / 10, b = i === LEG * 10 ? a + 0.0999 : k * LEG + i / 10; s.push(s[i - 1] + Math.hypot(0.1, bend(b, r) - bend(a, r), rise(b, r) - rise(a, r))); } return s; }));
const rail = { leg: 0, r: 0, s: ROUTES[0][0] };
export function setRail(leg, r) { rail.leg = leg; rail.r = r; rail.s = ROUTES[leg % 3][r]; }
export const railLength = () => rail.s[LEG * 10], way = () => rail.r;
export function xAt(s) {
  const o = rail.leg * LEG, p = rail.s, end = p[LEG * 10]; if (s <= 0) return o + s; if (s >= end) return o + LEG + s - end;
  let a = 0, b = LEG * 10; while (b - a > 1) { const m = (a + b) >> 1; if (p[m] <= s) a = m; else b = m; } return o + (a + (s - p[a]) / (p[b] - p[a])) / 10;
}
export const sAt = (x) => { const u = x - rail.leg * LEG, p = rail.s; if (u <= 0) return u; if (u >= LEG) return p[LEG * 10] + u - LEG; const i = Math.floor(u * 10); return lerp(p[i], p[Math.min(i + 1, LEG * 10)], u * 10 - i); };
export const pointAt = (s) => { const x = xAt(s); return new THREE.Vector3(x, rise(x, rail.r), bend(x, rail.r)); };
export const inTunnel = (x) => rail.r === 0 && TUNNELS.some(([a, b]) => { const u = mod(x, SPAN); return u > a && u < b; });
export const zoneAt = (x) => { x = mod(x, SPAN); return x < 38 || x > 185 ? 0 : x < 117 ? 1 : 2; }; // 0もり 1まち 2うみ
const near = (c, x) => c + Math.round((x - c) / SPAN) * SPAN;

const shore = (x) => { const u = mod(x, SPAN); return 6.8 + 34 * (1 - smooth(119, 130, u)) + 34 * smooth(187, 199, u); }; // 海は線路の奥にある
const seaward = (x, z) => -z - shore(x);
const wave = (k, x) => (TAU * k * x) / SPAN;
const lumps = (x, z) => 0.55 * Math.sin(wave(17, x) + 0.37 * z) + 0.5 * Math.sin(-wave(11, x) + 0.53 * z + 1) + 0.3 * Math.sin(wave(31, x) + 0.9 * z);
const band = (z, c) => Math.max(0, z - c, c - PAIR - z); // 複線の帯からの遠さ
const street = (u, z) => STREETS.find((q) => u > q.a - 2.6 && u < q.b + 2.6 && Math.abs(z - q.z) < 2.6);
export function ground(x, z) {
  const u = mod(x, SPAN), two = split(x), d0 = band(z, bend(x)), d1 = two ? band(z, bend(x, 1)) : 99, d = Math.min(d0, d1), r = rise(x), r1 = two ? rise(x, 1) : 0, st = Math.abs(u - Math.round(u / LEG) * LEG), town = zoneAt(x) === 1 ? 0.35 : 1;
  let y = lumps(x, z) * smooth(2.5, 9, d) * 0.7 * smooth(8, 16, st + d * 0.5) * town;
  const sea = seaward(x, z); y += smooth(15, 40, -z) * (6 + 3.2 * lumps(x * 1.7, z * 0.6)) * (1 - smooth(-9, 0, sea)); // 遠くの山
  y += r * (1 - smooth(1.2, 8.5, d0)) + r1 * (1 - smooth(1.2, 9.5, d1)); // 坂は、線路だけでなく丘ごと盛り上がる
  y = lerp(r - 0.07, y, smooth(0.75, 2, d0)); if (two) y = lerp(r1 - 0.07, y, smooth(0.75, 2, d1));
  const st1 = street(u, z); if (st1) { const q = st1.z, h = r * (1 - smooth(1.2, 8.5, band(q, bend(x)))) + r1 * (1 - smooth(1.2, 9.5, band(q, bend(x, 1)))); y = lerp(h, y, Math.max(smooth(1.1, 2.3, Math.abs(z - q)), smooth(1.2, 2.4, Math.max(st1.a - u, u - st1.b)))); } // 通りは、幅の分だけ平ら
  const river = 1 - smooth(1.3, 3, Math.abs(u - RIVER + 0.4 * Math.sin(z * 0.5))); y = lerp(y, -1.15, river * smooth(-34, -20, z));
  if (sea > -2.5) y = lerp(Math.max(y, 0.05), -1.4, smooth(-1.6, 2.2, sea));
  return y;
}
const TINT = [['#8cc665', '#a6d678'], ['#b3cf8c', '#c6d89f'], ['#efdca6', '#f7e8bd']];
const A = new THREE.Color(), B = new THREE.Color();
function soil(x, z, y, steep) {
  const u = mod(x, SPAN), k = zoneAt(x), pick = (c, i) => c.set(TINT[i][rand(Math.round(x), Math.round(z)) > 0.5 ? 1 : 0]);
  pick(A, k); for (const [c, a, b] of [[38, 0, 1], [117, 1, 2], [185, 2, 0]]) if (Math.abs(u - c) < 4) { pick(A, a); A.lerp(pick(B, b), smooth(c - 4, c + 4, u)); }
  if (y > 0.5) A.lerp(B.set('#79b85c'), smooth(0.4, 2, y) * (k === 2 ? 0.7 : 0.45)); // 丘は草の色
  if (u > 12 && u < 58 && z < 0) A.lerp(B.set('#fbfdff'), smooth(0.7, 1.9, y) * (1 - smooth(-3.5, -1, z))); // 雪山
  if (y > 5.5) A.lerp(B.set('#ffffff'), smooth(6.5, 8.5, y));
  if (y < -0.1) A.lerp(B.set('#d9c48e'), 0.8);
  return A.lerp(B.set('#a07a4d'), smooth(0.45, 0.95, steep) * 0.75); // 急な所は土が見える
}

/* ---------- 景色の部品 ---------- */
const shade = (c, f) => '#' + new THREE.Color(c).multiplyScalar(f).getHexString();
const PROP = { // h=高さ。手前に置くとき、列車を隠さない距離の計算に使う
  pine: { h: 2.3, put(g, x, y, z, r) { const s = 0.85 + r * 0.6, c = r > 0.5 ? '#2f8f5a' : '#3f8a48'; g.put('post', '#7a5233', x, y + 0.2 * s, z, 0.16 * s, 0.5 * s, 0.16 * s); [[0.62, 1.05, 0.8], [1.02, 0.82, 0.72], [1.4, 0.56, 0.62]].forEach(([h, w, t], i) => g.put('cone', shade(c, 0.85 + i * 0.14), x, y + h * s, z, w * s, t * s, w * s, r * 6 + i)); } },
  tree: { h: 1.7, put(g, x, y, z, r) { const s = 0.8 + r * 0.5, c = r > 0.82 ? '#eda63c' : r > 0.4 ? '#58ad4c' : '#7cc257'; g.put('post', '#84583a', x, y + 0.3 * s, z, 0.17 * s, 0.7 * s, 0.17 * s); g.put('rock', c, x, y + 1 * s, z, 0.95 * s, 0.9 * s, 0.95 * s, r * 6); g.put('rock', shade(c, 0.9), x + 0.3 * s, y + 0.8 * s, z + 0.12 * s, 0.6 * s, 0.55 * s, 0.6 * s, r * 9); g.put('rock', shade(c, 1.08), x - 0.22 * s, y + 1.25 * s, z + 0.1 * s, 0.55 * s, 0.5 * s, 0.55 * s, r * 4); } },
  bush: { h: 0.4, put(g, x, y, z, r) { for (const [a, b, s] of [[-0.18, 0, 0.36], [0.17, 0.06, 0.4], [0, -0.12, 0.44]]) g.put('rock', r > 0.5 ? '#5da14b' : '#6fb258', x + a, y + 0.12, z + b, s, s * 0.85, s, r * 7 + a * 9); if (r > 0.4) for (const [a, b] of [[-0.16, 0.16], [0.18, 0.22], [0.02, 0.1]]) g.put('rock', '#e6566f', x + a, y + 0.27, z + b, 0.07, 0.07, 0.07); } },
  flower: { h: 0.2, put(g, x, y, z, r) { const c = ['#ffffff', '#ffd34d', '#f28bb0'][Math.floor(r * 3)]; for (let i = 0; i < 5; i++) { const a = x + (i - 2) * 0.18, b = z + (rand(i, r) - 0.5) * 0.5; g.box('#4d8f43', a, y + 0.06, b, 0.02, 0.14, 0.02); g.put('rock', c, a, y + 0.15, b, 0.1, 0.07, 0.1); } } },
  stone: { h: 0.4, put(g, x, y, z, r) { g.put('rock', '#a9aaa2', x, y + 0.1, z, 0.55, 0.4, 0.45, r * 6); g.put('rock', '#bdbdb4', x + 0.32, y + 0.05, z + 0.1, 0.28, 0.22, 0.28, r * 3); } },
  house: { h: 1.7, put(g, x, y, z, r) {
    const c = ['#f8ecd2', '#f4cfab', '#e2ecef', '#f6dcd8'][Math.floor(r * 4)], f = ['#d0523d', '#3f7ea3', '#8264a8', '#4b9466'][Math.floor(r * 13) % 4], w = 1.35, d = 1.1, h = 0.85;
    g.stand('#a9a294', x, y - 0.5, z, w + 0.08, 0.56, d + 0.08); g.stand(c, x, y, z, w, h, d); g.put('prism', f, x, y + h + 0.3, z, w + 0.26, 0.62, d + 0.34).put('prism', c, x, y + h + 0.24, z, w + 0.01, 0.58, d);
    g.stand('#9a6a55', x + 0.38, y + h + 0.2, z - 0.16, 0.18, 0.62, 0.18); g.stand('#8a5a3b', x, y, z + d / 2, 0.26, 0.48, 0.05); g.stand('#d8d0c0', x, y - 0.02, z + d / 2 + 0.1, 0.36, 0.06, 0.2);
    for (const i of [-1, 1]) { g.box('#ffffff', x + i * 0.43, y + 0.48, z + d / 2, 0.3, 0.3, 0.04); g.box('#7fc4e4', x + i * 0.43, y + 0.48, z + d / 2 + 0.01, 0.22, 0.22, 0.05); g.box('#ffffff', x - w / 2, y + 0.48, z + i * 0.26, 0.04, 0.3, 0.3); g.box('#7fc4e4', x - w / 2 - 0.01, y + 0.48, z + i * 0.26, 0.05, 0.22, 0.22); }
  } },
  tower: { h: 3.6, put(g, x, y, z, r) {
    const n = 4 + Math.floor(r * 4), h = n * 0.48 + 0.3, c = ['#d59a7c', '#93b0c4', '#e3c98f', '#b3c2a4'][Math.floor(r * 17) % 4];
    g.stand('#97958c', x, y - 0.5, z, 1.38, 0.62, 1.28); g.stand(c, x, y, z, 1.3, h, 1.2); g.stand(shade(c, 0.8), x, y + h, z, 1.4, 0.1, 1.3); g.stand('#b9bcbc', x + 0.25, y + h + 0.1, z - 0.2, 0.45, 0.25, 0.4);
    for (let i = 0; i < n; i++) for (const j of [-1, 0, 1]) { const lit = rand(i, j, r) > 0.4 ? '#fff0b8' : '#79b4d2'; g.box(lit, x + j * 0.4, y + 0.42 + i * 0.48, z + 0.6, 0.24, 0.27, 0.04); g.box(lit, x - 0.65, y + 0.42 + i * 0.48, z + j * 0.37, 0.04, 0.27, 0.22); }
  } },
  shop: { h: 1.1, put(g, x, y, z, r) { const c = r > 0.5 ? '#e4572e' : '#2e9a8f'; g.stand('#a9a294', x, y - 0.5, z, 1.4, 0.55, 1); g.stand('#fbf1dc', x, y, z, 1.35, 0.95, 0.95); g.stand('#8a7f70', x, y + 0.95, z, 1.42, 0.08, 1.02); g.box('#8fd0ea', x + 0.2, y + 0.4, z + 0.48, 0.75, 0.42, 0.04); g.stand('#8a5a3b', x - 0.45, y, z + 0.48, 0.24, 0.55, 0.04); for (let i = 0; i < 6; i++) g.box(i % 2 ? '#ffffff' : c, x - 0.56 + i * 0.225, y + 0.78, z + 0.64, 0.225, 0.04, 0.42, 0, 0.45); } },
  lamp: { h: 1.2, put(g, x, y, z) { g.put('post', '#4b5a63', x, y + 0.5, z, 0.06, 1.1, 0.06); g.put('ball', '#fff0b0', x, y + 1.1, z, 0.2, 0.2, 0.2); } },
  palm: { h: 1.9, put(g, x, y, z, r) { const s = 0.9 + r * 0.4, b = r > 0.5 ? 1 : -1; let tx = x, ty = y; for (let i = 0; i < 5; i++) { g.put('post', i % 2 ? '#a9794a' : '#b98957', x + b * i * i * 0.022 * s, y + (0.14 + i * 0.3) * s, z, 0.17 - i * 0.012, 0.34 * s, 0.17 - i * 0.012, 0, 0, -b * i * 0.07); tx = x + b * i * i * 0.026 * s; ty = y + (0.32 + i * 0.3) * s; } for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + r, c = i % 2 ? '#4fae5c' : '#3f9a50'; g.box(c, tx + Math.cos(a) * 0.3 * s, ty + 0.05, z - Math.sin(a) * 0.3 * s, 0.62 * s, 0.04, 0.2 * s, a, 0, 0.12); g.box(c, tx + Math.cos(a) * 0.72 * s, ty - 0.1, z - Math.sin(a) * 0.72 * s, 0.42 * s, 0.04, 0.15 * s, a, 0, -0.7); } for (const a of [0, 2, 4]) g.put('ball', '#7a5233', tx + Math.cos(a) * 0.1, ty - 0.05, z + Math.sin(a) * 0.1, 0.13, 0.13, 0.13); } },
  parasol: { h: 0.9, put(g, x, y, z, r) { const c = r > 0.5 ? '#e4572e' : '#2e86ab'; g.put('post', '#ffffff', x, y + 0.4, z, 0.04, 0.9, 0.04); g.put('cone', c, x, y + 0.88, z, 0.95, 0.26, 0.95); g.put('cone', '#ffffff', x, y + 0.94, z, 0.5, 0.16, 0.5); g.box(r > 0.5 ? '#6ec1c7' : '#ffd166', x + 0.45, y + 0.06, z + 0.1, 0.3, 0.05, 0.75, 0.3); } },
  shell: { h: 0.15, put(g, x, y, z, r) { g.put('rock', r > 0.5 ? '#f7b7a3' : '#ffffff', x, y + 0.03, z, 0.14, 0.08, 0.12); g.put('rock', '#e8d3a0', x + 0.35, y + 0.02, z + 0.2, 0.1, 0.06, 0.1); } },
  boat: { h: 1.4, put(g, x, y, z, r) { const c = r > 0.5 ? '#d64933' : '#3a6ea5'; y = -0.45; g.box(c, x, y + 0.1, z, 0.9, 0.24, 0.42); g.put('cone', c, x + 0.6, y + 0.1, z, 0.34, 0.44, 0.42, 0, 0, -Math.PI / 2); g.box('#f3e3c4', x, y + 0.23, z, 0.82, 0.04, 0.34); g.put('post', '#8a6a4a', x, y + 0.8, z, 0.05, 1.3, 0.05); g.put('prism', '#ffffff', x + 0.27, y + 0.85, z, 0.03, 1, 0.55, Math.PI / 2 + 0.3); g.put('prism', '#ffd166', x - 0.2, y + 0.75, z, 0.03, 0.75, 0.4, Math.PI / 2 + 0.3); } },
};
const MIX = [ // 景色ごとの、置く物の割合
  [['pine', 0.46], ['tree', 0.7], ['bush', 0.8], ['flower', 0.93], ['stone', 1]],
  [['house', 0.44], ['tower', 0.64], ['shop', 0.74], ['tree', 0.88], ['lamp', 0.94], ['bush', 1]],
  [['palm', 0.34], ['parasol', 0.48], ['house', 0.6], ['bush', 0.75], ['shell', 1]],
];
function propAt(i, j) {
  const CELL = 1.75, m = mod(i, SPAN / CELL), a = rand(m, j), b = rand(m, j, 1), r = rand(m, j, 2), x = m * CELL + (a - 0.5) * 0.7, z = j * 1.8 + (b - 0.5) * 0.7, k = zoneAt(x), sx = x - Math.round(x / LEG) * LEG;
  if (z > -7.2 && z < 2.6 && sx > -14 && sx < 7) return null; // 駅のまわり
  if (z > 0 && z < 2.6 && sx > -12 && sx < 6) return null;
  if (z > 0 && z < 9 && sx > -16 && sx < 8) { if (rand(m, j, 5) > 0.5) return null; return { x, z, r, kind: ['flower', 'bush', 'shell'][k] }; }
  if (ROADS.some((q) => Math.abs(x - q) < 1.7)) return null;
  if (Math.abs(x - RIVER) < 4.2) return null;
  for (const [p, q] of TUNNELS) { const c = (p + q) / 2; if (Math.hypot((x - c) / 5.2, (z - bend(c) + PAIR / 2) / 6.8) < 1) return null; }
  if (sx > 9.5 && sx < 16 && z > -9 && z < 6) return null; // 看板のまわり
  if (Math.hypot(x - WHEEL.x, (z - WHEEL.z) * 1.2) < 6) return null; // 観覧車のまわり
  if (STREETS.some((q) => x > q.a - 2.4 && x < q.b + 2.4 && Math.abs(z - q.z) < 2.3)) return null; // 通り
  const sea = seaward(x, z); if (sea > -2 && split(x) && (z > bend(x, 1) - 7.5 || Math.abs(x - WHALE.x) < 7)) return null; if (sea > -2) return sea > 3 && z < -26.5 && a > 0.8 ? { x, z, r, kind: 'boat' } : null;
  const pick = rand(m, j, 3); let kind = MIX[k].find(([, p]) => pick < p)[0];
  if (z < -20) { if (k === 1 && z < -27) kind = 'pine'; if (ground(x, z) > 6) return null; }
  for (const x2 of [x - 1, x, x + 1]) {
    const z1 = split(x2) ? bend(x2, 1) : bend(x2); if (band(z, bend(x2)) < 1.9 || band(z, z1) < 1.9) return null;
    if (split(x2) && rise(x2, 1) > 0.9 && k === 0 && z < -1.5 && z > z1) return null; // 雪の上には草花を置かない
    if (z > Math.min(z1, bend(x2))) { kind = ['flower', 'bush', 'shell'][k]; if (r > 0.75) return null; }
  }
  return { x, z, r, kind };
}

/* ---------- 区画ごとに1つの形にまとめる ---------- */
export const CHUNK = 14;
const ROWS = (() => { const z = []; for (let v = -46; v < -20; v += 3) z.push(v); for (let v = -19; v < -13; v += 1.5) z.push(v); for (let v = -13; v < 9; v += 0.6) z.push(v); for (let v = 9; v <= 34; v += 2.5) z.push(v); return z; })();
function buildChunk(n) {
  const x0 = n * CHUNK, p = [], nn = [], c = [], g = new Geo(), step = 0.7, cols = Math.round(CHUNK / step); g.fine = 0.75;
  const at = [], E = 0.12;
  for (let i = 0; i <= cols; i++) for (const z of ROWS) {
    const x = x0 + i * step, y = ground(x, z), dx = (ground(x + E, z) - ground(x - E, z)) / (2 * E), dz = (ground(x, z + E) - ground(x, z - E)) / (2 * E), l = Math.hypot(dx, 1, dz), k = soil(x, z, y, Math.hypot(dx, dz));
    at.push([x, y, z, -dx / l, 1 / l, -dz / l, k.r, k.g, k.b]);
  }
  const R = ROWS.length, tri = (q) => { p.push(q[0], q[1], q[2]); nn.push(q[3], q[4], q[5]); c.push(q[6], q[7], q[8]); };
  for (let i = 0; i < cols; i++) for (let j = 0; j < R - 1; j++) { const a = at[i * R + j], b = at[i * R + j + 1], d = at[(i + 1) * R + j], e = at[(i + 1) * R + j + 1]; [a, b, d, d, b, e].forEach(tri); }
  g.p = p; g.n = nn; g.c = c;
  // 線路: 砂利・枕木・レール
  for (const [w, off, low] of [[0, 0, 0], [1, 0, 0.004], [0, -PAIR, 0.002], [1, -PAIR, 0.006]]) { // [道, 奥へのずれ, 重なって見えないための高さの差]
  const side = (x, o, h) => { const s = (bend(x + 0.05, w) - bend(x - 0.05, w)) / 0.1, l = Math.hypot(1, s); return [x - (s / l) * o, rise(x, w) + h - low, bend(x, w) + off + o / l]; };
  const over = (x) => Math.abs(mod(x, SPAN) - RIVER) < 3.4 || (w === 1 && seaward(x, bend(x, 1) + off) > -1.9);
  for (let x = x0; x < x0 + CHUNK - 0.01; x += 0.35) {
    const y = x + 0.35; if (w && !split(x) && !split(y)) continue;
    if (!over(x)) { g.quad('#c9b48c', side(x, -0.36, 0.05), side(x, 0.36, 0.05), side(y, 0.36, 0.05), side(y, -0.36, 0.05)); for (const o of [1, -1]) { const q = [side(x, 0.36 * o, 0.05), side(x, 0.62 * o, -0.14), side(y, 0.62 * o, -0.14), side(y, 0.36 * o, 0.05)]; g.quad('#a8926a', ...(o > 0 ? q : q.reverse())); } }
    for (const o of [-0.17, 0.17]) { g.quad('#c3ccd3', side(x, o - 0.022, 0.13), side(x, o + 0.022, 0.13), side(y, o + 0.022, 0.13), side(y, o - 0.022, 0.13)); g.quad('#6d757c', side(x, o + 0.022, 0.13), side(x, o + 0.022, 0.06), side(y, o + 0.022, 0.06), side(y, o + 0.022, 0.13)); g.quad('#8a939a', side(x, o - 0.022, 0.06), side(x, o - 0.022, 0.13), side(y, o - 0.022, 0.13), side(y, o - 0.022, 0.06)); }
    const m = x + 0.17, a = Math.atan2(bend(m + 0.05, w) - bend(m - 0.05, w), 0.1), t = Math.atan2(rise(m + 0.05, w) - rise(m - 0.05, w), 0.1); g.box('#8d6239', m, rise(m, w) + 0.065 - low, bend(m, w) + off, 0.13, 0.06, 0.6, -a, 0, t);
    if (w && over(x)) { // 奥の道の長い橋: 赤いけたと白い手すり。柱は水の底まで
      const c = Math.cos(a), q = Math.sin(a), n = Math.round(x / 0.35), len = 0.36 / c; for (const o of [-0.46, 0.46]) { g.box('#c94f3d', m - q * o, -0.06, bend(m, 1) + off + c * o, len, 0.16, 0.1, -a); g.box('#ffffff', m - q * o, 0.42, bend(m, 1) + off + c * o, len, 0.05, 0.05, -a); if (n % 3 === 0) g.box('#ffffff', m - q * o, 0.2, bend(m, 1) + off + c * o, 0.05, 0.44, 0.05); if (n % 9 === 0) g.box('#a9a59a', m - q * o, -0.95, bend(m, 1) + off + c * o, 0.2, 1.7, 0.2); }
    }
  }
  }
  const here = (x) => x >= x0 && x < x0 + CHUNK;
  if (here(RIVER)) for (const z of [bend(RIVER), bend(RIVER) - PAIR]) { // 鉄橋。2本並ぶ
    const c1 = '#c94f3d';
    const T = 1.95, P = 5 / 3, slant = Math.hypot(P, T), lean = Math.atan2(P, T); // 上の鉄骨は、いちばん高い車両（約1.4）の屋根より高くする
    for (const o of [-0.56, 0.56]) { g.box(c1, RIVER, -0.08, z + o, 7.6, 0.16, 0.1); g.box(c1, RIVER, T, z + o, 5.1, 0.11, 0.1); for (let i = 0; i <= 3; i++) g.box(c1, RIVER - 2.5 + i * P, T / 2, z + o, 0.09, T, 0.09); for (let i = 0; i < 3; i++) g.box('#b34434', RIVER - 2.5 + (i + 0.5) * P, T / 2, z + o, 0.07, slant, 0.05, 0, 0, i % 2 ? -lean : lean); for (const e of [-1, 1]) g.box(c1, RIVER + e * 3.1, T / 2, z + o, 0.1, Math.hypot(1.2, T), 0.1, 0, 0, e * Math.atan2(1.2, T)); }
    for (let i = 0; i <= 3; i++) g.box(c1, RIVER - 2.5 + i * P, T, z, 0.08, 0.08, 1.12); for (const e of [-1, 1]) g.box('#9b978b', RIVER + e * 1.4, -0.75, z, 0.45, 1.3, 1.1);
  }
  for (const r of ROADS) if (here(r)) { // 踏切の道
    const zb = bend(r), zs = STREETS.find((q) => q.t === r).z + 0.9; for (let z = zs; z < 16.5; z += 0.6) { const h = (q) => Math.max(ground(r, q), ground(r - 0.7, q), ground(r + 0.7, q)) + 0.05 + (Math.min(Math.abs(q - zb), Math.abs(q - zb + PAIR)) < 0.7 ? 0.09 : 0), y1 = h(z), y2 = h(z + 0.6); g.quad('#8b9298', [r - 0.72, y1, z], [r - 0.72, y2, z + 0.6], [r + 0.72, y2, z + 0.6], [r + 0.72, y1, z]); for (const o of [-0.8, 0.8]) g.quad('#ddd6c4', [r + o - 0.08, y1 + 0.02, z], [r + o - 0.08, y2 + 0.02, z + 0.6], [r + o + 0.08, y2 + 0.02, z + 0.6], [r + o + 0.08, y1 + 0.02, z]); if (Math.round(z / 0.6) % 2 && (z > zb + 1.4 || z < zb - PAIR - 1.4)) g.quad('#ffffff', [r - 0.04, y1 + 0.01, z], [r - 0.04, y2 + 0.01, z + 0.6], [r + 0.04, y2 + 0.01, z + 0.6], [r + 0.04, y1 + 0.01, z]); }
    for (const e of [-1, 1]) { const x = r - e * 0.98, z = zb + (e > 0 ? 0.95 : -PAIR - 0.95), y = ground(x, z); g.stand('#444444', x, y, z, 0.09, 1.35, 0.09); for (const o of [-1, 1]) { g.box('#222222', x, y + 1.3, z, 0.62, 0.13, 0.05, 0, 0, o * 0.78); g.box('#ffd34d', x, y + 1.3, z + 0.02, 0.56, 0.08, 0.05, 0, 0, o * 0.78); } g.box('#222222', x, y + 0.92, z, 0.46, 0.2, 0.08); }
  }
  for (const q of STREETS) { // 通り: 両はしは、車が回れる丸い広場
    const W = 0.82, h = (x, z) => ground(x, z) + 0.05;
    for (let x = Math.max(q.a, Math.ceil((x0 - 1e-6) / 0.5) * 0.5); x < Math.min(q.b, x0 + CHUNK - 1e-6); x += 0.5) {
      const y = Math.min(q.b, x + 0.5); for (const [z1, z2, c, up] of [[-W, W, '#8b9298', 0], [-W - 0.34, -W, '#ddd6c4', 0.03], [W, W + 0.34, '#ddd6c4', 0.03]]) { if (z1 > 0 && Math.abs(x + 0.25 - q.t) < 0.8) continue; g.quad(c, [x, h(x, q.z + z1) + up, q.z + z1], [x, h(x, q.z + z2) + up, q.z + z2], [y, h(y, q.z + z2) + up, q.z + z2], [y, h(y, q.z + z1) + up, q.z + z1]); }
      if (Math.round(x / 0.5) % 2) g.quad('#ffffff', [x, h(x, q.z) + 0.012, q.z - 0.04], [x, h(x, q.z) + 0.012, q.z + 0.04], [y, h(y, q.z) + 0.012, q.z + 0.04], [y, h(y, q.z) + 0.012, q.z - 0.04]);
      if (Math.round(x / 0.5) % 8 === 0) PROP.lamp.put(g, x, h(x, q.z - 1.3), q.z - 1.3, 0);
    }
    for (const [c, e] of [[q.a, -1], [q.b, 1]]) if (here(c)) for (const [R, col, up] of [[1.62, '#ddd6c4', -0.012], [1.28, '#8b9298', 0.006]]) for (let i = 0; i < 20; i++) { const P = (k) => { const a = (k / 20) * TAU, x = c + Math.cos(a) * R, z = q.z + Math.sin(a) * R; return [x, h(x, z) + up, z]; }, o = [c, h(c, q.z) + up, q.z]; g.quad(col, P(i), o, P(i + 1), P(i + 1)); }
  }
  for (const [a, b] of TUNNELS) { const m = (a + b) / 2; if (here(m)) mountain(g, m, (b - a) / 2); }
  for (let s = 0; s <= 3; s++) { const sx = s * LEG; if (here(mod(sx - 1.5, SPAN)) && s < 3) station(g, sx || SPAN, s); }
  for (let i = Math.ceil(x0 / 1.75 - 0.01); i * 1.75 < x0 + CHUNK - 0.01; i++) for (let j = -17; j < 8; j++) { const o = propAt(i, j); if (o) PROP[o.kind].put(g, o.x, ground(o.x, o.z), o.z, o.r); }
  const mesh = g.mesh(); mesh.userData.x = x0 + CHUNK / 2; return mesh;
}
function mountain(g, m, w) { // 線路をまたぐ山。両端に石の入口
  const zt = bend(m), z0 = zt - PAIR / 2, y0 = -0.2, H = 4.4, N = 26, K = 12, V = (i, k) => {
    const a = (i / N) * TAU, f = k / K, q = (1 - f ** 1.25) * (1 + 0.09 * Math.sin(a * 5 + 1) * (1 - f)), rx = w + 0.35, rz = 5.6;
    let x = Math.cos(a) * q * rx, z = Math.sin(a) * q * rz; x = Math.max(-w + 0.12, Math.min(w - 0.12, x)); // 入口の面は平らに切る
    return [m + x, y0 + f * H + 0.18 * Math.sin(a * 7 + k) * f * (1 - f) * 2, z0 + z];
  };
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const f = (k + 0.5) / K, c = f > 0.76 ? '#ffffff' : f > 0.62 ? '#9aa48c' : shade(i % 2 ? '#5f9a55' : '#6aa65c', 0.85 + f * 0.35); g.quad(c, V(i, k), V(i, k + 1), V(i + 1, k + 1), V(i + 1, k)); }
  for (const zp of [zt, zt - PAIR]) for (const e of [-1, 1]) { // 入口: 石を積んだ壁と、暗い穴
    const x = m + e * w;
    for (const o of [-1, 1]) for (let i = 0; i < 4; i++) g.box(i % 2 ? '#a9aaa4' : '#96978f', x, 0.17 + i * 0.32, zp + o * 0.76, 0.42, 0.31, 0.44 + (i % 2) * 0.06);
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; g.box(i % 2 ? '#b8b9b2' : '#9c9d96', x, 1.02 + Math.sin(a) * 0.62, zp + Math.cos(a) * 0.72, 0.46, 0.34, 0.36, 0, -a + Math.PI / 2); }
    g.box('#14181a', x - e * 0.12, 0.65, zp, 0.1, 1.3, 1.1); g.put('tube', '#14181a', x - e * 0.12, 1.1, zp, 1.15, 0.1, 1.15, 0, 0, Math.PI / 2);
  }
  [[-1.2, -2.6, 0.3], [0.6, -2.9, 0.8], [1.6, -2.2, 0.5]].forEach(([x, z, r]) => { const q = Math.hypot(x / (w + 0.35), z / 5.6); PROP.pine.put(g, m + x, y0 + H * Math.max(0, 1 - q) ** 0.8 - 0.1, z0 + z, r); });
}
function station(g, sx, k) { // 駅ごとに建物と看板が違う
  const [wall, trim, roof] = [['#b27b45', '#7a4e2a', '#4d9565'], ['#c56a52', '#8f4434', '#5b6c78'], ['#f2f8fa', '#a9ccd6', '#2e8fc0']][k], X = sx - 2, Z = -4.25;
  g.stand('#a39a88', sx - 2.9, -0.1, -1.18, 15.4, 0.33, 1.15); g.stand('#e0d8c6', sx - 2.9, 0.23, -1.18, 15.4, 0.04, 1.15); g.stand('#ffd34d', sx - 2.9, 0.27, -0.72, 15.4, 0.012, 0.1);
  g.stand('#a39a88', X, -0.1, Z, 4.4, 0.25, 2.2); g.stand(wall, X, 0.1, Z, 3.6, 1.35, 1.5); if (k === 0) for (let i = 1; i < 6; i++) g.stand(trim, X, 0.1 + i * 0.22, Z, 3.63, 0.03, 1.53); if (k === 1) for (const o of [-1.8, 1.8]) g.stand('#e9dcc3', X + o, 0.1, Z, 0.16, 1.35, 1.58);
  g.put('prism', roof, X, 1.45 + 0.5, Z, 4.2, 1.0, 2.2); g.stand(shade(roof, 0.75), X, 1.4, Z, 4.2, 0.07, 2.2);
  g.stand(wall, X, 1.5, Z + 0.35, 0.8, 1.35, 0.8); g.put('cone', roof, X, 3.2, Z + 0.35, 1.3, 0.75, 1.3, Math.PI / 8); g.put('tube', '#ffffff', X, 2.45, Z + 0.76, 0.52, 0.05, 0.52, 0, Math.PI / 2); g.box('#333333', X, 2.53, Z + 0.8, 0.04, 0.18, 0.02); g.box('#333333', X + 0.06, 2.45, Z + 0.8, 0.14, 0.04, 0.02);
  g.stand(trim, X, 0.1, Z + 0.76, 0.62, 0.95, 0.05); for (const o of [-1.2, 1.2]) { g.box('#ffffff', X + o, 0.85, Z + 0.76, 0.62, 0.55, 0.05); g.box('#ffe7a3', X + o, 0.85, Z + 0.78, 0.5, 0.43, 0.05); } g.box('#ffffff', X - 1.81, 0.85, Z, 0.05, 0.55, 0.62); g.box('#ffe7a3', X - 1.83, 0.85, Z, 0.05, 0.43, 0.5);
  for (const o of [-7.6, -5.4, 2.9]) { g.stand('#8a5a3b', sx + o, 0.45, -1.5, 0.8, 0.05, 0.26); g.stand('#8a5a3b', sx + o, 0.55, -1.63, 0.8, 0.22, 0.04); for (const q of [-0.3, 0.3]) g.stand('#555555', sx + o + q, 0.26, -1.5, 0.05, 0.2, 0.2); }
  for (const o of [-9.6, 3.6]) PROP.lamp.put(g, sx + o, 0.25, -1.55, 0);
  g.stand('#a39a88', sx - 2.9, -0.15, 1.25, 15.4, 0.23, 1.35); g.stand('#e0d8c6', sx - 2.9, 0.08, 1.25, 15.4, 0.03, 1.35); g.stand('#ffd34d', sx - 2.9, 0.11, 0.7, 15.4, 0.012, 0.08); // 手前の低いホーム。降りた人が並ぶ
  const q = sx + 4.2; g.stand('#ffffff', q, 0.25, -1.3, 0.09, 0.75, 0.09); g.stand('#ffffff', q, 1, -1.3, 0.95, 0.09, 0.7); // 看板は、小さな模型
  if (k === 0) PROP.pine.put(g, q, 1.08, -1.3, 0); else if (k === 1) { g.stand('#d0523d', q - 0.22, 1.09, -1.3, 0.34, 0.4, 0.34); g.stand('#93b0c4', q + 0.2, 1.09, -1.3, 0.32, 0.75, 0.32); } else { g.stand('#46a9cb', q, 1.09, -1.3, 0.9, 0.06, 0.62); g.stand('#d64933', q, 1.15, -1.3, 0.55, 0.14, 0.24); g.put('prism', '#ffffff', q + 0.06, 1.6, -1.3, 0.03, 0.55, 0.36, Math.PI / 2 + 0.3); }
}

/* ---------- 動く物 ---------- */
export function person(r) { const g = new Geo(), c = ['#e4572e', '#2e86ab', '#f3a712', '#8e5ea2', '#d1495b', '#5b8e3e'][Math.floor(r * 6)]; g.put('cone', c, 0, 0.2, 0, 0.32, 0.42, 0.32).put('ball', c, 0, 0.3, 0, 0.2, 0.2, 0.2).put('ball', '#f3c9a5', 0, 0.48, 0, 0.21, 0.21, 0.21).put('ball', ['#4a3426', '#2b2b2b', '#9a6a35'][Math.floor(r * 11) % 3], -0.01, 0.52, -0.02, 0.215, 0.19, 0.215); for (const o of [-1, 1]) g.box('#f3c9a5', o * 0.13, 0.4, 0.02, 0.05, 0.2, 0.05, 0, 0, -o * 0.5); return g.mesh(); }
function rabbit(r) { const g = new Geo(), c = r > 0.5 ? '#ffffff' : '#c49a6c'; g.put('ball', c, 0, 0.16, 0, 0.42, 0.3, 0.28).put('ball', c, 0.2, 0.33, 0, 0.23, 0.22, 0.21).put('ball', '#ffffff', -0.22, 0.19, 0, 0.12, 0.12, 0.12); for (const o of [-1, 1]) g.box(c, 0.17, 0.52, o * 0.06, 0.05, 0.24, 0.06, 0, 0, 0.15).put('ball', '#222222', 0.27, 0.36, o * 0.08, 0.04, 0.04, 0.04); return g.mesh(); }

function snowman(i) { const g = new Geo(), c = ['#e4572e', '#2e86ab', '#f3a712'][i % 3]; g.put('ball', '#ffffff', 0, 0.28, 0, 0.62, 0.58, 0.62).put('ball', '#ffffff', 0, 0.74, 0, 0.44, 0.42, 0.44).put('tube', c, 0, 0.56, 0, 0.4, 0.09, 0.4).put('tube', c, 0, 1.0, 0, 0.3, 0.2, 0.3).put('cone', '#f08a24', 0, 0.73, 0.28, 0.08, 0.2, 0.08, 0, Math.PI / 2); for (const o of [-1, 1]) g.put('ball', '#222222', o * 0.08, 0.81, 0.19, 0.05, 0.06, 0.04).box('#7a5233', o * 0.38, 0.45, 0, 0.3, 0.035, 0.035, 0, 0, o * 0.6); return g.mesh(); }
function ferris(scene) { // 観覧車: 輪は回り、かごは水平のまま
  const { z, y, r } = WHEEL, legs = new Geo(), ring = new Geo(), N = 10, hue = ['#e4572e', '#f3a712', '#3f9a6b', '#2e86ab', '#8e5ea2']; for (const e of [-1, 1]) for (const o of [-1, 1]) legs.box('#dfe6ea', e * 0.95, y / 2, o * 0.55, 0.16, y * 1.05, 0.14, 0, 0, e * 0.24); legs.stand('#c9bfa8', 0, -0.25, 0, 4.4, 0.35, 2.2);
  for (const o of [-0.34, 0.34]) for (let i = 0; i < N * 2; i++) { const a = (i / N) * Math.PI, L = 2 * r * Math.sin(Math.PI / N / 2) * 1.04; ring.box(i % 2 ? '#ffffff' : '#ff8fa3', Math.cos(a) * r, Math.sin(a) * r, o, 0.12, L, 0.1, 0, 0, a); if (i % 2 === 0) ring.box('#ffffff', (Math.cos(a) * r) / 2, (Math.sin(a) * r) / 2, o, r, 0.06, 0.05, 0, 0, a); } ring.tubeZ('#f2c14e', 0, 0, 0, 1, 0.7);
  const base = new THREE.Group(), rot = ring.mesh(), cabs = []; rot.position.y = y; base.add(legs.mesh(), rot); for (let i = 0; i < N; i++) { const c = new Geo(), h = hue[i % 5]; c.stand(h, 0, -0.66, 0, 0.62, 0.3, 0.5); c.box('#dff3fb', 0, -0.25, 0, 0.56, 0.26, 0.44); c.put('cone', h, 0, -0.02, 0, 0.86, 0.26, 0.86); const m = c.mesh(); cabs.push(m); base.add(m); } scene.add(base); const y0 = ground(WHEEL.x, z);
  return { turn(x, t) { base.position.set(x, y0, z); rot.rotation.z = t * 0.3; cabs.forEach((c, i) => { const a = t * 0.3 + (i / N) * Math.PI * 2; c.position.set(Math.cos(a) * r, y + Math.sin(a) * r, 0); }); } };
}
export function whaleShape(g, s = 1) { const c = '#3f7fb5'; g.put('ball', c, 0, 0, 0, 2.6 * s, 1.25 * s, 1.25 * s).put('ball', '#eef6fa', 0.16 * s, -0.16 * s, 0, 2.2 * s, 1.02 * s, 1.1 * s).put('cone', c, -1.35 * s, 0.12 * s, 0, 0.6 * s, 1.1 * s, 0.5 * s, 0, 0, 1.35); for (const o of [-1, 1]) g.put('ball', c, -1.85 * s, 0.34 * s, o * 0.34 * s, 0.42 * s, 0.13 * s, 0.75 * s, o * 0.5).put('ball', c, 0.3 * s, -0.36 * s, o * 0.66 * s, 0.6 * s, 0.1 * s, 0.4 * s, o * 0.5, o * 0.5).put('ball', '#ffffff', 0.85 * s, 0.14 * s, o * 0.47 * s, 0.17 * s, 0.19 * s, 0.1 * s).put('ball', '#1d2730', 0.88 * s, 0.14 * s, o * 0.51 * s, 0.1 * s, 0.12 * s, 0.07 * s); return g; }
function bigWhale(scene) { // ときどき海から跳ねる。汽笛でも跳ねる
  const m = whaleShape(new Geo(), 1.35).mesh(), drops = []; scene.add(m); for (let i = 0; i < 14; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.16 + (i % 3) * 0.06, 8, 6), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#9fc9dc' })); scene.add(d); drops.push(d); }
  const splash = (x, u) => drops.forEach((d, i) => { const a = (i / 14) * TAU, q = u * (1.2 + (i % 4) * 0.25); d.visible = u > 0 && u < 1; d.position.set(x + Math.cos(a) * q * 1.3, -0.45 + Math.sin(u * Math.PI) * (1.1 + (i % 3) * 0.5), WHALE.z + Math.sin(a) * q); });
  return { rest(x, t) { // 呼ばれるまでは、背中だけ出して浮かび、ときどき潮を吹く
    m.visible = true; m.position.set(x, -1.02 + Math.sin(t * 1.3) * 0.1, WHALE.z); m.rotation.z = Math.sin(t * 0.9) * 0.05; const u = (t % 2.6) / 1.1; drops.forEach((d, i) => { d.visible = i < 6 && u < 1; if (d.visible) d.position.set(x + 0.35 + (i - 2.5) * 0.12 * u * 2, -0.15 + Math.sin(u * Math.PI) * (0.9 - Math.abs(i - 2.5) * 0.12), WHALE.z + (i % 2) * 0.1); });
  }, flip(x, u) { this.leap(x, u); m.rotation.z -= TAU * smooth(0.12, 0.88, u); }, leap(x, u) { m.visible = u < 1; const q = u * 2 - 1, X = x + q * 3.2; m.position.set(X, 2.5 - q * q * 4.6, WHALE.z); m.rotation.z = -q * 0.95; splash(u < 0.55 ? x - 2.5 : x + 2.5, u < 0.55 ? (u - 0.1) / 0.4 : (u - 0.86) / 0.45); } };
}
function makeSigns(scene) { // 分かれ道の先に、その道で会えるものの模型を立てる。[駅][道]
  const plate = (g) => { g.stand('#8a5a3b', 0, -0.4, 0, 0.14, 1.1, 0.14); g.stand('#ffffff', 0, 0.68, 0, 1.3, 0.1, 0.95); return g; }, Y = 0.78;
  const tunnel = (g) => { g.put('cone', '#5f9a55', 0, Y + 0.45, -0.05, 1.25, 0.95, 0.85); g.put('tube', '#b8b9b2', 0, Y + 0.2, 0.3, 0.56, 0.16, 0.56, 0, Math.PI / 2); g.put('tube', '#14181a', 0, Y + 0.2, 0.34, 0.4, 0.16, 0.4, 0, Math.PI / 2); };
  const cross = (g) => { g.stand('#444444', 0, Y, 0, 0.09, 1, 0.09); for (const o of [-1, 1]) g.box('#222222', 0, Y + 0.85, 0.02, 0.85, 0.18, 0.05, 0, 0, o * 0.78).box('#ffd34d', 0, Y + 0.85, 0.04, 0.78, 0.11, 0.05, 0, 0, o * 0.78); for (const o of [-1, 1]) g.put('ball', '#ff3b30', o * 0.2, Y + 0.42, 0.06, 0.18, 0.18, 0.1); };
  const palm = (g) => { PROP.palm.put(g, 0, Y, 0, 0.1); }, snow = (g) => { for (const [y, s] of [[0.27, 0.6], [0.7, 0.42]]) g.put('ball', '#ffffff', 0, Y + y, 0, s, s * 0.95, s); g.put('tube', '#e4572e', 0, Y + 0.95, 0, 0.28, 0.2, 0.28).put('tube', '#e4572e', 0, Y + 0.52, 0, 0.38, 0.09, 0.38).put('cone', '#f08a24', 0, Y + 0.7, 0.27, 0.08, 0.2, 0.08, 0, Math.PI / 2); for (const o of [-1, 1]) g.put('ball', '#222222', o * 0.08, Y + 0.78, 0.18, 0.05, 0.06, 0.04); g.stand('#dff0fa', 0, Y - 0.005, 0, 1.2, 0.03, 0.86); };
  const wheel = (g) => { for (const e of [-1, 1]) g.box('#c9d2d8', e * 0.16, Y + 0.3, 0, 0.06, 0.66, 0.08, 0, 0, e * 0.35); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.box('#ff8fa3', Math.cos(a) * 0.45, Y + 0.68 + Math.sin(a) * 0.45, 0, 0.06, 0.37, 0.06, 0, 0, a); g.put('ball', ['#e4572e', '#f3a712', '#3f9a6b', '#2e86ab'][i % 4], Math.cos(a) * 0.46, Y + 0.66 + Math.sin(a) * 0.46, 0.08, 0.2, 0.2, 0.16); } };
  const whale = (g) => { g.stand('#46a9cb', 0, Y - 0.005, 0, 1.2, 0.05, 0.86); const w = new Geo(); whaleShape(w, 0.36); for (let i = 0; i < w.p.length; i += 3) { g.p.push(w.p[i] + 0.1, w.p[i + 1] + Y + 0.36, w.p[i + 2]); g.n.push(w.n[i], w.n[i + 1], w.n[i + 2]); g.c.push(w.c[i], w.c[i + 1], w.c[i + 2]); } for (const o of [-1, 0, 1]) g.put('ball', '#ffffff', 0.12 + o * 0.12, Y + 0.78 - Math.abs(o) * 0.05, 0, 0.1, 0.16, 0.1); };
  return [[tunnel, snow], [cross, wheel], [palm, whale]].map((two, k) => two.map((draw, r) => { const g = plate(new Geo()); draw(g); const m = g.mesh(), x = k * LEG + (r ? 12.2 : 13.2), z = bend(x, r) + (r ? -PAIR - 2.1 : 2.2); m.position.set(x, ground(x, z), z); scene.add(m); const own = new Geo(); draw(own); const badge = own.mesh(); badge.castShadow = badge.receiveShadow = false; badge.geometry.computeBoundingBox(); const c = badge.geometry.boundingBox.getCenter(new THREE.Vector3()), size = badge.geometry.boundingBox.getSize(new THREE.Vector3()); badge.geometry.translate(-c.x, -c.y, -c.z); return { m, x, z, badge, big: Math.max(size.x, size.y) }; })); // badge=画面の手前に浮かべる、行き先の札
}

export function createWorld(scene, { call = false } = {}) { // call=くじらは、呼ばれたときだけ跳ねる
  const chunks = [], live = [], total = SPAN / CHUNK;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 160), new THREE.MeshLambertMaterial({ color: '#4fb6da' })); water.rotation.x = -Math.PI / 2; water.position.y = -0.45; water.receiveShadow = true; scene.add(water);
  for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++) { const r = rand(i, s, 7), m = person(r); live.push({ m, x: s * LEG - 9.2 + i * 1.35 + rand(i, s) * 0.5, y: 0.27, z: -1.0 - rand(i, s, 1) * 0.35, r }); }
  for (let i = 0; i < 14; i++) { const x = [6, 12, 27, 44, 181, 188, 196, 204, 31, 9, 199, 178, 24, 207][i], z = bend(x) + (i % 3 || split(x) ? 2.6 + rand(i, 1) * 1.6 : -PAIR - 2.8), m = rabbit(rand(i, 3)); m.rotation.y = rand(i, 4) * 6; live.push({ m, x, y: ground(x, z), z, r: rand(i, 5) }); }
  for (let i = 0; i < 6; i++) { const x = 21 + i * 5.6, z = bend(x, 1) + 1.75; live.push({ m: snowman(i), x, y: ground(x, z) - 0.05, z, r: i }); } // 雪だるまは、汽笛で跳ねる
  live.forEach((o) => scene.add(o.m));
  const wheel = ferris(scene), whale = bigWhale(scene), signs = makeSigns(scene);
  const sky = new Geo(); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const s = 3 + rand(i, j) * 3.5; sky.put('ball', '#ffffff', -48 + i * 13 + j * 2.6, 13 + rand(i, 9) * 9, -47 - rand(i, 8) * 6, s * 1.5, s * 0.8, s); }
  const clouds = new THREE.Mesh(sky.build(), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); scene.add(clouds);
  const gates = ROADS.map((r) => {
    const z = bend(r), o = { x: r, z, down: 0, bars: [], lamps: [] };
    for (const e of [-1, 1]) {
      const bar = new THREE.Group(), g = new Geo(); for (let i = 0; i < 7; i++) g.box(i % 2 ? '#2d2d2d' : '#ffd34d', e * (0.14 + i * 0.26), 0, 0, 0.26, 0.08, 0.06); bar.add(g.mesh()); bar.userData = { e, x: r - e * 0.98, z: z + (e > 0 ? 0.95 : -PAIR - 0.95) }; bar.position.y = ground(bar.userData.x, bar.userData.z) + 0.5; scene.add(bar); o.bars.push(bar);
      for (const q of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: '#4a1512' })); l.userData = { x: r - e * 0.98 + q * 0.13, q }; l.position.set(0, bar.position.y + 0.42, bar.userData.z + 0.05); scene.add(l); o.lamps.push(l); }
    }
    return o;
  });
  function chunk(i) { if (!chunks[i]) { chunks[i] = buildChunk(i); chunks[i].matrixAutoUpdate = true; scene.add(chunks[i]); } return chunks[i]; }
  let leap = call ? 99 : 0, flip = false;
  return {
    gates, signs, clouds, callWhale() { if (leap < 2.2) return false; leap = 0; flip = !flip; return true; },
    // 見えそうな区画だけ用意する。1回に作るのは1つまで（最初だけ、まとめて作る）
    update(x, dt, clock, tooted, first) {
      water.position.x = x; clouds.position.x = x + Math.sin(clock * 0.02) * 6; let made = 0; const order = [0, 1, -1, 2, 3, -2, 4];
      for (let n = 5; n < total - 2 && !first; n++) order.push(n); // 残りも、組み立てている間に少しずつ用意しておく
      for (const n of order) { const i = mod(Math.floor(x / CHUNK) + n, total); if (!chunks[i] && (made === 0 || first)) { chunk(i); made++; } }
      chunks.forEach((c) => { c.position.x = near(c.userData.x, x) - c.userData.x; c.visible = Math.abs(c.position.x + c.userData.x - x) < 66; });
      for (const o of live) { const X = near(o.x, x); o.m.visible = Math.abs(X - x) < 26; if (o.m.visible) o.m.position.set(X, o.y + (tooted < 0.9 ? Math.abs(Math.sin((tooted / 0.9) * Math.PI * 2 + o.r)) * 0.28 : 0), o.z); }
      wheel.turn(near(WHEEL.x, x), clock);
      leap += dt; if (!call && (leap > 5.5 || (leap > 2.6 && tooted < 0.3))) leap = 0; if (call && leap > 3.1) whale.rest(near(WHALE.x, x), clock); else whale[call && !flip ? 'flip' : 'leap'](near(WHALE.x, x), leap / 2.2);
      for (const o of gates) {
        const X = near(o.x, x), dx = X - o.x;
        for (const b of o.bars) { b.position.x = b.userData.x + dx; b.position.z = b.userData.z; b.rotation.z = b.userData.e * (1 - o.down) * 1.35; }
        for (const l of o.lamps) { l.position.x = l.userData.x + dx; l.material.color.set(o.down > 0.05 && (Math.floor(clock * 2) % 2 === 0) === l.userData.q > 0 ? '#ff3b30' : '#4a1512'); }
      }
    },
  };
}
export { near, shade, PROP };
