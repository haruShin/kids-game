// 線路・地形・景色。長さの単位は車両1両ぶん（=1）。xは進む向き、yは高さ、zは手前。
// もり(0) → まち(70) → うみ(140) → もり… と、ぐるっとつながった1本の線路
import * as THREE from 'three';
import { Geo, material } from './geo.js';

export const LEG = 70, SPAN = LEG * 3, HALT = 2.2, JOINT = -8.8; // 駅の中心から見た、機関車が止まる所と、つなぐ所
export const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
export const mod = (x, m) => ((x % m) + m) % m;
const lerp = (a, b, u) => a + (b - a) * u, TAU = Math.PI * 2;
const rand = (a, b, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

const BEND = [
  [[8, 0], [17, -3], [27, 2], [33, 2], [43, 2], [52, -2.5], [60, 0]],
  [[8, 0], [15, 0], [25, 3], [35, -2.5], [52, -2.5], [60, 0]],
  [[8, 0], [18, -3], [28, 1], [40, 1], [50, -2.5], [60, 0]],
];
const HILLS = [[20, 10, 3], [51, 7, 1.7], [LEG + 29, 10, 3.2], [LEG * 2 + 18, 9, 2.6]]; // 坂: 中心, 半分の幅, 高さ
const TUNNELS = [[35, 41], [LEG * 2 + 31, LEG * 2 + 37]]; // 抜けると景色が変わる
const ROADS = [LEG + 13, LEG * 2 + 50]; // 踏切
const RIVER = LEG + 47; // 鉄橋

export function bend(x) {
  x = mod(x, SPAN); const u = x % LEG, b = BEND[Math.floor(x / LEG)];
  for (let i = 1; i < b.length; i++) if (u < b[i][0]) return lerp(b[i - 1][1], b[i][1], smooth(b[i - 1][0], b[i][0], u));
  return 0;
}
export function rise(x) { x = mod(x, SPAN); let y = 0; for (const [c, w, h] of HILLS) if (Math.abs(x - c) < w) y += h * Math.cos((x - c) / w * Math.PI / 2) ** 2; return y; }
const PATH = (() => {
  const s = [0], n = SPAN * 10;
  for (let i = 1; i <= n; i++) s.push(s[i - 1] + Math.hypot(0.1, bend(i / 10) - bend((i - 1) / 10), rise(i / 10) - rise((i - 1) / 10)));
  return { s, len: s[n] };
})();
export function xAt(s) {
  const lap = Math.floor(s / PATH.len), r = s - lap * PATH.len; let a = 0, b = PATH.s.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (PATH.s[m] <= r) a = m; else b = m; }
  return lap * SPAN + (a + (r - PATH.s[a]) / (PATH.s[b] - PATH.s[a])) / 10;
}
export const sAt = (x) => { const u = mod(x, SPAN) * 10, i = Math.floor(u); return Math.floor(x / SPAN) * PATH.len + lerp(PATH.s[i], PATH.s[Math.min(i + 1, SPAN * 10)], u - i); };
export const pointAt = (s) => { const x = xAt(s); return new THREE.Vector3(x, rise(x), bend(x)); };
export const inTunnel = (x) => TUNNELS.some(([a, b]) => { const u = mod(x, SPAN); return u > a && u < b; });
export const zoneAt = (x) => { x = mod(x, SPAN); return x < 38 || x > 174 ? 0 : x < 117 ? 1 : 2; }; // 0もり 1まち 2うみ
const near = (c, x) => c + Math.round((x - c) / SPAN) * SPAN;

