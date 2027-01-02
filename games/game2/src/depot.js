// 一日の終わりに帰る車庫（完成版）。手前が大きく開いた、れんがの車庫。窓は本当に穴が開いていて、外の丘・町・海・月が、そのまま見える
// 線路はx、止まった機関車の中心がx=0。丘の上に建ち、奥は町へ下っていく
import * as THREE from 'three';
import { Geo } from './geo.js';

const L = -15.4, R = 3.3, B = -2.5, F = 2.1, T = 0.3, BAY = 2.67, HB = 3.25, HF = 4.35; // 左右の壁、奥の壁、手前の軒、壁の厚み、柱の間、奥と手前の高さ
const TAU = Math.PI * 2, mess = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, lerp = (a, b, u) => a + (b - a) * u, smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const C = new THREE.Color(), BRICK = ['#a9553f', '#c0694f', '#b25b44', '#c97a5d', '#9c4c39'];

// ほかの形（穴の開いた壁など）を、色をつけてまとめる。at=位置、ry=向き
function add(g, geo, color, at = [0, 0, 0], ry = 0) {
  const q = geo.index ? geo.toNonIndexed() : geo, m = new THREE.Matrix4().makeRotationY(ry).setPosition(...at); q.applyMatrix4(m); const p = q.attributes.position, n = q.attributes.normal; C.set(color);
  for (let i = 0; i < p.count; i++) { g.p.push(p.getX(i), p.getY(i), p.getZ(i)); g.n.push(n.getX(i), n.getY(i), n.getZ(i)); g.c.push(C.r, C.g, C.b); }
}
const arch = (path, x, y0, w, y1) => { path.moveTo(x - w / 2, y0); path.lineTo(x + w / 2, y0); path.lineTo(x + w / 2, y1); path.absarc(x, y1, w / 2, 0, Math.PI, false); path.lineTo(x - w / 2, y0); return path; }; // 上が丸い窓や入口
const ring = (g, x, y, z, r, color, size, n = 9, ry = 0) => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI, c = Math.cos(a) * r, h = Math.sin(a) * r; g.box(typeof color === 'string' ? color : color[i % color.length], x + c * Math.cos(ry), y + h, z - c * Math.sin(ry), (r * Math.PI) / n * 0.94, size, size, ry, 0, a - Math.PI / 2); } }; // 丸い上ぶちのれんが

