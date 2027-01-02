// 2つ目のコース「虹と雲の上」。7色の虹の道が、雲の島から島へかかる。線路の決まり（駅の間隔・分かれ道・複線）は、街のコース（world-f.js）と同じ
import * as THREE from 'three';
import { Geo, material, GLOW } from './geo.js';
import { LEG, SPAN, FORK, MERGE, PAIR, smooth, mod, near, person } from './world-f.js';
import { coach, swift, birdShape } from './life.js';
import { rider } from './riders.js';

const TAU = Math.PI * 2, lerp = (a, b, u) => a + (b - a) * u, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const rand = (a, b, c = 0) => { const v = Math.sin(a * 91.7 + b * 263.3 + c * 47.9) * 43758.5453; return v - Math.floor(v); };

/* ---------- 線路 ---------- */
const FAR = 9.5, BEND = [[[8, 0], [17, 2], [30, 1], [50, 2], [60, 0]], [[8, 0], [18, 2.5], [32, 1], [46, 2.6], [60, 0]], [[8, 0], [16, 1.5], [30, 2.6], [46, 1], [60, 0]]];
const HILLS = [
  [[34, 17, 5.6], [LEG + 24, 8, 2.1], [LEG + 41, 8, 2.6], [LEG * 2 + 30, 14, 3.2]], // 大きな虹の橋 / 星の原っぱの波 / わたあめの丘
  [[25, 8, 1.7], [LEG + 33, 17, 4.6]], // かみなり雲の道 / 気球の国へのぼる橋。竜の道は平ら
];
const wind = (u, b) => { for (let i = 1; i < b.length; i++) if (u < b[i][0]) return lerp(b[i - 1][1], b[i][1], smooth(b[i - 1][0], b[i][0], u)); return 0; };
export function bend(x, r = 0) { x = mod(x, SPAN); const u = x % LEG; return r ? -FAR * smooth(FORK, 25, u) * (1 - smooth(45, MERGE, u)) : wind(u, BEND[Math.floor(x / LEG)]); }
export function rise(x, r = 0) { x = mod(x, SPAN); let y = 0; for (const [c, w, h] of HILLS[r]) if (Math.abs(x - c) < w) y += h * Math.cos((x - c) / w * Math.PI / 2) ** 2; return y; }
const split = (x) => { const u = mod(x, LEG); return u > FORK && u < MERGE; };
const ROUTES = [0, 1, 2].map((k) => [0, 1].map((r) => { const s = [0]; for (let i = 1; i <= LEG * 10; i++) { const a = k * LEG + (i - 1) / 10, b = i === LEG * 10 ? a + 0.0999 : k * LEG + i / 10; s.push(s[i - 1] + Math.hypot(0.1, bend(b, r) - bend(a, r), rise(b, r) - rise(a, r))); } return s; }));
const rail = { leg: 0, r: 0, s: ROUTES[0][0] };
export function setRail(leg, r) { rail.leg = leg; rail.r = r; rail.s = ROUTES[leg % 3][r]; }
export const railLength = () => rail.s[LEG * 10], way = () => rail.r;
export function xAt(s) {
  const o = rail.leg * LEG, p = rail.s, end = p[LEG * 10]; if (s <= 0) return o + s; if (s >= end) return o + LEG + s - end;
  let a = 0, b = LEG * 10; while (b - a > 1) { const m = (a + b) >> 1; if (p[m] <= s) a = m; else b = m; } return o + (a + (s - p[a]) / (p[b] - p[a])) / 10;
}
export const sAt = (x) => { const u = x - rail.leg * LEG, p = rail.s; if (u <= 0) return u; if (u >= LEG) return p[LEG * 10] + u - LEG; const i = Math.floor(u * 10); return lerp(p[i], p[Math.min(i + 1, LEG * 10)], u * 10 - i); };
export const pointAt = (s) => { const x = xAt(s); return V3(x, rise(x, rail.r), bend(x, rail.r)); };
export const inTunnel = () => false;

/* ---------- 見どころ・出来事の場所・空の色 ---------- */
export const DRAGON = { x: LEG * 2 + 31, z: -15.5 }, BALLOONS = { x: LEG + 33 };
export const PLACES = [[[13.6, 54], [14, 46]], [[13.6, 53], [13.4, 53.5]], [[13.8, 50], [54]]];
export const SIGHT = [null, { x: BALLOONS.x, pts: [[-4, 5.5, -16], [4, 5.5, -16], [0, 9, -15]] }, { x: DRAGON.x, pts: [[-4, 0, DRAGON.z], [4, 0, DRAGON.z], [0, 5.6, DRAGON.z]] }];
export const SKY = [ // 0=昼 1=午後 2=夕やけ 3=夜。並びは shed.js の SKY と同じ
  ['#5fb3f2', '#d9f1fd', '#eef4ff', '#a9a2e6', 1.5, '#fff0d2', 1.75, '#ffffff'],
  ['#7fb0ee', '#ffe6d2', '#fbf0ee', '#b79ad8', 1.45, '#ffdf9e', 1.75, '#fff3e4'],
  ['#8f78d6', '#ffc79a', '#f3d3e4', '#8f78cc', 1.4, '#ffa47c', 1.75, '#ffd2c4'],
  ['#161d4c', '#474c98', '#aab6f8', '#4d4b92', 1.3, '#a9b8ff', 0.9, '#6a74b8'],
];

/* ---------- 形の部品 ---------- */
const BOW = ['#ff7f86', '#ffb066', '#ffe680', '#8fe095', '#7dcdfb', '#8c9bff', '#cf9bff'], LAMP = '#ffe680';
const bowMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); // 虹は、夜にほんのり光る
bowMat.onBeforeCompile = (s) => { s.uniforms.uGlow = GLOW; s.fragmentShader = 'uniform float uGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * uGlow * 0.5;'); };
export function star(g, c, x, y, z, r, d = r * 0.34, tilt = 0, ry = 0) { // ぷっくりした星。正面は+z
  const P = (i) => { const a = (i / 10) * TAU + Math.PI / 2 + tilt, q = i % 2 ? r * 0.52 : r; return turn(Math.cos(a) * q, Math.sin(a) * q, 0); }, cs = Math.cos(ry), sn = Math.sin(ry), turn = (a, b, e) => [x + a * cs + e * sn, y + b, z - a * sn + e * cs], f = turn(0, 0, d), k = turn(0, 0, -d);
  const n0 = g.n.length; for (let i = 0; i < 10; i++) { const a = P(i), b = P(i + 1); g.quad(c, f, a, b, b); g.quad(c, k, b, a, a); }
  for (let i = n0; i < g.n.length; i += 3) { const u = g.n[i] * 0.55, v = g.n[i + 1] * 0.55 + 0.6, w = g.n[i + 2] * 0.55 + 0.25, l = Math.hypot(u, v, w); g.n[i] = u / l; g.n[i + 1] = v / l; g.n[i + 2] = w / l; } return g; // 上からの光を受けて、明るく見える
}
export function cloud(g, x, y, z, s, c = '#ffffff', seed = 1) { for (const [a, b, e, r] of [[0, 0.1, 0, 1], [-0.62, -0.06, 0.05, 0.74], [0.64, -0.04, 0.02, 0.78], [-0.28, 0.06, 0.3, 0.66], [0.32, 0, 0.32, 0.7], [1.08, -0.16, 0, 0.46], [-1.05, -0.17, 0.04, 0.44]]) g.put('ball', c, x + a * s, y + b * s, z + e * s, r * s * 1.1, r * s * (0.84 + 0.1 * rand(seed, a)), r * s); return g; }
export function rainbow(g, x, y, z, r, w = r * 0.07, n = 18) { // 半円の虹
  BOW.forEach((c, k) => { const q = r - k * w; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, P = (t, e, d) => [x + Math.cos(t) * e, y + Math.sin(t) * e, z + d]; g.quad(c, P(a, q - w, 0.04 * r), P(a, q, 0.04 * r), P(b, q, 0.04 * r), P(b, q - w, 0.04 * r)); g.quad(c, P(a, q, -0.04 * r), P(a, q - w, -0.04 * r), P(b, q - w, -0.04 * r), P(b, q, -0.04 * r)); if (!k) g.quad(c, P(a, q, 0.04 * r), P(a, q, -0.04 * r), P(b, q, -0.04 * r), P(b, q, 0.04 * r)); } }); return g;
}
export function balloonShape(g, a, b, s = 1, who = null, x0 = 0, y0 = 0, z0 = 0) { // しまもようの気球。原点はかごの底
  const N = 12, K = 7, R = 0.95 * s, cy = 2.35 * s, P = (i, k) => { const t = (i / N) * TAU, f = k / K, ph = f * Math.PI * 0.86, q = Math.sin(ph) * R, y = cy + Math.cos(ph) * R * (ph > Math.PI / 2 ? 1.32 : 1); return [x0 + Math.cos(t) * q, y0 + y, z0 + Math.sin(t) * q]; };
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) g.quad(k === 3 ? '#fffaf0' : i % 2 ? a : b, P(i + 1, k + 1), P(i, k + 1), P(i, k), P(i + 1, k));
  g.stand('#c08a50', x0, y0, z0, 0.5 * s, 0.34 * s, 0.5 * s); g.box('#8a5f3a', x0, y0 + 0.34 * s, z0, 0.56 * s, 0.07 * s, 0.56 * s); for (const q of [-1, 1]) for (const e of [-1, 1]) g.box('#f3ead6', x0 + q * 0.24 * s, y0 + 0.75 * s, z0 + e * 0.24 * s, 0.025 * s, 0.84 * s, 0.025 * s);
  if (who) merge(g, rider(who).stand, x0, y0 + 0.16 * s, z0, 0.9 * s); return g;
}
function merge(g, geo, x, y, z, s = 1, ry = 0) { const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color, a = Math.cos(ry), b = Math.sin(ry); for (let i = 0; i < p.count; i++) { const X = p.getX(i) * s, Z = p.getZ(i) * s; g.p.push(x + X * a + Z * b, y + p.getY(i) * s, z - X * b + Z * a); g.n.push(n.getX(i) * a + n.getZ(i) * b, n.getY(i), -n.getX(i) * b + n.getZ(i) * a); g.c.push(c.getX(i), c.getY(i), c.getZ(i)); } }
const face = (g, x, y, z, s, glad = true) => { for (const o of [-1, 1]) { g.put('ball', '#3a3050', x + o * 0.17 * s, y + 0.04 * s, z, 0.085 * s, 0.11 * s, 0.05 * s).put('ball', '#ffb3c4', x + o * 0.31 * s, y - 0.07 * s, z - 0.02 * s, 0.12 * s, 0.07 * s, 0.04 * s); if (!glad) g.box('#3a3050', x + o * 0.17 * s, y + 0.16 * s, z, 0.17 * s, 0.035 * s, 0.04 * s, 0, 0, o * 0.45); } for (let i = -2; i <= 2; i++) g.box('#3a3050', x + i * 0.032 * s, y - 0.1 * s + (glad ? 1 : -1) * i * i * 0.011 * s, z, 0.04 * s, 0.025 * s, 0.03 * s); return g; };