const shore = (x) => { const u = mod(x, SPAN); return 6.8 + 34 * (1 - smooth(119, 130, u)) + 34 * smooth(160, 171, u); }; // 海は線路の奥にある
const seaward = (x, z) => -z - shore(x);
const wave = (k, x) => (TAU * k * x) / SPAN;
const lumps = (x, z) => 0.55 * Math.sin(wave(17, x) + 0.37 * z) + 0.5 * Math.sin(-wave(11, x) + 0.53 * z + 1) + 0.3 * Math.sin(wave(31, x) + 0.9 * z);
export function ground(x, z) {
  const u = mod(x, SPAN), d = Math.abs(z - bend(x)), r = rise(x), st = Math.abs(u - Math.round(u / LEG) * LEG), town = zoneAt(x) === 1 ? 0.35 : 1;
  let y = lumps(x, z) * smooth(2.5, 9, d) * 0.7 * smooth(8, 16, st + d * 0.5) * town;
  const sea = seaward(x, z); y += smooth(15, 40, -z) * (6 + 3.2 * lumps(x * 1.7, z * 0.6)) * (1 - smooth(-9, 0, sea)); // 遠くの山
  y += r * (1 - smooth(1.2, 8.5, d)); // 坂は、線路だけでなく丘ごと盛り上がる
  y = lerp(r - 0.07, y, smooth(0.75, 2, d));
  const river = 1 - smooth(1.3, 3, Math.abs(u - RIVER + 0.4 * Math.sin(z * 0.5))); y = lerp(y, -1.15, river * smooth(-34, -20, z));
  if (sea > -2.5) y = lerp(Math.max(y, 0.05), -1.4, smooth(-1.6, 2.2, sea));
  return y;
}
const TINT = [['#8cc665', '#a6d678'], ['#b3cf8c', '#c6d89f'], ['#efdca6', '#f7e8bd']];
const A = new THREE.Color(), B = new THREE.Color();
function soil(x, z, y, steep) {
  const u = mod(x, SPAN), k = zoneAt(x), pick = (c, i) => c.set(TINT[i][rand(Math.round(x), Math.round(z)) > 0.5 ? 1 : 0]);
  pick(A, k); for (const [c, a, b] of [[38, 0, 1], [117, 1, 2], [174, 2, 0]]) if (Math.abs(u - c) < 4) { pick(A, a); A.lerp(pick(B, b), smooth(c - 4, c + 4, u)); }
  if (y > 0.5) A.lerp(B.set('#79b85c'), smooth(0.4, 2, y) * (k === 2 ? 0.7 : 0.45)); // 丘は草の色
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
  if (z > -5.4 && z < 2.6 && sx > -14 && sx < 7) return null; // 駅のまわり
  if (z > 0 && z < 2.6 && sx > -12 && sx < 6) return null;
  if (z > 0 && z < 9 && sx > -16 && sx < 8) { if (rand(m, j, 5) > 0.5) return null; return { x, z, r, kind: ['flower', 'bush', 'shell'][k] }; }
  if (ROADS.some((q) => Math.abs(x - q) < 1.7)) return null;
  if (Math.abs(x - RIVER) < 4.2) return null;
  for (const [p, q] of TUNNELS) { const c = (p + q) / 2; if (Math.hypot((x - c) / 5.2, (z - bend(c)) / 5.6) < 1) return null; }
  const sea = seaward(x, z); if (sea > -2) return sea > 3 && a > 0.86 ? { x, z, r, kind: 'boat' } : null;
  const pick = rand(m, j, 3); let kind = MIX[k].find(([, p]) => pick < p)[0];
  if (z < -20) { if (k === 1 && z < -27) kind = 'pine'; if (ground(x, z) > 6) return null; }
  for (const x2 of [x - 1, x, x + 1]) {
    const d = z - bend(x2); if (Math.abs(d) < 1.9) return null;
    if (d > 0) { kind = ['flower', 'bush', 'shell'][k]; if (r > 0.75) return null; }
  }
  return { x, z, r, kind };
}