/* ---------- 外の夜。月明かりの色を先に塗っておくので、車庫の明かりを消しても変わらない ---------- */
const HAZE = new THREE.Color('#33468a'), MOON = new THREE.Vector3(0.35, 0.75, 0.55).normalize();
function moonlit(g, near = 14, far = 70) {
  for (let i = 0; i < g.p.length; i += 3) {
    if (g.c[i] > 0.9 && g.c[i + 2] < 0.45) continue; // 明かりのついた窓や街灯は、そのまま
    const l = 0.2 + 0.42 * Math.max(0, g.n[i] * MOON.x + g.n[i + 1] * MOON.y + g.n[i + 2] * MOON.z), h = 0.62 * smooth(near, far, -g.p[i + 2]);
    g.c[i] = lerp(g.c[i] * l * 0.72, HAZE.r, h); g.c[i + 1] = lerp(g.c[i + 1] * l * 0.88, HAZE.g, h); g.c[i + 2] = lerp(g.c[i + 2] * l * 1.35 + 0.012, HAZE.b, h);
  }
  return new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
}
function sunlit(g) { // 朝の光。遠いほど、空の色にかすむ
  const sun = new THREE.Vector3(0.45, 0.8, 0.5).normalize(), haze = new THREE.Color('#cfeaf8'); for (let i = 0; i < g.p.length; i += 3) { const l = 0.62 + 0.52 * Math.max(0, g.n[i] * sun.x + g.n[i + 1] * sun.y + g.n[i + 2] * sun.z), h = 0.6 * smooth(20, 74, -g.p[i + 2]); g.c[i] = lerp(g.c[i] * l, haze.r, h); g.c[i + 1] = lerp(g.c[i + 1] * l, haze.g, h); g.c[i + 2] = lerp(g.c[i + 2] * l, haze.b, h); }
  return new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
}
const river = (x) => -25 + Math.sin(x * 0.09) * 3; // 町の手前を流れる川
function land(x, z) { // 丘の上（車庫）→ 奥へ下る → 川 → 町 → 遠くの山
  const top = -0.12, down = smooth(-5.5, -19, z), up = smooth(-27, -46, z), hill = smooth(-48, -62, z); let y = lerp(top, -4.1, down) + up * 1.5 + hill * (2.2 + Math.sin(x * 0.16) * 1.2 + Math.sin(x * 0.37 + 2) * 0.6);
  y += (Math.sin(x * 0.6 + z * 0.3) + Math.sin(z * 0.7 - x * 0.2)) * 0.1 * down * (1 - up * 0.6); y -= 0.45 * Math.max(0, 1 - Math.abs(z - river(x)) / 2.4); return y - smooth(20, 46, x) * up * 1.2;
}
const pine = (g, x, z, s, y = land(x, z)) => { g.stand('#7a5238', x, y - 0.1, z, 0.17 * s, 0.6 * s, 0.17 * s); for (const [h, w, t] of [[0.68, 1.15, 0.86], [1.1, 0.9, 0.78], [1.52, 0.62, 0.7]]) g.put('cone', h > 1.2 ? '#4f9c68' : '#3f8a5a', x, y + h * s, z, w * s, t * s, w * s, mess(x, h) * 3); };
const bushy = (g, x, z, s, y = land(x, z)) => { g.stand('#7a5238', x, y - 0.1, z, 0.16 * s, 0.7 * s, 0.16 * s); g.put('rock', '#5aa35c', x, y + 1.05 * s, z, 1.1 * s, 1 * s, 1.05 * s).put('rock', '#6cb468', x + 0.3 * s, y + 1.35 * s, z + 0.12 * s, 0.75 * s, 0.7 * s, 0.75 * s); };
function house(g, x, z, k, day) { // 明かりのついた家。高さや色は、少しずつ違う
  const y = land(x, z), w = 1.5 + mess(k, 1) * 0.8, h = 1 + Math.floor(mess(k, 2) * 2.4) * 0.72, d = 1.5, lit = day ? '#9ccfe8' : '#ffd56a', wall = ['#e9d9bd', '#d9a58c', '#b9c9d6', '#e6c58a', '#cfd6b6'][k % 5], roof = ['#c2563f', '#4f7ca8', '#7a5a8c', '#4c8c70'][k % 4]; g.stand(wall, x, y - 0.4, z, w, h + 0.4, d); g.put('prism', roof, x, y + h + 0.36, z, w + 0.34, 0.74, d + 0.36); if (k % 3 === 0) g.stand('#a8604c', x + w * 0.28, y + h + 0.3, z - 0.1, 0.22, 0.6, 0.22);
  for (let f = 0; f * 0.72 + 0.7 < h + 0.1; f++) for (const o of [-0.27, 0.27]) if (mess(k * 7 + f, o) > 0.22) g.box(lit, x + o * w, y + 0.52 + f * 0.72, z + d / 2 + 0.01, 0.34, 0.36, 0.04); else g.box(day ? '#f7f3e4' : '#3a4a6e', x + o * w, y + 0.52 + f * 0.72, z + d / 2 + 0.01, 0.34, 0.36, 0.04);
}
function outside(day) { // day=朝の景色。町も丘も、夜と同じ物
  const o = new THREE.Group(), g = new Geo(); g.fine = 0.7;
  // 地面
  const at = (x, z) => [x, land(x, z), z], tint = (x, z) => (Math.abs(z - river(x)) < 1.5 ? '#8fb6e8' : Math.abs(z + 33 + Math.sin(x * 0.1) * 2) < 0.9 ? '#b9ad97' : z < -48 ? '#5c8f78' : ['#6fae62', '#68a65e', '#76b467'][Math.floor(mess(Math.round(x), Math.round(z)) * 3)]), xs = [], zs = []; for (let x = -74; x <= 74; x += 3) xs.push(x); for (let z = 12; z > -66; z -= z > -6 ? 6 : 1.9) zs.push(z);
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) { const a = xs[i - 1], b = xs[i], n = zs[j - 1], f = zs[j]; g.quad(tint((a + b) / 2, (n + f) / 2), at(a, n), at(b, n), at(b, f), at(a, f)); }
  // 町。川の向こうに、家が並ぶ
  let k = 0; for (let row = 0; row < 5; row++) for (let x = -44; x < 46; x += 3.1) { k++; const z = -29.5 - row * 3.9 - mess(k) * 1.1; if (mess(k, 5) < 0.2 || Math.abs(z + 33 + Math.sin(x * 0.1) * 2) < 1.4) continue; house(g, x + mess(k, 3) * 1.2 + (row % 2) * 1.5, z, k, day); }
  for (let x = -45; x < 46; x += 4.5) { const z = -31.7 + Math.sin(x * 0.1) * -2, y = land(x, z); g.stand('#4b5a63', x, y, z, 0.09, 1.3, 0.09); g.put('ball', '#ffe08a', x, y + 1.4, z, 0.3, 0.3, 0.3); } // 街灯
  // 時計台と、観覧車（昼に見た遊園地）
  { const x = -11, z = -40, y = land(x, z); g.stand('#d9c3a0', x, y, z, 1.7, 5.2, 1.7); g.box('#a8604c', x, y + 5.25, z, 2, 0.2, 2); g.put('cone', '#4c7d9c', x, y + 6.3, z, 2.3, 2, 2.3, 0.39); g.put('tube', '#ffe9a0', x, y + 4.3, z + 0.87, 1.15, 0.06, 1.15, 0, Math.PI / 2); g.box('#4a3413', x, y + 4.45, z + 0.93, 0.08, 0.36, 0.04).box('#4a3413', x + 0.13, y + 4.3, z + 0.93, 0.28, 0.08, 0.04); }
  { const x = 15, z = -39, y = land(x, z) + 4, r = 3.3; for (const q of [-1, 1]) g.box('#dfe6ee', x + q * 1, y - 2, z, 0.18, 4.5, 0.18, 0, 0, q * 0.45); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; g.box('#dfe6ee', x + Math.cos(a) * r, y + Math.sin(a) * r, z, 0.92, 0.12, 0.2, 0, 0, a + Math.PI / 2); g.put('ball', i % 2 ? '#ffe08a' : '#ffcf4a', x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.2, 0.26, 0.26, 0.26); } for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.box('#b9c6d8', x + Math.cos(a) * r / 2, y + Math.sin(a) * r / 2, z, r, 0.06, 0.06, 0, 0, a); g.put('ball', ['#ff7b7b', '#7fc8ff', '#8fe0a8', '#ffb36b'][i % 4], x + Math.cos(a) * (r + 0.1), y + Math.sin(a) * (r + 0.1) - 0.45, z + 0.1, 0.72, 0.72, 0.6); } }
  // 木。窓のすぐ外は低く、まわりは高く
  for (let i = 0; i < 46; i++) { const x = -40 + mess(i, 11) * 78, z = -9 - mess(i, 12) * 14; (i % 3 ? pine : bushy)(g, x, z, 0.75 + mess(i, 13) * 0.6); }
  for (let i = 0; i < 40; i++) { const x = -50 + i * 2.6 + mess(i, 21), z = -50 - mess(i, 22) * 8; pine(g, x, z, 1.1 + mess(i, 23) * 0.5); }
  for (const [x, z, s] of [[-18.3, -4.4, 1.5], [-20.6, -3.2, 1.2], [-22.4, -5.2, 1.8], [-25.2, -3.4, 1.4], [-28.4, -4.6, 1.9], [-32, -3.3, 1.5], [-36, -5, 1.9], [5.6, -3.4, 1.7], [7.8, -1.6, 1.35], [9.6, -4.2, 1.9], [12.6, -2, 1.5], [6.3, -6, 1.5], [16, -4, 1.8]]) pine(g, x, z, s);
  if (day) { // 朝の空と、日ざし、白い雲
    o.add(sunlit(g)); const sky = new THREE.PlaneGeometry(330, 74, 1, 10).translate(0, 28, -72), sc = [], lo = new THREE.Color('#e2f4fc'), hi = new THREE.Color('#5fb2ee'), p = sky.attributes.position; for (let i = 0; i < p.count; i++) { C.copy(lo).lerp(hi, smooth(-3, 26, p.getY(i)) ** 0.7); sc.push(C.r, C.g, C.b); } sky.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); const q = new Geo(); q.put('ball', '#fff3b8', 6, 7, -71, 4.6, 4.6, 0.2);
    for (let i = 0; i < 9; i++) { const x = -52 + i * 13 + mess(i, 71) * 6, y = 4.5 + mess(i, 72) * 11, s = 1.6 + mess(i, 73) * 1.8; for (const [a, b, r] of [[0, 0.2, 1], [-0.9, -0.05, 0.72], [0.9, 0, 0.78], [1.6, -0.2, 0.45], [-1.55, -0.2, 0.42]]) q.put('ball', '#ffffff', x + a * s, y + b * s, -70, r * s * 1.5, r * s, 0.5); }
    o.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })), new THREE.Mesh(q.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }))); return o;
  }
  o.add(moonlit(g));
  // 空。地平線の近くほど明るい。星と、三日月
  const sky = new THREE.PlaneGeometry(330, 74, 1, 10).translate(0, 28, -72), sc = [], lo = new THREE.Color('#4a5ea6'), hi = new THREE.Color('#0e1738'), p = sky.attributes.position; for (let i = 0; i < p.count; i++) { C.copy(lo).lerp(hi, smooth(-3, 24, p.getY(i)) ** 0.6); sc.push(C.r, C.g, C.b); } sky.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); o.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
  const sp = [], sq = new Geo(); for (let i = 0; i < 260; i++) { const x = -90 + mess(i, 31) * 180, y = 2.5 + mess(i, 32) ** 1.3 * 40, r = 0.1 + mess(i, 33) ** 3 * 0.16; sp.push(x); sq.box(i % 5 ? '#ffffff' : '#ffe9a8', x, y, -71, r * 1.5, r * 1.5, 0.02, 0, 0, 0.785); }
  const m = new THREE.Shape(); m.absarc(0, 0, 2.4, 0.75, TAU - 1.05, false); m.absarc(1.1, 0.35, 2, TAU - 1.3, 1.12, true); add(sq, new THREE.ShapeGeometry(m, 30), '#ffe9a0', [5.5, 5.2, -70]); o.add(new THREE.Mesh(sq.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }))); o.userData.moon = o.children[o.children.length - 1];
  const halo = new THREE.CircleGeometry(6.5, 32).translate(5.5, 5.2, -70.5), hc = []; for (let i = 0; i < halo.attributes.position.count; i++) hc.push(...(i ? [0, 0, 0] : [0.2, 0.2, 0.17])); halo.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); o.add(new THREE.Mesh(halo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))); return o;
}