// 雲の玉。数が多いので、面の少ない形で作り、影も落とさない
const BLOB = [[15, 9], [12, 7], [9, 6]].map(([a, b]) => { const g = new THREE.SphereGeometry(0.5, a, b).toNonIndexed(); return [g.attributes.position.array, g.attributes.normal.array]; }), BC = new THREE.Color(), SHADE = new THREE.Color('#b9b2e8');
function blob(g, c, x, y, z, w, h, d) { const [p, n] = BLOB[z < -12 ? 2 : w > 1.5 ? 0 : 1]; BC.set(c); for (let i = 0; i < p.length; i += 9) { if (n[i + 1] < -0.75 && n[i + 4] < -0.75 && n[i + 7] < -0.75) continue; for (let k = i; k < i + 9; k += 3) { const a = n[k] / w, b = n[k + 1] / h, e = n[k + 2] / d, l = Math.hypot(a, b, e), u = 0.62 * (1 - smooth(-0.75, 0.35, b / l)); g.p.push(x + p[k] * w, y + p[k + 1] * h, z + p[k + 2] * d); g.n.push(a / l, b / l, e / l); g.c.push(lerp(BC.r, SHADE.r, u), lerp(BC.g, SHADE.g, u), lerp(BC.b, SHADE.b, u)); } } } // 下へ行くほど、むらさきにかげる
/* ---------- 雲の島。上は平らで歩ける。ふちは、もこもこ ---------- */
const band = (z, c) => Math.max(0, z - c - 0.95, c - PAIR - 0.95 - z), toRail = (x, z) => Math.min(band(z, bend(x)), split(x) ? band(z, bend(x, 1)) : 99);
const lowRail = (x, z) => { let y = 99; for (const r of [0, 1]) if ((!r || split(x)) && band(z, bend(x, r)) < 1.4) y = Math.min(y, rise(x, r)); return y; }; // 近くを通る虹の道の高さ
function puff(g, c, x, y, z, s, flat = 0.72) { let top = 99; for (const q of [-0.45, 0, 0.45]) for (const e of [-0.45, 0, 0.45]) top = Math.min(top, lowRail(x + q * s, z + e * s)); blob(g, c, x, Math.min(y, top - 0.16 - s * flat * 0.5), z, s, s * flat, s); } // 虹の道より上に、はみ出さない
const ISLES = [ // x, z, 横, 奥行き, 高さ, 世界(0=にじの庭 1=星 2=わたあめ), 駅か
  ...[0, 1, 2].map((k) => ({ x: k * LEG - 2.5, z: -1.9, a: 13.5, b: 6.6, y: -0.13, k, st: true })),
  ...[[22, -4.2, 4.2, 1.9], [46.5, -4, 4.6, 1.9], [13, 8.6, 5.5, 2.6], [30, 9.4, 5, 2.4], [51, 8.8, 6, 2.6], [12, -18.5, 6.5, 4], [31, -19, 9, 4.6], [52, -17.5, 7, 4.2], [22, -30, 9, 4], [44, -31, 10, 4.5]].map(([x, z, a, b]) => ({ x, z, a, b, k: 0 })),
  ...[[22, -4, 4.4, 1.8], [45, -4, 4.8, 1.8], [12, 8.7, 5.5, 2.5], [32, 9.2, 6.5, 2.8], [53, 8.6, 5.5, 2.4], [11, -18.5, 6.5, 4], [33, -20, 9.5, 4.8], [54, -18, 7, 4], [20, -31, 10, 4.5], [46, -30, 9, 4]].map(([x, z, a, b]) => ({ x: x + LEG, z, a, b, k: 1 })),
  ...[[21, -4.3, 4.2, 1.9], [43, -4.3, 5.6, 1.9], [13, 8.6, 6, 2.6], [33, 9.6, 6, 2.6], [52, 8.7, 6, 2.6], [11, -18.5, 6.5, 4], [47, -20.5, 7, 4], [24, -29, 9, 4.2], [45, -32, 9, 4]].map(([x, z, a, b]) => ({ x: x + LEG * 2, z, a, b, k: 2 })),
].map((o, i) => ({ ...o, i, y: o.y ?? (o.z > 5 ? -1.35 : o.z > -10 ? -0.75 : -0.9 - rand(i, 4) * 1.1) }));
const HUES = [['#ffffff', '#fbf4ff', '#e3ddf8'], ['#fffdf4', '#f3f4ff', '#d8dbf9'], ['#fff6fb', '#ffeaf4', '#eed6f0']];
function isle(g, o, soft) {
  const [c0, c1, c2] = HUES[o.k], N = 26, P = (i, f) => { const t = (i / N) * TAU, x = o.x + Math.cos(t) * o.a * f, z = o.z + Math.sin(t) * o.b * f; return [x, o.y + 0.02 - 0.3 * f ** 6, z]; };
  for (let i = 0; i < N; i++) { for (const [f, h] of [[0, 0.45], [0.45, 0.8], [0.8, 1]]) g.quad(c0, P(i + 1, h), P(i, h), P(i, f), P(i + 1, f)); }
  const far = o.z < -12, n = Math.round((o.a + o.b) * (far ? 1.25 : 1.6)); for (let i = 0; i < n; i++) { // ふち。大小の玉を重ねて、形をくずす
    const t = ((i + rand(o.i, i) * 0.8) / n) * TAU, u = rand(o.i, i, 1), s = (far ? 1.5 : 1.15) + u * u * 2.1, q = 1 + (rand(o.i, i, 3) - 0.6) * 0.16, x = o.x + Math.cos(t) * o.a * q, z = o.z + Math.sin(t) * o.b * q; puff(soft, i % 3 ? c0 : c1, x, o.y - s * 0.2 + rand(o.i, i, 2) * 0.12, z, s, 0.7);
    if (i % 2) puff(soft, c1, o.x + Math.cos(t + 0.1) * o.a * 0.92, o.y - 1.0, o.z + Math.sin(t + 0.1) * o.b * 0.92, 1.9 + u * 1.2, 0.8); if (i % 3 === 0) puff(soft, c2, o.x + Math.cos(t) * o.a * 0.66, o.y - 1.9, o.z + Math.sin(t) * o.b * 0.66, 2.6 + u, 0.8);
  }
  g.fine = far ? 1.3 : 0.5;
  furnish(g, o); g.fine = 0.5;
}