/* ---------- 区画ごとに1つの形にまとめる ---------- */
export const CHUNK = 14;
const ROWS = (() => { const z = []; for (let v = -46; v < -20; v += 3) z.push(v); for (let v = -19; v < -9; v += 1.6) z.push(v); for (let v = -9; v < 9; v += 0.6) z.push(v); for (let v = 9; v <= 34; v += 2.5) z.push(v); return z; })();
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
  const side = (x, o, h) => { const s = (bend(x + 0.05) - bend(x - 0.05)) / 0.1, l = Math.hypot(1, s); return [x - (s / l) * o, rise(x) + h, bend(x) + o / l]; };
  const over = (x) => Math.abs(mod(x, SPAN) - RIVER) < 3.4;
  for (let x = x0; x < x0 + CHUNK - 0.01; x += 0.35) {
    const y = x + 0.35;
    if (!over(x)) { g.quad('#c9b48c', side(x, -0.36, 0.05), side(x, 0.36, 0.05), side(y, 0.36, 0.05), side(y, -0.36, 0.05)); for (const o of [1, -1]) { const q = [side(x, 0.36 * o, 0.05), side(x, 0.62 * o, -0.14), side(y, 0.62 * o, -0.14), side(y, 0.36 * o, 0.05)]; g.quad('#a8926a', ...(o > 0 ? q : q.reverse())); } }
    for (const o of [-0.17, 0.17]) { g.quad('#c3ccd3', side(x, o - 0.022, 0.13), side(x, o + 0.022, 0.13), side(y, o + 0.022, 0.13), side(y, o - 0.022, 0.13)); g.quad('#6d757c', side(x, o + 0.022, 0.13), side(x, o + 0.022, 0.06), side(y, o + 0.022, 0.06), side(y, o + 0.022, 0.13)); g.quad('#8a939a', side(x, o - 0.022, 0.06), side(x, o - 0.022, 0.13), side(y, o - 0.022, 0.13), side(y, o - 0.022, 0.06)); }
    const m = x + 0.17, a = Math.atan2(bend(m + 0.05) - bend(m - 0.05), 0.1), t = Math.atan2(rise(m + 0.05) - rise(m - 0.05), 0.1); g.box('#8d6239', m, rise(m) + 0.065, bend(m), 0.13, 0.06, 0.6, -a, 0, t);
  }
  const here = (x) => x >= x0 && x < x0 + CHUNK;
  if (here(RIVER)) { // 鉄橋
    const z = bend(RIVER), c1 = '#c94f3d';
    for (const o of [-0.5, 0.5]) { g.box(c1, RIVER, -0.08, z + o, 7, 0.16, 0.1); g.box(c1, RIVER, 0.95, z + o, 5, 0.1, 0.1); for (let i = 0; i <= 5; i++) g.box(c1, RIVER - 2.5 + i, 0.45, z + o, 0.09, 1, 0.09); for (let i = 0; i < 5; i++) g.box('#b34434', RIVER - 2 + i, 0.45, z + o, 1.38, 0.07, 0.06, 0, 0, i % 2 ? -0.78 : 0.78); for (const e of [-1, 1]) g.box(c1, RIVER + e * 3, 0.45, z + o, 1.38, 0.1, 0.1, 0, 0, -e * 0.78); }
    for (let i = 0; i <= 5; i++) g.box(c1, RIVER - 2.5 + i, 0.95, z, 0.08, 0.08, 1); for (const e of [-1, 1]) g.box('#9b978b', RIVER + e * 1.4, -0.75, z, 0.45, 1.3, 1.1);
  }
  for (const r of ROADS) if (here(r)) { // 踏切の道
    const zb = bend(r); for (let z = -26; z < 16; z += 0.6) { const h = (q) => Math.max(ground(r, q), ground(r - 0.7, q), ground(r + 0.7, q)) + 0.05 + (Math.abs(q - zb) < 0.7 ? 0.09 : 0), y1 = h(z), y2 = h(z + 0.6); g.quad('#8b9298', [r - 0.72, y1, z], [r - 0.72, y2, z + 0.6], [r + 0.72, y2, z + 0.6], [r + 0.72, y1, z]); for (const o of [-0.8, 0.8]) g.quad('#ddd6c4', [r + o - 0.08, y1 + 0.02, z], [r + o - 0.08, y2 + 0.02, z + 0.6], [r + o + 0.08, y2 + 0.02, z + 0.6], [r + o + 0.08, y1 + 0.02, z]); if (Math.round(z / 0.6) % 2 && Math.abs(z - zb) > 1.4) g.quad('#ffffff', [r - 0.04, y1 + 0.01, z], [r - 0.04, y2 + 0.01, z + 0.6], [r + 0.04, y2 + 0.01, z + 0.6], [r + 0.04, y1 + 0.01, z]); }
    for (const e of [-1, 1]) { const x = r - e * 0.98, z = zb + e * 0.95, y = ground(x, z); g.stand('#444444', x, y, z, 0.09, 1.35, 0.09); for (const o of [-1, 1]) { g.box('#222222', x, y + 1.3, z, 0.62, 0.13, 0.05, 0, 0, o * 0.78); g.box('#ffd34d', x, y + 1.3, z + 0.02, 0.56, 0.08, 0.05, 0, 0, o * 0.78); } g.box('#222222', x, y + 0.92, z, 0.46, 0.2, 0.08); }
  }
  for (const [a, b] of TUNNELS) { const m = (a + b) / 2; if (here(m)) mountain(g, m, (b - a) / 2); }
  for (let s = 0; s <= 3; s++) { const sx = s * LEG; if (here(mod(sx - 1.5, SPAN)) && s < 3) station(g, sx || SPAN, s); }
  for (let i = Math.ceil(x0 / 1.75 - 0.01); i * 1.75 < x0 + CHUNK - 0.01; i++) for (let j = -17; j < 8; j++) { const o = propAt(i, j); if (o) PROP[o.kind].put(g, o.x, ground(o.x, o.z), o.z, o.r); }
  const mesh = g.mesh(); mesh.userData.x = x0 + CHUNK / 2; return mesh;
}
function mountain(g, m, w) { // 線路をまたぐ山。両端に石の入口
  const z0 = bend(m), y0 = -0.2, H = 4.4, N = 26, K = 12, V = (i, k) => {
    const a = (i / N) * TAU, f = k / K, q = (1 - f ** 1.25) * (1 + 0.09 * Math.sin(a * 5 + 1) * (1 - f)), rx = w + 0.35, rz = 4.3;
    let x = Math.cos(a) * q * rx, z = Math.sin(a) * q * rz; x = Math.max(-w + 0.12, Math.min(w - 0.12, x)); // 入口の面は平らに切る
    return [m + x, y0 + f * H + 0.18 * Math.sin(a * 7 + k) * f * (1 - f) * 2, z0 + z];
  };
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const f = (k + 0.5) / K, c = f > 0.76 ? '#ffffff' : f > 0.62 ? '#9aa48c' : shade(i % 2 ? '#5f9a55' : '#6aa65c', 0.85 + f * 0.35); g.quad(c, V(i, k), V(i, k + 1), V(i + 1, k + 1), V(i + 1, k)); }
  for (const e of [-1, 1]) { // 入口: 石を積んだ壁と、暗い穴
    const x = m + e * w;
    for (const o of [-1, 1]) for (let i = 0; i < 4; i++) g.box(i % 2 ? '#a9aaa4' : '#96978f', x, 0.17 + i * 0.32, z0 + o * 0.76, 0.42, 0.31, 0.44 + (i % 2) * 0.06);
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; g.box(i % 2 ? '#b8b9b2' : '#9c9d96', x, 1.02 + Math.sin(a) * 0.62, z0 + Math.cos(a) * 0.72, 0.46, 0.34, 0.36, 0, -a + Math.PI / 2); }
    g.box('#14181a', x - e * 0.12, 0.65, z0, 0.1, 1.3, 1.1); g.put('tube', '#14181a', x - e * 0.12, 1.1, z0, 1.15, 0.1, 1.15, 0, 0, Math.PI / 2);
  }
  [[-1.2, -2.6, 0.3], [0.6, -2.9, 0.8], [1.6, -2.2, 0.5]].forEach(([x, z, r]) => { const q = Math.hypot(x / (w + 0.35), z / 4.3); PROP.pine.put(g, m + x, y0 + H * Math.max(0, 1 - q) ** 0.8 - 0.1, z0 + z, r); });
}
function station(g, sx, k) { // 駅ごとに建物と看板が違う
  const [wall, trim, roof] = [['#b27b45', '#7a4e2a', '#4d9565'], ['#c56a52', '#8f4434', '#5b6c78'], ['#f2f8fa', '#a9ccd6', '#2e8fc0']][k], X = sx - 2, Z = -3.1;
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
function person(r) { const g = new Geo(), c = ['#e4572e', '#2e86ab', '#f3a712', '#8e5ea2', '#d1495b', '#5b8e3e'][Math.floor(r * 6)]; g.put('cone', c, 0, 0.2, 0, 0.32, 0.42, 0.32).put('ball', c, 0, 0.3, 0, 0.2, 0.2, 0.2).put('ball', '#f3c9a5', 0, 0.48, 0, 0.21, 0.21, 0.21).put('ball', ['#4a3426', '#2b2b2b', '#9a6a35'][Math.floor(r * 11) % 3], -0.01, 0.52, -0.02, 0.215, 0.19, 0.215); for (const o of [-1, 1]) g.box('#f3c9a5', o * 0.13, 0.4, 0.02, 0.05, 0.2, 0.05, 0, 0, -o * 0.5); return g.mesh(); }
function rabbit(r) { const g = new Geo(), c = r > 0.5 ? '#ffffff' : '#c49a6c'; g.put('ball', c, 0, 0.16, 0, 0.42, 0.3, 0.28).put('ball', c, 0.2, 0.33, 0, 0.23, 0.22, 0.21).put('ball', '#ffffff', -0.22, 0.19, 0, 0.12, 0.12, 0.12); for (const o of [-1, 1]) g.box(c, 0.17, 0.52, o * 0.06, 0.05, 0.24, 0.06, 0, 0, 0.15).put('ball', '#222222', 0.27, 0.36, o * 0.08, 0.04, 0.04, 0.04); return g.mesh(); }
function auto(c) { const g = new Geo(); g.box(c, 0, 0.25, 0, 0.5, 0.24, 0.9).box(shade(c, 1.15), 0, 0.47, -0.04, 0.42, 0.22, 0.5).box('#bfe3f0', 0, 0.48, -0.04, 0.44, 0.14, 0.4).box('#bfe3f0', 0, 0.48, -0.04, 0.34, 0.14, 0.52); for (const x of [-1, 1]) for (const z of [-1, 1]) g.put('tube', '#2b2b2b', x * 0.24, 0.12, z * 0.28, 0.24, 0.1, 0.24, 0, 0, Math.PI / 2); for (const x of [-1, 1]) g.box('#fff3b0', x * 0.16, 0.28, 0.46, 0.1, 0.08, 0.02).box('#d64933', x * 0.16, 0.28, -0.46, 0.1, 0.08, 0.02); return g.mesh(); }

export function createWorld(scene) {
  const chunks = [], live = [], total = SPAN / CHUNK;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 160), new THREE.MeshLambertMaterial({ color: '#4fb6da' })); water.rotation.x = -Math.PI / 2; water.position.y = -0.45; water.receiveShadow = true; scene.add(water);
  for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++) { const r = rand(i, s, 7), m = person(r); live.push({ m, x: s * LEG - 9.2 + i * 1.35 + rand(i, s) * 0.5, y: 0.27, z: -1.0 - rand(i, s, 1) * 0.35, r }); }
  for (let i = 0; i < 14; i++) { const x = [6, 12, 27, 44, 181, 188, 196, 204, 31, 9, 199, 178, 24, 207][i], z = bend(x) + (i % 3 ? 2.6 + rand(i, 1) * 1.6 : -2.8), m = rabbit(rand(i, 3)); m.rotation.y = rand(i, 4) * 6; live.push({ m, x, y: ground(x, z), z, r: rand(i, 5) }); }
  live.forEach((o) => scene.add(o.m));
  const sky = new Geo(); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { const s = 3 + rand(i, j) * 3.5; sky.put('ball', '#ffffff', -48 + i * 13 + j * 2.6, 13 + rand(i, 9) * 9, -47 - rand(i, 8) * 6, s * 1.5, s * 0.8, s); }
  const clouds = new THREE.Mesh(sky.build(), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); scene.add(clouds);
  const gates = ROADS.map((r) => {
    const z = bend(r), o = { x: r, z, down: 0, go: 0, bars: [], lamps: [], cars: [] };
    for (const e of [-1, 1]) {
      const bar = new THREE.Group(), g = new Geo(); for (let i = 0; i < 7; i++) g.box(i % 2 ? '#2d2d2d' : '#ffd34d', e * (0.14 + i * 0.26), 0, 0, 0.26, 0.08, 0.06); bar.add(g.mesh()); bar.userData = { e, x: r - e * 0.98, z: z + e * 0.95 }; bar.position.y = ground(bar.userData.x, bar.userData.z) + 0.5; scene.add(bar); o.bars.push(bar);
      for (const q of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: '#4a1512' })); l.userData = { x: r - e * 0.98 + q * 0.13, q }; l.position.set(0, bar.position.y + 0.42, z + e * 0.95 + 0.05); scene.add(l); o.lamps.push(l); }
      const car = auto(e > 0 ? '#4d7ab5' : '#e8a33d'); car.rotation.y = e > 0 ? Math.PI : 0; car.userData = { e }; scene.add(car); o.cars.push(car);
    }
    return o;
  });
  function chunk(i) { if (!chunks[i]) { chunks[i] = buildChunk(i); chunks[i].matrixAutoUpdate = true; scene.add(chunks[i]); } return chunks[i]; }
  return {
    gates,
    // 見えそうな区画だけ用意する。1回に作るのは1つまで（最初だけ、まとめて作る）
    update(x, dt, clock, tooted, first) {
      water.position.x = x; clouds.position.x = x + Math.sin(clock * 0.02) * 6; let made = 0; const order = [0, 1, -1, 2, 3, -2, 4];
      for (let n = 5; n < total - 2 && !first; n++) order.push(n); // 残りも、組み立てている間に少しずつ用意しておく
      for (const n of order) { const i = mod(Math.floor(x / CHUNK) + n, total); if (!chunks[i] && (made === 0 || first)) { chunk(i); made++; } }
      chunks.forEach((c) => { c.position.x = near(c.userData.x, x) - c.userData.x; c.visible = Math.abs(c.position.x + c.userData.x - x) < 66; });
      for (const o of live) { const X = near(o.x, x); o.m.visible = Math.abs(X - x) < 26; if (o.m.visible) o.m.position.set(X, o.y + (tooted < 0.9 ? Math.abs(Math.sin((tooted / 0.9) * Math.PI * 2 + o.r)) * 0.28 : 0), o.z); }
      for (const o of gates) {
        const X = near(o.x, x), dx = X - o.x;
        for (const b of o.bars) { b.position.x = b.userData.x + dx; b.position.z = b.userData.z; b.rotation.z = b.userData.e * (1 - o.down) * 1.35; }
        for (const l of o.lamps) { l.position.x = l.userData.x + dx; l.material.color.set(o.down > 0.05 && (Math.floor(clock * 2) % 2 === 0) === l.userData.q > 0 ? '#ff3b30' : '#4a1512'); }
        for (const c of o.cars) { const e = c.userData.e, z = o.z + e * (2 - Math.min(14, o.go * o.go * 1.4)); c.position.set(X + (e > 0 ? -0.34 : 0.34), ground(o.x, z) + 0.05 + (Math.abs(z - o.z) < 0.7 ? 0.09 : 0), z); }
      }
    },
  };
}
export { near };