/* ---------- 車庫の前と、線路 ---------- */
function yard(g) {
  g.stand('#4f8a55', -8, -0.2, 6.5, 100, 0.1, 9.5); g.stand('#4f8a55', -32.5, -0.2, -0.6, 34, 0.1, 5); g.stand('#4f8a55', 21, -0.2, -0.6, 35.2, 0.1, 5); // 芝生
  g.stand('#a79f92', (L + R) / 2, -0.12, F + 0.75, R - L + 1.4, 0.08, 1.9); for (let x = L - 0.3, i = 0; x < R + 0.6; x += 0.46, i++) for (let j = 0; j < 4; j++) g.box(['#b8b0a2', '#aca496', '#c2baab', '#a39a8b'][Math.floor(mess(i, j) * 4)], x + (j % 2) * 0.23, -0.03, F + 0.12 + j * 0.44, 0.42, 0.05, 0.4); // 石だたみ
  for (let i = 0; i < 90; i++) { const x = -34 + mess(i, 41) * 50, z = F + 1.95 + mess(i, 42) * 3; g.put('cone', i % 2 ? '#69a85f' : '#5c9a58', x, 0.0, z, 0.24, 0.26, 0.24, i); if (i % 3 === 0) g.put('ball', ['#ffffff', '#f6c453', '#f19cbb'][i % 9 / 3], x + 0.2, 0.02, z + 0.1, 0.12, 0.12, 0.12); } // 草と花
  g.stand('#8f8474', -27, -0.11, 0, 23.6, 0.12, 1.35); for (let i = 0; i < 90; i++) g.put('rock', ['#a59a89', '#7d7365', '#b5aa98'][i % 3], -38 + mess(i, 51) * 22.6, 0, (mess(i, 52) - 0.5) * 1.5, 0.16, 0.1, 0.16, i);
  for (let x = -39; x < 1.55; x += 0.35) g.box('#8d6239', x, 0.065, 0, 0.13, 0.06, 0.6); for (const z of [-0.17, 0.17]) g.box('#c3ccd3', -18.7, 0.095, z, 40.8, 0.07, 0.045);
  // 石だたみの上。低い物だけを置き、列車を隠さない
  for (const [x, k] of [[1.9, 0], [-6.4, 1], [-12.6, 2]]) { const z = F + 1.25; g.stand('#8a5f3a', x, -0.02, z, 1.1, 0.26, 0.36); for (const o of [-0.5, 0, 0.5]) g.box('#a8774a', x + o, 0.12, z + 0.185, 0.07, 0.28, 0.03); g.box('#5a4230', x, 0.24, z, 1, 0.03, 0.28); for (let i = 0; i < 8; i++) { const a = x - 0.42 + i * 0.12, b = z + (i % 2 ? 0.06 : -0.06); g.put('ball', '#4f9a58', a, 0.3, b, 0.17, 0.16, 0.17); g.put('ball', ['#f19cbb', '#f6c453', '#ffffff', '#e4572e'][(i + k) % 4], a, 0.4, b, 0.12, 0.11, 0.12); } } // 花の鉢
  { const x = -2.6, z = F + 1.3; g.box('#c9955a', x, 0.24, z, 1.05, 0.06, 0.5); for (const a of [-0.36, 0.36]) for (const b of [-0.24, 0.24]) g.tubeZ('#39424a', x + a, 0.11, z + b, 0.06, 0.22); for (const b of [-0.18, 0.18]) g.box('#5f7886', x - 0.6, 0.42, z + b, 0.04, 0.44, 0.04, 0, 0, 0.3); g.box('#5f7886', x - 0.665, 0.62, z, 0.05, 0.05, 0.42); g.stand('#b5523d', x + 0.2, 0.27, z, 0.42, 0.26, 0.34); g.box('#f3ead6', x + 0.2, 0.4, z + 0.175, 0.44, 0.05, 0.01).box('#4b5a63', x + 0.2, 0.55, z, 0.14, 0.03, 0.04); g.stand('#3f7fb5', x - 0.2, 0.27, z + 0.04, 0.3, 0.18, 0.28); } // 台車とかばん
  { const x = -9.6, z = F + 1.2; for (const o of [-0.5, 0.5]) { g.stand('#39424a', x + o, -0.02, z, 0.06, 0.26, 0.34); } for (const o of [-0.12, 0.02, 0.16]) g.box('#c08a50', x, 0.27, z + o, 1.25, 0.04, 0.12); g.put('tube', '#c3ccd3', x + 0.36, 0.38, z, 0.14, 0.18, 0.14); g.put('tube', '#f1d9a8', x - 0.1, 0.3, z, 0.34, 0.03, 0.26); } // 長いすと、お茶
  // 外の道具: 給水塔、信号、さく、積んだ石炭
  { const x = -19.6, z = -2.5; for (const a of [-1, 1]) for (const b of [-1, 1]) g.box('#6b4a34', x + a * 0.5, 0.95, z + b * 0.5, 0.11, 2.1, 0.11, 0, b * -0.05, a * 0.05); for (const y of [0.6, 1.4]) { g.box('#7d583e', x, y, z + 0.5, 1.1, 0.07, 0.06).box('#7d583e', x, y, z - 0.5, 1.1, 0.07, 0.06); } g.put('tube', '#8a5f42', x, 2.05, z, 1.6, 0.1, 1.6).put('tube', '#b07a50', x, 2.65, z, 1.4, 1.15, 1.4); for (const y of [2.3, 2.68, 3.05]) g.put('tube', '#4b5a63', x, y, z, 1.45, 0.06, 1.45); g.put('cone', '#3c7355', x, 3.5, z, 1.85, 0.62, 1.85); g.tubeZ('#4b5a63', x + 0.1, 2.15, z + 1.1, 1.3, 0.13); g.put('tube', '#4b5a63', x + 0.1, 1.9, z + 1.7, 0.15, 0.5, 0.15); }
  { const x = -16.6, z = -1.15; g.stand('#eef1f3', x, 0, z, 0.1, 2.2, 0.1); g.box('#2f3a42', x, 2.15, z + 0.02, 0.3, 0.62, 0.16); g.put('ball', '#3f4a52', x, 2.3, z + 0.11, 0.19, 0.19, 0.1); g.put('ball', '#57e389', x, 2.0, z + 0.11, 0.19, 0.19, 0.1); g.stand('#8d99a1', x, 0, z, 0.34, 0.1, 0.34); }
  for (let x = 4.4; x < 15; x += 1.1) { g.stand('#e9dfc9', x, -0.1, 2.3, 0.1, 0.72, 0.08); g.put('cone', '#e9dfc9', x, 0.66, 2.3, 0.13, 0.12, 0.1); } for (const y of [0.2, 0.44]) g.box('#e9dfc9', 9.4, y, 2.3, 11, 0.07, 0.05);
  for (const [x, z] of [[-17.7, 2.5], [4.2, 1.5]]) { g.stand('#3f4a52', x, -0.1, z - 4 * (x < 0 ? 1 : 0), 0.1, 2.3, 0.1); g.box('#3f4a52', x, 2.2, z - 4 * (x < 0 ? 1 : 0), 0.3, 0.05, 0.3); g.put('ball', '#ffe79a', x, 2.38, z - 4 * (x < 0 ? 1 : 0), 0.3, 0.34, 0.3); g.put('cone', '#2f5d4a', x, 2.62, z - 4 * (x < 0 ? 1 : 0), 0.42, 0.18, 0.42); } // 外灯
}