/* ---------- 島の上の物 ---------- */
const P = {
  candy(g, x, y, z, r) { const s = 0.85 + r * 0.55, c = ['#ffb3cf', '#ffc9de', '#c9b6f7', '#a9dcf7'][Math.floor(r * 4)]; for (let i = 0; i < 5; i++) g.put('post', i % 2 ? '#ffffff' : '#f7a1bd', x, y + (0.08 + i * 0.16) * s, z, 0.12 * s, 0.16 * s, 0.12 * s); for (const [a, b, e, q] of [[0, 1.2, 0, 1], [-0.34, 1.02, 0.12, 0.64], [0.36, 1.05, 0.08, 0.66], [0.06, 1.58, 0.02, 0.62], [-0.05, 1.06, 0.34, 0.6]]) g.put('ball', c, x + a * s, y + b * s, z + e * s, q * s, q * s * 0.86, q * s); }, // わたあめの木
  lolly(g, x, y, z, r) { const h = 0.9 + r * 0.5, c = BOW[Math.floor(r * 7)]; g.put('post', '#ffffff', x, y + h / 2, z, 0.07, h, 0.07); for (const [d, q] of [[0.62, c], [0.42, '#ffffff'], [0.24, c]]) g.put('tube', q, x, y + h + 0.2, z + 0.02 + (0.62 - d) * 0.06, d, 0.12, d, 0, Math.PI / 2); },
  flower(g, x, y, z, r) { for (let i = 0; i < 4; i++) { const a = x + (i - 1.5) * 0.24, b = z + (rand(i, r) - 0.5) * 0.5, c = BOW[Math.floor(rand(i, r, 1) * 7)], h = 0.16 + rand(i, r, 2) * 0.1; g.box('#7cc98a', a, y + h / 2, b, 0.025, h, 0.025); for (let k = 0; k < 5; k++) { const t = (k / 5) * TAU; g.put('rock', c, a + Math.cos(t) * 0.065, y + h, b + Math.sin(t) * 0.065, 0.09, 0.05, 0.09); } g.put('rock', '#fff6c8', a, y + h + 0.02, b, 0.07, 0.06, 0.07); } },
  starplant(g, x, y, z, r) { const h = 0.45 + r * 0.55; g.put('post', '#b8c4f5', x, y + h / 2, z, 0.05, h, 0.05); for (const o of [-1, 1]) g.put('ball', '#b8c4f5', x + o * 0.1, y + h * 0.4, z, 0.2, 0.07, 0.1, 0, 0, o * 0.5); star(g, LAMP, x, y + h + 0.16, z, 0.22 + r * 0.08, undefined, r - 0.5); },
  crystal(g, x, y, z, r) { for (const [a, h, t] of [[0, 1, 0], [-0.2, 0.62, 0.35], [0.22, 0.7, -0.3]]) { const c = ['#a9dcff', '#c9b6ff', '#ffc2e6'][Math.floor(r * 3)], s = 0.8 + r * 0.5; g.put('post', c, x + a * s, y + h * 0.35 * s, z, 0.22 * s, h * 0.7 * s, 0.22 * s, 0, 0, t).put('cone', c, x + (a - Math.sin(t) * h * 0.46) * s, y + h * 0.8 * s, z, 0.23 * s, 0.26 * s, 0.23 * s, 0, 0, t); } },
  bush(g, x, y, z, r) { const c = HUES[2][Math.floor(r * 2)]; for (const [a, b, s] of [[-0.2, 0, 0.42], [0.2, 0.05, 0.46], [0, -0.14, 0.52]]) g.put('ball', r > 0.6 ? '#dff3ff' : c, x + a, y + 0.1, z + b, s, s * 0.8, s); },
  hut(g, x, y, z, r) { // 雲の家。丸い壁に、とんがり屋根
    const roof = ['#f58fb0', '#7db8f0', '#a890ee', '#6fcfae'][Math.floor(r * 4)], s = 1 + r * 0.25; g.put('tube', '#fffaf4', x, y + 0.48 * s, z, 1.25 * s, 0.98 * s, 1.25 * s).put('tube', roof, x, y + 0.98 * s, z, 1.5 * s, 0.07 * s, 1.5 * s).put('cone', roof, x, y + 1.5 * s, z, 1.55 * s, 1 * s, 1.55 * s, 0.39); star(g, LAMP, x, y + 2.12 * s, z, 0.17 * s); g.box('#b98a63', x, y + 0.3 * s, z + 0.61 * s, 0.34 * s, 0.6 * s, 0.07).put('tube', '#b98a63', x, y + 0.6 * s, z + 0.61 * s, 0.34 * s, 0.07, 0.34 * s, 0, Math.PI / 2);
    for (const o of [-1, 1]) { const a = o * 0.72; g.put('tube', '#ffffff', x + Math.sin(a) * 0.62 * s, y + 0.56 * s, z + Math.cos(a) * 0.62 * s, 0.34 * s, 0.05, 0.34 * s, a, Math.PI / 2).put('tube', LAMP, x + Math.sin(a) * 0.64 * s, y + 0.56 * s, z + Math.cos(a) * 0.64 * s, 0.25 * s, 0.05, 0.25 * s, a, Math.PI / 2); } for (const [a, b, q] of [[-0.62, 0.3, 0.5], [0.66, 0.24, 0.46], [0.3, 0.62, 0.34], [-0.34, 0.6, 0.32]]) g.put('ball', '#ffffff', x + a * s, y + 0.06, z + b * s, q, q * 0.8, q);
  },
  mill(g, x, y, z, r) { g.put('flare', '#fffaf4', x, y + 0.85, z, 0.9, 1.7, 0.9, 0, Math.PI).put('cone', '#a890ee', x, y + 1.98, z, 1.05, 0.62, 1.05, 0.39); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4 + r, c = BOW[(i * 2) % 7]; g.box('#ffffff', x + Math.cos(a) * 0.5, y + 1.6 + Math.sin(a) * 0.5, z + 0.52, 1, 0.06, 0.04, 0, 0, a).box(c, x + Math.cos(a + 0.16) * 0.62, y + 1.6 + Math.sin(a + 0.16) * 0.62, z + 0.52, 0.72, 0.24, 0.03, 0, 0, a); } star(g, LAMP, x, y + 1.6, z + 0.58, 0.14); g.box('#b98a63', x, y + 0.26, z + 0.34, 0.28, 0.52, 0.1); },
  castle(g, x, y, z, s = 1) { // 虹のお城
    const W = '#fff4fb', T = (a, b, r, h, c) => { g.put('tube', W, x + a * s, y + (h / 2) * s, z + b * s, r * 2 * s, h * s, r * 2 * s).put('tube', '#f3d6ea', x + a * s, y + h * s, z + b * s, r * 2.3 * s, 0.16 * s, r * 2.3 * s).put('cone', c, x + a * s, y + (h + r * 1.5) * s, z + b * s, r * 2.5 * s, r * 2.9 * s, r * 2.5 * s, 0.39); star(g, LAMP, x + a * s, y + (h + r * 3.1) * s, z + b * s, 0.2 * s); for (let i = 0; i < Math.floor(h / 1.1); i++) g.put('tube', LAMP, x + a * s, y + (0.9 + i * 1.05) * s, z + (b + r) * s, 0.3 * s, 0.06, 0.42 * s, 0, Math.PI / 2); };
    g.stand(W, x, y, z, 3.6 * s, 1.7 * s, 1.5 * s); for (let i = 0; i < 7; i++) g.stand('#f3d6ea', x + (-1.62 + i * 0.54) * s, y + 1.7 * s, z + 0.66 * s, 0.3 * s, 0.24 * s, 0.2 * s); T(-1.9, 0.2, 0.5, 2.7, '#f58fb0'); T(1.9, 0.2, 0.5, 2.7, '#7db8f0'); T(-0.75, -0.5, 0.55, 3.9, '#a890ee'); T(0.8, -0.5, 0.5, 3.4, '#6fcfae'); T(0, -0.8, 0.5, 5, '#ffb066'); g.put('tube', '#b98a63', x, y + 0.62 * s, z + 0.76 * s, 0.9 * s, 0.1, 0.9 * s, 0, Math.PI / 2).box('#b98a63', x, y + 0.31 * s, z + 0.76 * s, 0.9 * s, 0.62 * s, 0.1);
  },
  moon(g, x, y, z, r) { for (let i = 0; i < 15; i++) { const t = (i / 14 - 0.5) * 4, q = 0.16 + 0.34 * Math.cos(t / 2) ** 0.8; g.put('ball', LAMP, x - Math.cos(t) * 0.95, y + 1.25 + Math.sin(t) * 1.02, z, q * 1.1, q * 1.2, q * 0.9); } merge(g, rider('うさぎ').stand, x - 0.2, y + 0.38, z + 0.06, 0.85, 0.3); }, // 三日月のいすと、うさぎ
  slide(g, x, y, z) { rainbow(g, x, y - 0.1, z, 1.7, 0.16, 16); for (const o of [-1, 1]) cloud(g, x + o * 1.25, y + 0.05, z + 0.1, 0.42); }, // 小さな虹
  sheep(g, x, y, z, r) { merge(g, rider('ひつじ').stand, x, y, z, 1.3, r * 6); },
  fall(g, x, y, z) { const c = ['#bfe8ff', '#e6f7ff', '#9fd8fb']; g.put('tube', '#d8eefb', x, y + 0.04, z - 0.5, 1.5, 0.1, 1.1); g.put('tube', '#8fd2fa', x, y + 0.07, z - 0.5, 1.28, 0.1, 0.9); for (let i = 0; i < 7; i++) g.box(c[i % 3], x - 0.42 + i * 0.14, y - 2.1, z + 0.34 + (i % 2) * 0.03, 0.15, 4.4, 0.06); for (let i = 0; i < 6; i++) g.put('ball', '#ffffff', x - 0.5 + i * 0.2, y - 4.1 - (i % 2) * 0.2, z + 0.4, 0.6, 0.5, 0.5); }, // 島から落ちる滝
};
const MIX = [[['flower', 0.36], ['bush', 0.5], ['hut', 0.64], ['candy', 0.82], ['mill', 0.88], ['sheep', 1]], [['starplant', 0.52], ['crystal', 0.72], ['bush', 0.84], ['hut', 0.94], ['sheep', 1]], [['candy', 0.56], ['lolly', 0.76], ['flower', 0.86], ['hut', 0.94], ['bush', 1]]], LOW = [['flower', 'bush', 'flower'], ['starplant', 'bush', 'starplant'], ['flower', 'bush', 'flower']], BULK = { hut: 1.1, mill: 1, candy: 0.75, moon: 1.3, crystal: 0.55 };
const SPECIAL = [[31, -19, 'castle', 1.15], [12, -18, 'slide'], [52, -17.5, 'mill'], [46.5, -4, 'slide'], [30, 9.4, 'fall'], [LEG + 11, -18.5, 'moon'], [LEG + 54, -18, 'moon'], [LEG + 32, 9.6, 'fall'], [LEG * 2 + 11, -18.5, 'castle', 0.85], [LEG * 2 + 47, -20.5, 'slide'], [LEG * 2 + 13, 9, 'fall']];
function furnish(g, o) {
  const put = []; for (const [x, z, kind, s] of SPECIAL) if (Math.hypot((x - o.x) / o.a, (z - o.z) / o.b) < 1) { const ok = o.st ? null : kind; if (ok) { P[ok](g, x, o.y, kind === 'fall' ? o.z + o.b * 0.82 : z, s ?? 0.5); put.push([x, z, kind === 'castle' ? 3 : 1.9]); } }
  for (let i = 0; i < o.a * o.b * (o.z < -12 ? 0.95 : 1.5); i++) {
    const t = rand(o.i, i, 11) * TAU, f = Math.sqrt(rand(o.i, i, 12)) * 0.86, x = o.x + Math.cos(t) * o.a * f, z = o.z + Math.sin(t) * o.b * f, r = rand(o.i, i, 13), sx = x - Math.round(x / LEG) * LEG, front = z > 2.6 || (!o.st && o.z > -6); let kind = front ? LOW[o.k][Math.floor(r * 3)] : MIX[o.k].find(([, p]) => rand(o.i, i, 14) < p)[0];
    if (o.st && ((z > -6.4 && z < 2.5) || (sx > 2 && z > -7))) continue; if (o.st && !front && kind === 'hut') kind = 'candy'; if (toRail(x, z) < 0.7 + (BULK[kind] ?? 0.3)) continue; if (sx > 9.5 && sx < 16 && z > -9 && z < 6) continue; const b = BULK[kind] ?? 0.34; if (put.some(([X, Z, q]) => Math.hypot(X - x, Z - z) < q + b)) continue; put.push([x, z, b]); P[kind](g, x, o.y, z, r);
  }
}

/* ---------- 駅。ホームの大きさと場所は、街のコースと同じ ---------- */
function station(g, sx, k, soft) {
  const [wall, trim, roof] = [['#fffaf4', '#8fb8ec', '#7db8f0'], ['#f1efff', '#b3a5f0', '#8f86e0'], ['#fff1f7', '#f2a6c4', '#f58fb0']][k], X = sx - 2, Z = -4.3;
  g.stand('#d9d2f2', sx - 2.9, -0.1, -1.18, 15.4, 0.33, 1.15); g.stand('#ffffff', sx - 2.9, 0.23, -1.18, 15.4, 0.04, 1.15); g.stand(LAMP, sx - 2.9, 0.27, -0.72, 15.4, 0.012, 0.1); g.stand('#d9d2f2', sx - 2.9, -0.15, 1.25, 15.4, 0.23, 1.35); g.stand('#ffffff', sx - 2.9, 0.08, 1.25, 15.4, 0.03, 1.35); g.stand(LAMP, sx - 2.9, 0.11, 0.7, 15.4, 0.012, 0.08);
  for (let i = 0; i < 20; i++) { const x = sx - 10.4 + i * 0.79; if (i % 2) g.stand(BOW[i % 7], x, 0.271, -1.2, 0.4, 0.006, 0.4); } // ホームの色タイル
  g.put('tube', wall, X, 0.75, Z, 2.5, 1.5, 1.9).put('tube', trim, X, 1.52, Z, 2.8, 0.1, 2.2).put('cone', roof, X, 2.25, Z, 2.85, 1.45, 2.3, 0.39); for (const o of [-1, 1]) { g.put('tube', wall, X + o * 1.75, 0.6, Z + 0.1, 1.3, 1.25, 1.3).put('tube', trim, X + o * 1.75, 1.24, Z + 0.1, 1.5, 0.08, 1.5).put('cone', roof, X + o * 1.75, 1.85, Z + 0.1, 1.55, 1.15, 1.55, 0.39); star(g, LAMP, X + o * 1.75, 2.56, Z + 0.1, 0.18); g.put('tube', '#ffffff', X + o * 1.75, 0.7, Z + 0.74, 0.5, 0.07, 0.5, 0, Math.PI / 2).put('tube', LAMP, X + o * 1.75, 0.7, Z + 0.77, 0.38, 0.07, 0.38, 0, Math.PI / 2); }
  g.box('#b98a63', X, 0.5, Z + 0.95, 0.66, 0.9, 0.08).put('tube', '#b98a63', X, 0.95, Z + 0.95, 0.66, 0.08, 0.66, 0, Math.PI / 2); g.put('tube', '#ffffff', X, 2.0, Z + 0.84, 0.56, 0.06, 0.56, 0, Math.PI / 2 - 0.2); g.box('#4a4070', X, 2.08, Z + 0.89, 0.04, 0.18, 0.02).box('#4a4070', X + 0.06, 2, Z + 0.9, 0.14, 0.04, 0.02);
  if (k === 0) rainbow(g, X, 1.5, Z - 0.9, 2.5, 0.17, 20); else if (k === 1) star(g, LAMP, X, 3.45, Z, 0.62); else { for (const o of [-1, 1]) for (let i = 0; i < 4; i++) g.put('ball', '#ffffff', X + o * (1 + i * 0.42), 2.75 + i * 0.28, Z - 0.5, 0.95 - i * 0.14, 0.34, 0.16, 0, 0, o * (0.5 + i * 0.12)); star(g, LAMP, X, 3.2, Z, 0.3); } // 屋根のかざり: 虹 / 大きな星 / 天使の羽
  for (const [a, b, s] of [[-3, 0.5, 1], [3.1, 0.4, 0.9], [-1.1, 1.1, 0.55], [1.2, 1.12, 0.5]]) g.put('ball', '#ffffff', X + a, 0.05, Z + b, s, s * 0.7, s * 0.8);
  for (let i = 0; i < 24; i++) blob(soft, '#ffffff', sx - 10.6 + i * 0.68 + rand(i, k) * 0.3, -0.12 - rand(i, k, 2) * 0.12, 2.1 + rand(i, k, 3) * 0.25, 0.6 + rand(i, k, 1) ** 2 * 1.5, 0.45 + rand(i, k, 1) * 0.4, 0.8); // ホームのふちの雲
  for (const o of [-7.6, -5.4, 2.9]) { g.stand(trim, sx + o, 0.45, -1.5, 0.8, 0.05, 0.26); g.stand(trim, sx + o, 0.55, -1.63, 0.8, 0.22, 0.04); for (const q of [-0.3, 0.3]) g.stand('#ffffff', sx + o + q, 0.26, -1.5, 0.05, 0.2, 0.2); } for (const o of [-9.6, 3.6]) { g.put('post', '#ffffff', sx + o, 0.8, -1.55, 0.06, 1.1, 0.06); star(g, LAMP, sx + o, 1.5, -1.55, 0.22); }
}