/* ---------- 建物 ---------- */
const bays = []; for (let x = R - T / 2 - BAY / 2 - 0.05; x > L + BAY * 0.4; x -= BAY) bays.push(x);
const WIN = { w: 1.5, y0: 0.95, y1: 2.05 }; // 窓: 幅、下、丸くなり始める高さ
function walls(g) {
  const W = R - L, M = (L + R) / 2, s = new THREE.Shape([[L, 0], [R, 0], [R, HB], [L, HB]].map(([x, y]) => new THREE.Vector2(x, y))); for (const x of bays) s.holes.push(arch(new THREE.Path(), x, WIN.y0, WIN.w, WIN.y1));
  add(g, new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 10 }), '#b6604a', [0, 0, B - T]);
  const clear = (x, y, m = 0) => bays.every((b) => Math.abs(x - b) > WIN.w / 2 + m || y < WIN.y0 - 0.12 || y > WIN.y1 + 0.95); // 窓をよける
  for (let j = 0, y = 0.48; y < HB - 0.06; y += 0.17, j++) for (let x = L + 0.2 + (j % 2) * 0.2; x < R - 0.3; x += 0.4) if (clear(x, y, 0.27) && mess(j, Math.round(x * 10)) > 0.5) g.box(BRICK[Math.floor(mess(x, j) * 5)], x, y, B + 0.008, 0.36, 0.135, 0.028); // れんがを1つずつ
  g.stand('#8d8377', M, 0, B + 0.05, W - 0.1, 0.36, 0.12); g.box('#a89d8e', M, 0.38, B + 0.06, W - 0.1, 0.05, 0.16); // 石の腰壁
  for (const x of bays) { // 窓わく。桟と、厚い窓台
    const z = B - T * 0.55, c = '#f5ecd8', top = WIN.y1 + WIN.w / 2; ring(g, x, WIN.y1, B + 0.02, WIN.w / 2 + 0.1, ['#d98f6e', '#cf8262'], 0.2, 11); g.box('#d8cdb8', x, WIN.y0 - 0.06, B + 0.05, WIN.w + 0.34, 0.12, 0.34); ring(g, x, WIN.y1, z, WIN.w / 2 - 0.045, c, 0.1, 14);
    for (const o of [-1, 1]) g.box(c, x + o * (WIN.w / 2 - 0.045), (WIN.y0 + WIN.y1) / 2, z, 0.1, WIN.y1 - WIN.y0, 0.1); g.box(c, x, WIN.y0 + 0.05, z, WIN.w, 0.1, 0.1); g.box(c, x, (WIN.y0 + top) / 2, z, 0.06, top - WIN.y0, 0.07); for (const y of [1.5, WIN.y1]) g.box(c, x, y, z, WIN.w, 0.06, 0.07);
  }
  // 左は列車の入口、右は丸窓のある壁。手前へ行くほど高い
  const side = (hole) => { const q = new THREE.Shape([[-F, 0], [-B, 0], [-B, HB], [-F, HF]].map(([x, y]) => new THREE.Vector2(x, y))); q.holes.push(hole); return new THREE.ExtrudeGeometry(q, { depth: T, bevelEnabled: false, curveSegments: 14 }); }, GATE = { w: 2.1, y: 1.55 }; // 形の横軸は -z
  { const q = new THREE.Shape([[-F, 0], [-GATE.w / 2, 0], [-GATE.w / 2, GATE.y]].map(([x, y]) => new THREE.Vector2(x, y))); q.absarc(0, GATE.y, GATE.w / 2, Math.PI, 0, true); q.lineTo(GATE.w / 2, 0); q.lineTo(-B, 0); q.lineTo(-B, HB); q.lineTo(-F, HF); add(g, new THREE.ExtrudeGeometry(q, { depth: T, bevelEnabled: false, curveSegments: 14 }), '#b6604a', [L - T / 2, 0, 0], Math.PI / 2); }
  { const q = new THREE.Path(); q.absarc(0.25, 2.25, 0.62, 0, TAU, false); add(g, side(q), '#b6604a', [R - T / 2, 0, 0], Math.PI / 2); }
  for (const q of [-1, 1]) { const x = L + q * (T / 2 + 0.02); ring(g, x, GATE.y, 0, GATE.w / 2 + 0.11, ['#d98f6e', '#cf8262'], 0.2, 13, Math.PI / 2); }
  for (let j = 0, y = 0.1; y < 4.2; y += 0.17, j++) for (let z = B + 0.25 + (j % 2) * 0.2; z < F - 0.2; z += 0.4) { const top = lerp(HB, HF, (z - B) / (F - B)) - 0.12, pick = mess(j * 3, Math.round(z * 10)) > 0.5; if (!pick || y > top) continue; if (Math.hypot(z + 0.25, y - 2.25) > 0.98) g.box(BRICK[j % 5], R - T / 2 - 0.008, y, z, 0.028, 0.135, 0.36); if (Math.abs(z) > GATE.w / 2 + 0.42 || Math.hypot(z, y - GATE.y) > GATE.w / 2 + 0.42 && y > GATE.y) for (const q of [-1, 1]) g.box(BRICK[(j + 2) % 5], L + q * (T / 2 + 0.008), y, z, 0.028, 0.135, 0.36); }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; g.box(i % 2 ? '#d98f6e' : '#cf8262', R - T / 2 - 0.03, 2.25 + Math.sin(a) * 0.72, -0.25 + Math.cos(a) * 0.72, 0.08, 0.2, 0.215, 0, -a + Math.PI / 2, 0); } for (const a of [0, Math.PI / 2]) g.box('#f5ecd8', R, 2.25, -0.25, 0.07, 1.24, 0.07, 0, a, 0);
  // 大きな木の扉。外へ開いている
  for (const q of [-1, 1]) { const z = q * (GATE.w / 2 + 0.5), x = L - T / 2 - 0.1; if (q > 0) continue; g.box('#3f7d5c', x, 1.22, z, 0.09, 2.3, 0.98); for (const y of [0.35, 1.22, 2.1]) g.box('#f5ecd8', x - 0.05, y, z, 0.05, 0.12, 0.96); g.box('#f5ecd8', x - 0.05, 0.8, z, 0.05, 0.1, 1.2, 0, 0.72, 0); for (const y of [0.5, 1.95]) g.box('#2f3a42', x + 0.04, y, z + 0.45, 0.08, 0.14, 0.2); }
}
function frame(g) { // 鉄の柱とはり、木の天井
  const roofY = (z) => lerp(HB, HF, (z - B) / (F - B)), A = Math.atan2(HF - HB, F - B), len = Math.hypot(F - B, HF - HB), mid = (B + F) / 2, steel = '#5f7886', dark = '#4b626f';
  const posts = [...bays.map((x) => x + BAY / 2).slice(1), bays[bays.length - 1] - BAY / 2].filter((x) => x > L + 0.4);
  for (const x of posts) {
    for (const o of [-0.08, 0.08]) g.stand(steel, x + o, 0, B + 0.19, 0.035, HB - 0.02, 0.22); g.stand(dark, x, 0, B + 0.19, 0.14, HB - 0.02, 0.05); g.stand('#8d8377', x, 0, B + 0.2, 0.34, 0.22, 0.36); // 柱
    g.box(steel, x, roofY(mid) - 0.16, mid, 0.14, 0.11, len, 0, -A, 0); g.box(steel, x, HB - 0.24, mid - 0.15, 0.1, 0.09, F - B - 0.5); // 斜めのはりと、まっすぐなはり
    for (const [za, zb] of [[-1.5, -0.55], [-0.55, 0.35], [0.35, 1.2]]) { const ya = HB - 0.24, yb = roofY(zb) - 0.2, l = Math.hypot(zb - za, yb - ya); g.box(dark, x, (ya + yb) / 2, (za + zb) / 2, 0.06, 0.06, l, 0, -Math.atan2(yb - ya, zb - za), 0); g.box(dark, x, (ya + yb) / 2, zb, 0.06, yb - ya, 0.06); }
    g.box(dark, x, HB - 0.5, B + 0.52, 0.07, 0.07, 0.75, 0, -0.72, 0);
  }
  // 手前の大きなはり。三角の骨組み
  const W = R - L, M = (L + R) / 2, y = HF - 0.3; g.box('#3c7355', M, y + 0.26, F, W + 0.1, 0.13, 0.16); g.box('#3c7355', M, y - 0.24, F, W + 0.1, 0.11, 0.14); for (let x = L + 0.35, i = 0; x < R - 0.3; x += 0.55, i++) g.box('#4f8d6a', x + 0.1, y, F, 0.06, 0.68, 0.07, 0, 0, i % 2 ? 0.85 : -0.85);
  const boards = new Geo(); for (let z = B, i = 0; z < F; z += 0.31, i++) boards.box(['#a87d55', '#9b7149', '#b28860'][i % 3], M, roofY(z + 0.15) + 0.02, z + 0.15, W + 0.2, 0.05, 0.3, 0, -A, 0); for (const z of [-1.9, -1, -0.1, 0.8, 1.6]) boards.box('#7d583e', M, roofY(z) - 0.06, z, W, 0.1, 0.09, 0, -A, 0); // 天井の板
  for (let i = 0; i < 34; i++) boards.box(i % 2 ? '#3f7d5c' : '#468864', L - 0.15 + (i + 0.5) * (W + 0.5) / 34, roofY(mid) + 0.11, mid - 0.05, (W + 0.5) / 34, 0.07, len + 0.55, 0, -A, 0); boards.box('#f5ecd8', M, HF + 0.02, F + 0.2, W + 0.5, 0.16, 0.06); // 屋根
  return boards;
}
function floor(g) {
  const W = R - L, M = (L + R) / 2; g.stand('#b9ad9a', M, -0.1, (B + F) / 2, W, 0.13, F - B); for (let x = L + 0.1, i = 0; x < R; x += 1.55, i++) for (const [z, d] of [[-1.62, 1.6], [1.38, 1.3]]) g.box(['#c8bca8', '#c0b4a0', '#cec3b0'][Math.floor(mess(i, z) * 3)], x + 0.72, 0.03, z, 1.5, 0.014, d); // コンクリートの床
  g.box('#6f675c', M - 0.9, 0.033, 0, W - 1.8, 0.012, 1.1); for (const z of [-0.62, 0.62]) g.box('#8d8377', M - 0.9, 0.045, z, W - 1.8, 0.05, 0.12); for (let x = L + 0.3, i = 0; x < 1.3; x += 0.32, i++) for (const z of [-0.82, 0.82]) g.box(i % 2 ? '#ffd34d' : '#3b444b', x, 0.041, z, 0.32, 0.012, 0.1); // 黄色と黒の、気をつける線
  for (const [x, z, s] of [[-3.2, 1.35, 0.5], [-8.1, -1.1, 0.6], [-11.4, 1.5, 0.42]]) g.put('tube', '#a0947f', x, 0.04, z, s, 0.006, s * 0.7); // 油のしみ
}
const wheel = (g, x, y, z, r, ry = 0, rx = 0) => { g.put('tube', '#4a5560', x, y, z, r * 2, 0.07, r * 2, ry, Math.PI / 2 + rx).put('tube', '#d64933', x, y, z + 0.012, r * 1.6, 0.07, r * 1.6, ry, Math.PI / 2 + rx).put('tube', '#f3e2b8', x, y, z + 0.03, r * 0.5, 0.08, r * 0.5, ry, Math.PI / 2 + rx); };
function things(g) { // 仕事の道具。どれも奥の壁ぎわに置き、列車を隠さない
  const Z = B + 0.45;
  for (const z of [-0.32, 0.32]) { g.stand('#8a5a3b', 1.62, 0, z, 0.16, 0.66, 0.16); g.box('#6f4a30', 1.86, 0.3, z, 0.62, 0.1, 0.12, 0, 0, -0.75); } g.box('#e4572e', 1.5, 0.52, 0, 0.16, 0.26, 1.15); for (const z of [-0.38, 0, 0.38]) g.box('#fff8e6', 1.415, 0.52, z, 0.012, 0.26, 0.16); for (const z of [-0.2, 0.2]) g.tubeX('#4b5a63', 1.35, 0.52, z, 0.18, 0.15); // 車止め
  { const x = 0.35; g.box('#a8774a', x, 0.72, Z, 1.7, 0.09, 0.62); for (const a of [-0.75, 0.75]) for (const b of [-0.22, 0.22]) g.stand('#8a5f3a', x + a, 0, Z + b, 0.1, 0.7, 0.1); g.box('#8a5f3a', x, 0.24, Z, 1.55, 0.05, 0.5); g.box('#3f7fb5', x - 0.5, 0.88, Z + 0.05, 0.42, 0.22, 0.26).box('#2f6592', x - 0.5, 1.0, Z + 0.05, 0.44, 0.04, 0.28).box('#dfe6ea', x - 0.5, 1.05, Z + 0.05, 0.2, 0.03, 0.04); g.box('#566570', x + 0.45, 0.83, Z + 0.12, 0.16, 0.14, 0.2).box('#7d8d98', x + 0.45, 0.94, Z + 0.17, 0.3, 0.1, 0.12); for (const [o, c] of [[0.05, '#e4572e'], [0.17, '#f6c453'], [0.72, '#5aa35c']]) g.put('tube', c, x + o, 0.84, Z, 0.1, 0.15, 0.1); g.stand('#c9955a', x - 0.35, 0.265, Z, 0.5, 0.26, 0.38); g.put('tube', '#8d99a1', x + 0.4, 0.36, Z, 0.3, 0.2, 0.3); } // 作業台
  { const x = -2.35; g.box('#8a6a48', x + 0.02, 1.68, B + 0.06, 0.78, 1.05, 0.05); g.box('#a8815a', x + 0.02, 2.22, B + 0.07, 0.84, 0.07, 0.08); for (const [o, h, c] of [[-0.24, 0.55, '#c9d3da'], [-0.08, 0.44, '#c9d3da'], [0.1, 0.34, '#c9d3da']]) { g.box(c, x + o, 1.75, B + 0.11, 0.045, h, 0.03); g.put('tube', c, x + o, 1.75 + h / 2, B + 0.11, 0.12, 0.03, 0.12, 0, Math.PI / 2); } g.box('#b07a50', x + 0.28, 1.68, B + 0.11, 0.045, 0.5, 0.04).box('#5f6f7a', x + 0.28, 1.95, B + 0.12, 0.2, 0.1, 0.08); } // 工具かけ（柱の前）
  { const x = -3.9; for (const o of [-0.62, 0.62]) for (const b of [-0.18, 0.18]) g.stand('#5f7886', x + o, 0, Z - 0.1 + b, 0.05, 0.86, 0.05); for (const y of [0.16, 0.5, 0.84]) g.box('#7f97a4', x, y, Z - 0.1, 1.34, 0.04, 0.42); for (let i = 0; i < 4; i++) { g.put('tube', ['#e4572e', '#2e86ab', '#f6c453', '#8e5ea2'][i], x - 0.45 + i * 0.3, 0.29, Z - 0.1, 0.22, 0.22, 0.22); g.box('#c9d3da', x - 0.45 + i * 0.3, 0.41, Z - 0.1, 0.2, 0.015, 0.2); } g.stand('#c9955a', x - 0.38, 0.52, Z - 0.1, 0.4, 0.2, 0.32).stand('#b98349', x + 0.1, 0.52, Z - 0.1, 0.36, 0.25, 0.32); g.put('ball', '#8fe0a8', x + 0.46, 0.61, Z - 0.1, 0.18, 0.18, 0.18); } // 棚
  wheel(g, -6.3, 0.4, Z - 0.16, 0.37, 0, -0.16); wheel(g, -5.75, 0.33, Z + 0.05, 0.3, 0, -0.2); wheel(g, -6.9, 0.3, Z - 0.05, 0.27, 0, -0.2); // 立てかけた車輪
  for (const [x, z, c] of [[-8.55, Z - 0.1, '#2e86ab'], [-8.12, Z - 0.02, '#e39a12'], [-8.38, Z + 0.34, '#3f9a6b']]) { g.put('tube', c, x, 0.3, z, 0.38, 0.55, 0.38); for (const y of [0.13, 0.3, 0.47]) g.put('tube', '#f3ead6', x, y, z, 0.395, 0.03, 0.395); g.put('tube', '#4b5a63', x + 0.08, 0.585, z, 0.08, 0.03, 0.08); } // たる
  { const x = -11, c = '#c9955a'; g.stand(c, x, 0.03, Z, 0.6, 0.5, 0.52).stand('#b98349', x + 0.64, 0.03, Z + 0.02, 0.54, 0.42, 0.46).stand('#d8a86c', x + 0.22, 0.53, Z - 0.02, 0.48, 0.38, 0.42); for (const [a, b, w, h, d] of [[x, 0.28, 0.6, 0.5, 0.52], [x + 0.64, 0.24, 0.54, 0.42, 0.48], [x + 0.22, 0.72, 0.48, 0.38, 0.4]]) { for (const o of [-1, 1]) g.box('#8a5f3a', a + o * (w / 2 - 0.04), b, Z + d / 2 + 0.01, 0.06, h, 0.03); for (const o of [-1, 1]) g.box('#8a5f3a', a, b + o * (h / 2 - 0.04), Z + d / 2 + 0.01, w, 0.06, 0.03); } } // 木箱
  { const x = -13.7; g.box('#7d583e', x, 0.26, Z + 0.1, 1.2, 0.46, 0.08); for (const o of [-0.6, 0.6]) g.box('#7d583e', x + o, 0.26, Z - 0.14, 0.08, 0.46, 0.56); for (let i = 0; i < 26; i++) g.put('rock', i % 3 ? '#39424a' : '#4c5760', x - 0.5 + mess(i, 61), 0.3 + mess(i, 62) * 0.22, Z - 0.34 + mess(i, 63) * 0.4, 0.24, 0.2, 0.24, i); g.box('#b07a50', x + 0.42, 0.75, Z + 0.2, 0.05, 1.05, 0.05, 0, 0.2, -0.15); } // 石炭
  { const x = -7.68; for (const o of [-0.15, 0.15]) g.box('#c99a5f', x + o, 1.2, B + 0.5, 0.05, 2.4, 0.06, 0, -0.14, 0); for (let i = 0; i < 8; i++) g.box('#b0824c', x, 0.28 + i * 0.28, B + 0.63 - i * 0.04, 0.34, 0.04, 0.05); } // はしご
  // 壁の時計と、消火のバケツ
  { const x = bays[1] - BAY / 2 + BAY, z = B + 0.34; g.put('tube', '#3c7355', x, 2.72, z, 0.52, 0.08, 0.52, 0, Math.PI / 2).put('tube', '#fffaf0', x, 2.72, z + 0.02, 0.43, 0.08, 0.43, 0, Math.PI / 2); g.box('#2f3a42', x, 2.78, z + 0.07, 0.03, 0.16, 0.02).box('#2f3a42', x - 0.05, 2.7, z + 0.07, 0.13, 0.03, 0.02, 0, 0, -0.5); } for (const [x, c] of [[-4.95, '#e4572e'], [-12.4, '#e4572e']]) { g.box('#4b5a63', x, 1.3, B + 0.32, 0.3, 0.05, 0.08); g.put('flare', c, x, 1.12, B + 0.4, 0.27, 0.27, 0.27); }
  // ストーブと、そばで丸くなって眠るねこ
  { const x = 2.55, z = -1.75; for (const a of [-0.14, 0.14]) for (const b of [-0.12, 0.12]) g.stand('#39424a', x + a, 0, z + b, 0.05, 0.18, 0.05); g.put('tube', '#47525b', x, 0.46, z, 0.56, 0.6, 0.56).put('tube', '#39424a', x, 0.78, z, 0.64, 0.07, 0.64).put('tube', '#39424a', x, 0.18, z, 0.62, 0.06, 0.62); g.box('#39424a', x - 0.08, 0.44, z + 0.27, 0.34, 0.32, 0.05); g.box('#ffc73a', x - 0.08, 0.44, z + 0.3, 0.24, 0.2, 0.02); for (const o of [-0.06, 0.06]) g.box('#39424a', x - 0.08 + o, 0.44, z + 0.315, 0.025, 0.2, 0.02); g.put('tube', '#39424a', x, 2.3, z, 0.16, 3, 0.16); g.put('ball', '#d64933', x + 0.1, 0.94, z, 0.26, 0.22, 0.26); g.box('#39424a', x + 0.1, 1.07, z, 0.16, 0.025, 0.03); }
  { const x = 2.45, z = 0.15; g.put('tube', '#d1495b', x, 0.075, z, 0.78, 0.08, 0.64).put('tube', '#f3c9a5', x, 0.1, z, 0.62, 0.06, 0.5); g.put('ball', '#f2b04e', x + 0.02, 0.24, z - 0.02, 0.5, 0.28, 0.4).put('ball', '#f2b04e', x - 0.2, 0.24, z + 0.12, 0.26, 0.23, 0.24); for (const q of [-1, 1]) g.put('cone', '#f2b04e', x - 0.2 + q * 0.08, 0.37, z + 0.12, 0.09, 0.11, 0.07).box('#5a3d28', x - 0.22 + q * 0.055, 0.245, z + 0.238, 0.055, 0.013, 0.012); g.put('ball', '#f7b7a5', x - 0.22, 0.21, z + 0.245, 0.03, 0.022, 0.02); for (const o of [-0.04, 0.09, 0.2]) g.box('#d98a2e', x + o, 0.375, z - 0.02, 0.04, 0.02, 0.2); g.put('ball', '#e0973a', x + 0.1, 0.16, z + 0.2, 0.4, 0.1, 0.1); } // ねこ
}
const LAMPS = bays.map((x) => [x, 2.72, -0.95]);
function lamps(g) { for (const [x, y, z] of LAMPS) { const up = lerp(HB, HF, (z - B) / (F - B)) - 0.1; g.put('post', '#39424a', x, (y + up) / 2, z, 0.035, up - y, 0.035); g.put('cone', '#2f7d58', x, y - 0.02, z, 0.62, 0.26, 0.62).put('tube', '#2f7d58', x, y + 0.12, z, 0.16, 0.12, 0.16); g.put('ball', '#fff0a0', x, y - 0.17, z, 0.25, 0.22, 0.25); } }
function bunting(g) { const y = 3.06, z = B + 0.42; bays.forEach((x, k) => { for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7, dx = (u - 0.5) * BAY, dy = -Math.sin(u * Math.PI) * 0.2; g.put('cone', ['#e4572e', '#f6c453', '#3f9a6b', '#2e86ab', '#8e5ea2'][(i + k * 2) % 5], x + dx, y + dy - 0.1, z, 0.22, 0.24, 0.03, 0, 0, Math.PI); g.box('#f5ecd8', x + dx, y + dy + 0.02, z, BAY / 7 + 0.02, 0.018, 0.018, 0, 0, -Math.cos(u * Math.PI) * 0.22); } }); } // おかえりの旗