/* ---------- 区画 ---------- */
const CHUNK = 14, D = 0.35;
function buildChunk(n) {
  const x0 = n * CHUNK, g = new Geo(), b = new Geo(), soft = new Geo(), here = (x) => mod(x, SPAN) >= x0 && mod(x, SPAN) < x0 + CHUNK; g.fine = 0.5;
  for (const w of [0, 1]) for (let i = 0; i < CHUNK / D; i++) { // 虹の道。2本の線路が乗る幅
    const x = x0 + i * D, y = x + D; if (w && !split(x) && !split(y)) continue; const low = w * 0.012, W = (2 * 0.95 + PAIR) / 7, at = (q, o, h) => { const s = (bend(q + 0.05, w) - bend(q - 0.05, w)) / 0.1, l = Math.hypot(1, s); return [q - (s / l) * o, rise(q, w) + h - low, bend(q, w) + o / l]; };
    BOW.forEach((c, k) => { const o1 = 0.95 - k * W, o0 = o1 - W; b.quad(c, at(x, o0, 0.03), at(x, o1, 0.03), at(y, o1, 0.03), at(y, o0, 0.03)); }); const o0 = 0.95, o1 = -PAIR - 0.95;
const free = (o) => { if (!split(x) && !split(y)) return true; const z = bend(x + D / 2, w) + o, c = bend(x + D / 2, 1 - w); return z > c + 0.97 || z < c - PAIR - 0.97; }, e0 = free(o0), e1 = free(o1);
    if (e0) { b.quad('#ffffff', at(x, o0, 0.03), at(x, o0 + 0.1, 0.07), at(y, o0 + 0.1, 0.07), at(y, o0, 0.03)); b.quad('#ff9aa5', at(x, o0 + 0.1, 0.07), at(x, o0 + 0.04, -0.22), at(y, o0 + 0.04, -0.22), at(y, o0 + 0.1, 0.07)); } if (e1) b.quad('#ffffff', at(x, o1 - 0.1, 0.07), at(x, o1, 0.03), at(y, o1, 0.03), at(y, o1 - 0.1, 0.07)); b.quad('#dcd2f7', at(x, o0 + 0.04, -0.22), at(x, o1, -0.22), at(y, o1, -0.22), at(y, o0 + 0.04, -0.22));
    for (const off of [0, -PAIR]) { const m = x + D / 2, a = Math.atan2(bend(m + 0.05, w) - bend(m - 0.05, w), 0.1), t = Math.atan2(rise(m + 0.05, w) - rise(m - 0.05, w), 0.1); soft.box('#ffffff', m, rise(m, w) + 0.065 - low, bend(m, w) + off, 0.12, 0.06, 0.6, -a, 0, t); for (const o of [-0.17, 0.17]) { const e = off + o; soft.quad('#c9d2ea', at(x, e - 0.024, 0.13), at(x, e + 0.024, 0.13), at(y, e + 0.024, 0.13), at(y, e - 0.024, 0.13)); soft.quad('#8b95bd', at(x, e + 0.024, 0.13), at(x, e + 0.024, 0.06), at(y, e + 0.024, 0.06), at(y, e + 0.024, 0.13)); } }
    const n2 = Math.round(x / D); if (n2 % 6 === 0 && e0) { const [sx, sy, sz] = at(x, 1.02, 0.17); star(g, LAMP, sx, sy, sz + 0.02, 0.13, 0.05); } // ふちの星
    if (n2 % 4 === 0) for (const [o, s] of [[1.15, 1.25], [-PAIR - 1.2, 1.3], [-0.6, 1.9], [-2, 1.8]]) { const h = rise(x, w), u = rand(n2, o, 2), q = at(x + rand(n2, o, 4) - 0.5, o, 0); if (rand(n2, o, 5) < (h > 1.1 ? 0.72 : 0.3)) continue; puff(soft, o === 1.15 ? '#ffffff' : '#eee8fb', q[0] + rand(n2, o) * 0.5, h - 0.5 - (h > 1.1 ? 0.5 : 0) - rand(n2, o, 1) * 0.3, q[2] + (o > 0 ? 0.25 : o < -3 ? -0.25 : 0), s * (0.6 + u * u * 1.5), 0.7); } // 道を支える雲
  }
  for (const o of ISLES) if (here(o.x)) isle(o.z < -12 ? soft : g, o, soft); for (let s = 0; s < 3; s++) if (here(s * LEG - 1.5)) station(g, s || n < 8 ? s * LEG : SPAN, s, soft);
  const m = g.mesh(), r = new THREE.Mesh(b.build(), bowMat); r.receiveShadow = true; const q = new THREE.Group(); const w = soft.mesh(); w.castShadow = false; q.add(m, r, w); q.userData.x = x0 + CHUNK / 2; return q;
}

/* ---------- 動く物 ---------- */
function wings(m) { const g = new Geo(); for (const o of [-1, 1]) for (let i = 0; i < 3; i++) g.put('ball', '#ffffff', o * (0.13 + i * 0.07), 0.38 + i * 0.05, -0.1, 0.22 - i * 0.04, 0.1, 0.05, 0, 0, o * (0.7 + i * 0.1)); m.add(g.mesh()); return m; } // 雲の国の人には、小さな羽がある
function makeDragon(scene) { // 竜。頭が通った跡を、体がついていく
  const N = 17, skin = '#4fc3a1', back = '#8fe3c4', parts = [], h = new Geo(); h.put('ball', skin, 0, 0, 0, 1.15, 0.95, 0.98).put('ball', back, 0.5, -0.12, 0, 0.82, 0.56, 0.72).put('ball', '#fff3c9', 0.42, -0.3, 0, 0.8, 0.34, 0.6);
  for (const o of [-1, 1]) { h.put('ball', '#ffffff', 0.34, 0.3, o * 0.3, 0.32, 0.36, 0.2).put('ball', '#2b2440', 0.42, 0.3, o * 0.37, 0.17, 0.22, 0.12).put('ball', '#2f7f6b', 0.88, 0.0, o * 0.14, 0.07, 0.06, 0.06).put('ball', '#ffb3c4', 0.5, -0.04, o * 0.37, 0.18, 0.11, 0.06).put('cone', LAMP, -0.16, 0.68, o * 0.24, 0.19, 0.62, 0.19, 0, 0, 0.45).put('ball', '#ff9fbf', -0.42, 0.24, o * 0.42, 0.5, 0.34, 0.16, o * 0.4); for (let i = 0; i < 5; i++) h.put('ball', LAMP, 0.72 - i * 0.16, -0.02 - Math.sin(i * 0.8) * 0.12, o * (0.36 + i * 0.13), 0.14, 0.05, 0.14); } for (let i = 0; i < 4; i++) h.put('cone', '#ff9fbf', -0.42 - i * 0.05, 0.42 - i * 0.2, 0, 0.3, 0.5, 0.3, 0, 0, 0.9 + i * 0.3);
  const head = h.mesh(); scene.add(head); for (let i = 0; i < N; i++) { const g = new Geo(), s = 0.92 * (1 - (i / N) ** 1.6 * 0.72) * (i ? 1 : 0.95); g.put('ball', i % 2 ? skin : '#5fd0ae', 0, 0, 0, 0.78, s, s).put('ball', '#fff3c9', 0, -s * 0.18, 0, 0.66, s * 0.74, s * 0.8).put('cone', '#ff9fbf', 0, s * 0.52, 0, 0.26, 0.36, 0.16); if (i === 3 || i === 9) for (const o of [-1, 1]) { g.box(skin, 0.1, -s * 0.5, o * s * 0.42, 0.18, 0.36, 0.16, 0, 0, 0.4); g.put('ball', LAMP, 0.22, -s * 0.72, o * s * 0.42, 0.24, 0.12, 0.2); } if (i === N - 1) for (const q of [-0.5, 0, 0.5]) g.put('ball', '#ff9fbf', -0.4, q * 0.5, 0, 0.7, 0.2, 0.2, 0, 0, -q); const m = g.mesh(); scene.add(m); parts.push(m); }
  let trail = [], tm = 0; const A = V3(), B = V3(), q = new THREE.Quaternion(), X = V3(1, 0, 0), all = [head, ...parts];
  return { update(x, dt, leap) { // leap=呼ばれてからの割合（1以上なら、のんびり飛んでいる）
    const on = Math.abs(x - (this.cam ?? x)) < 46; all.forEach((m) => { m.visible = on; }); if (!on) { trail = []; return; } tm += dt; const a = tm * 0.75, rest = V3(Math.cos(a) * 3.6, 1.5 + Math.sin(a * 2) * 0.55, DRAGON.z + Math.sin(a) * 1.5); let p = rest; const u = leap;
    if (u < 1) { const w = smooth(0, 0.16, u) * (1 - smooth(0.84, 1, u)), t = -Math.PI / 2 + smooth(0.04, 0.96, u) * TAU * 2; p = rest.lerp(V3(Math.cos(t) * 3.1, 3.1 + Math.sin(t) * 2.7, DRAGON.z + 1.6), w); } // 宙返りを2回
    if (!trail.length || trail[0].distanceTo(p) > 20) { trail = []; for (let i = 0; i < 70; i++) { const b = a - i * 0.045; trail.push(V3(Math.cos(b) * 3.6, 1.5 + Math.sin(b * 2) * 0.55, DRAGON.z + Math.sin(b) * 1.5)); } } if (trail[0].distanceTo(p) > 0.02) trail.unshift(p.clone()); if (trail.length > 420) trail.length = 420;
    let i = 0, d = 0; const at = (want) => { while (i < trail.length - 2) { const l = trail[i].distanceTo(trail[i + 1]); if (d + l >= want) return A.copy(trail[i]).lerp(trail[i + 1], (want - d) / (l || 1)); d += l; i++; } return A.copy(trail[trail.length - 1]); };
    let prev = trail[0].clone(); all.forEach((m, n) => { const c = at(n * 0.52 + (n ? 0.1 : 0)).clone(); B.copy(n ? prev : trail[0]).sub(n ? c : trail[Math.min(3, trail.length - 1)]); if (B.lengthSq() > 1e-5) { B.normalize(); const yaw = Math.atan2(-B.z, B.x), pit = Math.asin(Math.max(-1, Math.min(1, B.y))); m.rotation.set(0, yaw, pit, 'YXZ'); } m.position.set(x + c.x, c.y + 0.3, c.z); prev = c; }); } };
}
const sheepShape = () => { const g = new Geo(); merge(g, rider('ひつじ').stand, 0, 0, 0, 1); return g.build(); };

/* ---------- 出来事の形。線路の上に置くので、足元がy=0 ---------- */
const bolt = (g, x, y, z, s) => { for (const [a, b, r] of [[0.06, 0.16, -0.5], [0, 0, 1.15], [-0.05, -0.17, -0.5]]) g.box(LAMP, x + a * s, y + b * s, z, 0.11 * s, 0.3 * s, 0.07 * s, 0, 0, r); };
export const JAM = {
  かみなり(g) { cloud(g, 0, 0.72, 0, 0.92, '#8d86bd', 2); face(g, 0, 0.76, 0.62, 1.25, false); for (const o of [-0.5, 0.05, 0.55]) bolt(g, o, 0.16, 0.2, 0.8); }, // おこった、かみなり雲
  にこにこ雲(g) { cloud(g, 0, 0.72, 0, 0.92, '#ffffff', 2); face(g, 0, 0.76, 0.62, 1.25, true); },
  ほし(g) { star(g, LAMP, 0, 0.42, 0, 0.44, 0.19); for (const o of [-1, 1]) g.put('ball', '#3a3050', o * 0.1, 0.44, 0.16, 0.055, 0.08, 0.04).put('ball', '#ffb38a', o * 0.17, 0.36, 0.13, 0.08, 0.05, 0.03); g.box('#3a3050', 0, 0.34, 0.165, 0.09, 0.022, 0.03); },
  ひつじ雲(g) { merge(g, sheepShape(), 0, 0.1, 0, 1); cloud(g, 0, 0.06, 0, 0.34); },
  ききゅう(g) { balloonShape(g, '#ff8f9c', '#ffe9a0', 0.9, 'くま'); g.box('#f3ead6', 0.3, 0.1, 0.25, 0.03, 0.3, 0.03, 0, 0, 0.5); g.stand('#8b95bd', 0.42, -0.02, 0.3, 0.16, 0.08, 0.16); },
  わたあめ(g) { for (const [a, b, e, s, c] of [[0, 0.4, 0, 0.78, '#ffc9de'], [-0.26, 0.3, 0.12, 0.5, '#ffb3cf'], [0.27, 0.34, 0.08, 0.5, '#ffd9e8'], [0.02, 0.66, 0, 0.46, '#ffb3cf'], [0, 0.28, 0.26, 0.5, '#ffe3ef']]) g.put('ball', c, a, b, e, s, s * 0.86, s); },
  あめ雲(g) { cloud(g, 0, 0.82, 0, 0.88, '#9fb8e6', 3); face(g, 0, 0.84, 0.6, 1.2, false); for (let i = 0; i < 9; i++) g.put('ball', '#5fb4f2', -0.72 + i * 0.18, 0.12 + (i % 3) * 0.14, 0.14 - (i % 2) * 0.3, 0.07, 0.17, 0.07); }, // 泣いている、あめ雲
  にじの門(g) { rainbow(g, 0, 0, 0, 2.95, 0.15, 30); for (const o of [-1, 1]) cloud(g, o * 2.45, 0.12, 0.05, 0.42); }, // 線路を2本ともまたぐ
  りゅう(g) { dragonHead(g, 0, 0.5, 0, 0.8); },
};
function dragonHead(g, x, y, z, s) { const skin = '#4fc3a1'; g.put('ball', skin, x, y, z, 0.95 * s, 0.85 * s, 0.8 * s).put('ball', '#8fe3c4', x, y - 0.16 * s, z + 0.3 * s, 0.7 * s, 0.42 * s, 0.5 * s).put('ball', '#fff3c9', x, y - 0.3 * s, z + 0.26 * s, 0.6 * s, 0.24 * s, 0.5 * s); for (const o of [-1, 1]) g.put('ball', '#ffffff', x + o * 0.22 * s, y + 0.16 * s, z + 0.3 * s, 0.25 * s, 0.3 * s, 0.16 * s).put('ball', '#2b2440', x + o * 0.21 * s, y + 0.16 * s, z + 0.37 * s, 0.13 * s, 0.18 * s, 0.08 * s).put('cone', LAMP, x + o * 0.24 * s, y + 0.56 * s, z, 0.16 * s, 0.46 * s, 0.16 * s, 0, 0, -o * 0.35).put('ball', '#ff9fbf', x + o * 0.5 * s, y + 0.1 * s, z - 0.06 * s, 0.3 * s, 0.42 * s, 0.14 * s, 0, 0, -o * 0.5).put('ball', '#2f7f6b', x + o * 0.09 * s, y - 0.08 * s, z + 0.54 * s, 0.05 * s, 0.05 * s, 0.04 * s).put('ball', LAMP, x + o * 0.44 * s, y - 0.18 * s, z + 0.34 * s, 0.36 * s, 0.05 * s, 0.05 * s, 0, 0, o * 0.25); }
const made = {}; export const jamShape = (kind) => { if (!made[kind]) { const g = new Geo(); JAM[kind](g); made[kind] = g.build(); } return made[kind]; };
export function dragonSign() { // 「汽笛を鳴らすと、竜が宙返りする」と伝える標識。形と信号の場所は、くじらの標識と同じ
  const g = new Geo(), Y = 1.95; for (const o of [-0.95, 0.95]) g.stand('#ffffff', o, -0.6, 0, 0.1, 2.2, 0.1); g.box('#7a6fd0', 0, Y, 0, 2.7, 1.25, 0.1).box('#ffffff', 0, Y, 0.03, 2.5, 1.06, 0.1);
  g.box('#e39a12', -1.02, Y, 0.1, 0.16, 0.2, 0.08); g.put('prism', '#e39a12', -0.78, Y, 0.1, 0.08, 0.42, 0.56, Math.PI / 2, 0, Math.PI / 2); for (const [x, h] of [[-0.44, 0.2], [-0.32, 0.36], [-0.2, 0.52]]) g.box('#e39a12', x, Y, 0.1, 0.05, h, 0.06);
  for (let i = 0; i < 15; i++) { const a = -2.3 + i * 0.34; g.put('ball', i % 2 ? '#4fc3a1' : '#8fe3c4', 0.6 + Math.cos(a) * 0.36, Y + Math.sin(a) * 0.36, 0.12, 0.15 - (14 - i) * 0.006, 0.15 - (14 - i) * 0.006, 0.08); } dragonHead(g, 0.6 + Math.cos(-2.3 + 15 * 0.34) * 0.36, Y + Math.sin(-2.3 + 15 * 0.34) * 0.36, 0.16, 0.34);
  return g.stand('#3a444b', 0, Y + 0.62, 0, 1.15, 0.56, 0.2).build();
}