export const morningView = () => outside(true); // 朝に使う、窓の外
export function makeDepot() {
  const o = new THREE.Group(), g = new Geo(); yard(g); walls(g); floor(g); things(g); lamps(g); bunting(g); const roof = frame(g).mesh(); roof.castShadow = false; o.add(g.mesh(), roof, outside()); o.userData.night = o.children[2]; // 屋根は影を落とさない（中が暗くなりすぎる）
  // 窓ガラス: うすい青と、ななめの光
  const glass = new Geo(), z = B - T * 0.55 - 0.03; for (const x of bays) { const s = arch(new THREE.Shape(), x, WIN.y0, WIN.w, WIN.y1); add(glass, new THREE.ShapeGeometry(s, 12), '#9cc4ff', [0, 0, z]); } const pane = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.07, fog: false, depthWrite: false }); o.add(new THREE.Mesh(glass.build(), pane));
  // ランプの光。上は明るく、下へ行くほど消える
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }), pos = [], col = [], put = (geo, f) => { const q = geo.toNonIndexed(), p = q.attributes.position; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); const e = f(p.getX(i), p.getY(i), p.getZ(i)); col.push(e, e * 0.78, e * 0.42); } };
  for (const [x, y, lz] of LAMPS) { put(new THREE.ConeGeometry(1.15, 2.5, 20, 5, true).translate(x, y - 1.35, lz), (a, b) => 0.036 * Math.max(0, (b - 0.1) / (y - 0.1)) ** 1.3); put(new THREE.CircleGeometry(1.5, 24).rotateX(-Math.PI / 2).translate(x, 0.056, 1.1), (a, b, c) => 0.13 * Math.max(0, 1 - Math.hypot(a - x, c - 1.1) / 1.5)); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const shine = new THREE.Mesh(lg, glow); o.add(shine);
  o.userData.light = (k) => { glow.opacity = k; shine.visible = k > 0.01; pane.opacity = 0.03 + 0.05 * k; };
  return o;
}