/* ---------- 行き先の看板 ---------- */
const ICONS = [[(g, Y) => { rainbow(g, 0, Y + 0.14, 0, 0.66, 0.062, 16); for (const o of [-1, 1]) cloud(g, o * 0.46, Y + 0.14, 0.06, 0.2); }, (g, Y) => { cloud(g, 0, Y + 0.56, 0, 0.52, '#8d86bd', 2); face(g, 0, Y + 0.58, 0.36, 0.75, true); bolt(g, -0.16, Y + 0.12, 0.1, 0.62); bolt(g, 0.22, Y + 0.12, 0.1, 0.62); }],
  [(g, Y) => { star(g, LAMP, 0, Y + 0.5, 0, 0.52, 0.2); star(g, '#a9dcff', 0.46, Y + 0.94, 0, 0.17); star(g, '#ffc2e6', -0.46, Y + 0.9, 0, 0.15); }, (g, Y) => balloonShape(g, '#ff8f9c', '#ffe9a0', 0.36, null, 0, Y, 0)],
  [(g, Y) => P.candy(g, 0, Y, 0, 0.1), (g, Y) => dragonHead(g, 0, Y + 0.5, 0, 0.95)]];
function makeSigns(scene) {
  return ICONS.map((two, k) => two.map((draw, r) => {
    const Y = 0.78, g = new Geo(); g.stand('#ffffff', 0, -0.4, 0, 0.14, 1.1, 0.14); g.stand('#ffffff', 0, 0.68, 0, 1.3, 0.1, 0.95); cloud(g, 0, -0.2, 0, 0.6); draw(g, Y); const m = g.mesh(), x = k * LEG + (r ? 12.2 : 13.2), z = bend(x, r) + (r ? -PAIR - 2.3 : 2.4); m.position.set(x, 0, z); scene.add(m);
    const own = new Geo(); draw(own, Y); const badge = own.mesh(); badge.castShadow = badge.receiveShadow = false; badge.geometry.computeBoundingBox(); const c = badge.geometry.boundingBox.getCenter(V3()), size = badge.geometry.boundingBox.getSize(V3()); badge.geometry.translate(-c.x, -c.y, -c.z); return { m, x, z, badge, big: Math.max(size.x, size.y) };
  }));
}
/* ---------- コースの絵（選ぶ画面の札） ---------- */
export function poster() { const g = new Geo(); rainbow(g, 0, -0.5, -0.5, 2.1, 0.17, 24); cloud(g, -1.75, -0.5, 0, 0.75); cloud(g, 1.75, -0.5, 0, 0.75); cloud(g, 0, -0.85, 0.5, 1.15, '#fbf4ff', 3); P.hut(g, 0, -0.35, 0.35, 0.3); P.candy(g, -1.05, -0.5, 0.75, 0.1); balloonShape(g, '#ff8f9c', '#ffe9a0', 0.42, null, 1.25, 0.35, 0.5); star(g, LAMP, -1.15, 1.25, 0.2, 0.26); star(g, LAMP, -0.2, 2, 0, 0.17); return g.build(); }

export function createWorld(scene) {
  const chunks = [], live = [], total = SPAN / CHUNK;
  // 空: 上ほど濃い丸い天井と、星
  const dome = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { hi: { value: new THREE.Color() }, lo: { value: new THREE.Color() } }, vertexShader: 'varying float h; void main(){ h = position.y / 80.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 hi; uniform vec3 lo; varying float h; void main(){ gl_FragColor = vec4(mix(lo, hi, smoothstep(-0.03, 0.2, h)), 1.0);\n#include <colorspace_fragment>\n}' })); dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  const sp = []; for (let i = 0; i < 320; i++) { const a = rand(i, 1) * TAU, h = 0.03 + rand(i, 2) * 0.6, q = Math.sqrt(1 - h * h) * 77; sp.push(Math.cos(a) * q, h * 77, Math.sin(a) * q); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); const starMat = new THREE.PointsMaterial({ color: '#fff6d8', size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }), stars = new THREE.Points(sg, starMat); stars.renderOrder = -9; stars.frustumCulled = false; scene.add(stars);
  // 雲の海。同じ形の区画を、横に並べてくり返す
  const T = 42, sea = new Geo(), H = (x, z) => { const a = Math.abs(Math.sin((x / T) * TAU * 2 + z * 0.16)), b = Math.abs(Math.sin((x / T) * TAU * 3 - z * 0.23 + 1)), c = Math.abs(Math.sin((x / T) * TAU * 5 + z * 0.41 + 2)); return -6.4 + 1.5 * Math.sqrt(a) + 1.1 * Math.sqrt(b) + 0.5 * c - Math.max(0, -z - 30) * -0.03; }, sx = 1.4, sz = 1.7, c0 = new THREE.Color('#9d9be6'), c1 = new THREE.Color('#ffffff'), cc = new THREE.Color(), E = 0.3;
  const vert = (x, z) => { const y = H(x, z), a = H(x + E, z) - H(x - E, z), b = H(x, z + E) - H(x, z - E), l = Math.hypot(a, 2 * E, b); cc.copy(c0).lerp(c1, smooth(-5.9, -3.9, y)); sea.p.push(x, y, z); sea.n.push(-a / l, (2 * E) / l, -b / l); sea.c.push(cc.r, cc.g, cc.b); };
  for (let i = 0; i < T / sx; i++) for (let z = 20; z > -68; z -= sz) { const x = i * sx, X = x + sx, Z = z - sz; vert(x, z); vert(X, z); vert(x, Z); vert(x, Z); vert(X, z); vert(X, Z); }
  const waves = new THREE.InstancedMesh(sea.build(), material, 5); waves.frustumCulled = false; scene.add(waves); const M4 = new THREE.Matrix4();
  for (let s = 0; s < 3; s++) for (let i = 0; i < 9; i++) { const r = rand(i, s, 7), m = i % 3 ? wings(person(r)) : new THREE.Mesh(rider(['うさぎ', 'くま', 'ねこ', 'ペンギン'][(i + s) % 4]).stand, material); live.push({ m, x: s * LEG - 9.2 + i * 1.35 + rand(i, s) * 0.5, y: 0.27, z: -1.0 - rand(i, s, 1) * 0.35, r }); }
  live.forEach((o) => scene.add(o.m));
  // 気球の国と、ところどころの気球
  const pal = [['#ff8f9c', '#ffe9a0'], ['#7dcdfb', '#ffffff'], ['#a890ee', '#ffd0e4'], ['#6fcfae', '#fff3c9'], ['#ffb066', '#ffffff'], ['#f58fb0', '#bfe8ff']], who = ['くま', 'うさぎ', 'ねこ', 'ペンギン', null, '帽子の子'], floats = [];
  [[19, -15.5, 2.5, 1.3], [26, -5.2, 1.6, 0.9], [29, -17.5, 5.4, 1.6], [33, -14.6, 3.2, 1.2], [37.5, -18.5, 6.4, 1.5], [39, -5, 1.2, 0.95], [43, -15.2, 3.4, 1.3], [48.5, -17, 2, 1.4], [32.5, -25, 6, 1.8], [22, -25, 4.5, 1.7], [45, -26, 5, 1.8]].forEach(([x, z, y, s], i) => floats.push({ x: LEG + x, z, y, s, i })); [[27, -24, 4.2, 1.5], [57, -12, 1.2, 1.1], [LEG * 2 + 20, -24, 4, 1.5], [LEG * 2 + 57, -13, 1.5, 1.1], [LEG * 2 - 8, -13, 1.8, 1.1]].forEach(([x, z, y, s], i) => floats.push({ x, z, y, s, i: i + 11 }));
  for (const f of floats) { const g = new Geo(), [a, b] = pal[f.i % 6]; balloonShape(g, a, b, f.s, who[f.i % 6]); f.m = g.mesh(); scene.add(f.m); }
  // 空をただよう小さな雲
  const drift = new THREE.InstancedMesh((() => { const g = new Geo(); cloud(g, 0, 0, 0, 1); return g.build(); })(), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), 16); drift.frustumCulled = false; scene.add(drift);
  // きらきら。竜が宙返りすると、散る
  const glit = new THREE.InstancedMesh((() => { const g = new Geo(); star(g, LAMP, 0, 0, 0, 0.24); return g.build(); })(), new THREE.MeshBasicMaterial({ vertexColors: true }), 24); glit.frustumCulled = false; glit.visible = false; scene.add(glit); const O = new THREE.Object3D();
  const dragon = makeDragon(scene), signs = makeSigns(scene), shoots = Array.from({ length: 3 }, (_, i) => { const g = new Geo(); star(g, LAMP, 0, 0, 0, 0.5); for (let k = 0; k < 6; k++) g.box('#fff6d8', -0.5 - k * 0.42, 0, 0, 0.44, 0.2 - k * 0.03, 0.06); const m = new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true })); m.visible = false; scene.add(m); return { m, t: -3 - i * 3.1, i, n: 0 }; }); let leap = 9, night = 0;
  function chunk(i) { if (!chunks[i]) { chunks[i] = buildChunk(i); scene.add(chunks[i]); } return chunks[i]; }
  return {
    gates: [], signs, clouds: drift, callWhale() { if (leap < 3) return false; leap = 0; return true; },
    paint(c, n) { night = n; dome.material.uniforms.hi.value.set(c[0]); dome.material.uniforms.lo.value.set(c[1]); starMat.opacity = Math.max(0, n * 1.3 - 0.3); },
    update(x, dt, clock, tooted, first) {
      let n2 = 0; const order = [0, 1, -1, 2, 3, -2, 4]; for (let n = 5; n < total - 2 && !first; n++) order.push(n); for (const n of order) { const i = mod(Math.floor(x / CHUNK) + n, total); if (!chunks[i] && (n2 === 0 || first)) { chunk(i); n2++; } } chunks.forEach((c) => { c.position.x = near(c.userData.x, x) - c.userData.x; c.visible = Math.abs(c.position.x + c.userData.x - x) < 62; });
      dome.position.set(x, 0, 0); stars.position.set(x, 0, 0); const t0 = Math.floor(x / T); for (let i = 0; i < 5; i++) { M4.makeTranslation((t0 + i - 2) * T, 0, 0); waves.setMatrixAt(i, M4); } waves.instanceMatrix.needsUpdate = true;
      for (const o of live) { const X = near(o.x, x); o.m.visible = Math.abs(X - x) < 26; if (o.m.visible) o.m.position.set(X, o.y + (tooted < 0.9 ? Math.abs(Math.sin((tooted / 0.9) * TAU + o.r)) * 0.28 : 0), o.z); }
      for (const f of floats) { const X = near(f.x, x); f.m.visible = Math.abs(X - x) < 40; f.m.position.set(X + Math.sin(clock * 0.3 + f.i) * 0.4, f.y + Math.sin(clock * 0.7 + f.i * 1.3) * 0.28 + (tooted < 0.9 ? Math.sin((tooted / 0.9) * Math.PI) * 0.25 : 0), f.z); f.m.rotation.set(0, f.i + Math.sin(clock * 0.2 + f.i) * 0.4, Math.sin(clock * 0.8 + f.i) * 0.04); }
      for (let i = 0; i < 16; i++) { const w = 130, px = x - w / 2 + mod(i * 8.3 + clock * (0.25 + (i % 3) * 0.1) - x * 0.35, w), s = 1.5 + rand(i, 3) * 2.2; O.position.set(px, 3.5 + rand(i, 4) * 15, -48 - rand(i, 5) * 14); O.rotation.set(0, 0, 0); O.scale.set(s * 1.5, s * 0.8, s); O.updateMatrix(); drift.setMatrixAt(i, O.matrix); } drift.instanceMatrix.needsUpdate = true;
      leap += dt; const X = near(DRAGON.x, x); dragon.cam = x; dragon.update(X, dt, leap / 3); glit.visible = leap < 3.4 && Math.abs(X - x) < 40; if (glit.visible) { for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU * 2, u = Math.max(0, Math.min(1, (leap - 0.3 - i * 0.07) / 1.3)); O.position.set(X + Math.cos(a) * (3.1 + u), 3.3 + Math.sin(a) * (2.7 + u) - u * u * 1.5, DRAGON.z + 2.2); O.rotation.set(0, 0, clock * 2 + i); O.scale.setScalar(u > 0 && u < 1 ? Math.sin(u * Math.PI) * 1.2 : 0.0001); O.updateMatrix(); glit.setMatrixAt(i, O.matrix); } glit.instanceMatrix.needsUpdate = true; }
      for (const s of shoots) { s.t += dt; if (s.t > 1.7) { s.t = -4 - rand(s.n++, s.i) * 7; s.m.visible = false; } if (s.t < 0 || night < 0.25) { s.m.visible = false; continue; } const u = s.t / 1.7, a = -0.38; s.m.visible = true; s.m.position.set(x - 22 + rand(s.n, s.i, 2) * 30 + u * 20, 15 - rand(s.n, s.i, 3) * 4 + Math.tan(a) * u * 20, -42); s.m.rotation.z = a; s.m.material.opacity = Math.sin(u * Math.PI); } // 流れ星（夕方から夜）
    },
  };
}

/* ---------- 空の暮らし: 対向列車と、鳥 ---------- */
export function createLife(scene) {
  const SETS = [() => [-1, 0, 0, 0, 1].map((e) => coach('#fff4fb', '#f58fb0', e)), () => [-1, 0, 0, 1].map((e) => coach('#eef4ff', '#7db8f0', e)), () => [-1, 0, 0, 0, 1].map((e) => swift('#ffffff', '#a890ee', e))];
  const side = (x, r) => V3(x, rise(x, r), bend(x, r) - PAIR), X = V3(), Y = V3(), Z = V3(), M = new THREE.Matrix4(), sets = []; let on = null, wait = 4, next = 0; const routeOf = (x) => on.ways[Math.floor(x / LEG)] ?? 1, ride = (x) => side(x, routeOf(x)), pace = (x) => ride(x - 0.1).distanceTo(ride(x + 0.1)) / 0.2;
  const seat = (o, x) => { const a = ride(x + 0.24), b = ride(x - 0.24); X.subVectors(a, b).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); o.position.addVectors(a, b).multiplyScalar(0.5); }, gone = () => { on?.cars.forEach((m) => { m.visible = false; }); on = null; };
  function rails(dt, p) {
    if (!on) { if (p.hold) return; wait -= dt; if (wait > 0) return; const i = next++ % SETS.length; sets[i] ??= SETS[i]().map((m) => { scene.add(m); return m; }); sets[i].forEach((m) => { m.visible = true; }); on = { cars: sets[i], x: p.x + 40, v: 5.4, ways: { ...p.ways }, horn: false, met: false }; return; }
    on.x -= (on.v * dt) / pace(on.x); let x = on.x; for (const m of on.cars) { seat(m, x + 0.5); x += 1.04 / pace(x + 0.5); } if (!on.horn && on.x - p.x < 15) { on.horn = true; p.say('horn'); } if (!on.met && on.x < p.x + 1) { on.met = true; p.say('pass'); } if (x < p.x - 34 || on.x < p.x - 75) { gone(); wait = p.riding ? 5 + Math.random() * 5 : 14 + Math.random() * 10; }
  }
  const ray = V3(), flock = Array.from({ length: 5 }, (_, i) => { const o = birdShape(i % 2 ? '#ffffff' : '#ffe3ee'); o.visible = false; scene.add(o); return o; }); let fly = null, flyIn = 3;
  function air(dt, clock, p, camera) {
    if (!fly) { flyIn -= dt; if (flyIn > 0 || p.still) return; const e = Math.random() < 0.5 ? -1 : 1; fly = { e, x: p.x - e * 24, v: 3 * e + (p.v ?? 0), t: 0 }; } fly.t += dt; fly.x += fly.v * dt; const z = bend(fly.x, p.way) - 5; ray.set(0, 0.62, 0.5).unproject(camera).sub(camera.position); const k = (z - camera.position.z) / ray.z, y = Math.max(rise(fly.x, p.way) + 2.6, k > 0 ? Math.min(11, camera.position.y + ray.y * k) : 4); fly.y = fly.y === undefined ? y : fly.y + (y - fly.y) * Math.min(1, dt * 1.3);
    flock.forEach((o, i) => { const row = Math.ceil(i / 2), q = i % 2 ? 1 : -1; o.visible = true; o.position.set(fly.x - fly.e * row * 0.75, fly.y + Math.sin(clock * 2 + i) * 0.08, z + q * row * 0.55); o.rotation.y = fly.e > 0 ? 0 : Math.PI; o.scale.setScalar(1.35); o.wing.scale.y = Math.sin(clock * 9 + i * 0.8) * 1.3 + 0.2; }); if ((Math.abs(fly.x - p.x) > 30 && fly.t > 2) || fly.t > 30) { flock.forEach((o) => { o.visible = false; }); fly = null; flyIn = 3 + Math.random() * 4; }
  }
  return { soon(s) { wait = Math.min(wait, s); }, clear: () => { gone(); wait = 6; }, get train() { return on; }, trainNear: () => false, update(dt, clock, camX, p, camera) { rails(dt, p); air(dt, clock, p, camera); } };
}
