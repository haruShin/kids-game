// 機関車の部品と、貨車・客車。前がx+、線路の面がy=0
import * as THREE from 'three';
import { Geo } from './geo.js';

const shade = (c, f) => '#' + new THREE.Color(c).multiplyScalar(f).getHexString();
export const COLORS = ['#e4572e', '#2e86ab', '#f3a712', '#8e5ea2', '#d1495b', '#3f9a6b', '#e07a2f'];
export const LOADED = ['石炭', '果物', 'タンク', '丸太', '玉'], FREIGHT = ['荷台', '平台', 'ふね', '花車'], COACH = ['客車', '特急', '二階建て', '展望車', '寝台車', 'くま号', 'おしろ', 'ケーキ号']; // 荷物を運ぶ車両と、人が乗る車両
const GOLD = '#f2c14e', IRON = '#2f3a42';

function wheels(g, xs, dia, z = 0.19) { for (const x of xs) for (const o of [-1, 1]) { g.tubeZ('#2b2b2b', x, 0.13 + dia / 2, o * z, 0.05, dia); g.tubeZ('#8b949b', x, 0.13 + dia / 2, o * (z + 0.022), 0.02, dia * 0.6); g.tubeZ('#444c52', x, 0.13 + dia / 2, o * (z + 0.03), 0.02, dia * 0.24); } }
export function makeCar(kind, color) {
  const g = new Geo(); wheels(g, [-0.3, -0.14, 0.14, 0.3], 0.17);
  g.box('#3a3f44', 0, 0.32, 0, 0.8, 0.07, 0.3); g.box('#444444', 0, 0.3, 0, 1.0, 0.05, 0.07); // 台と連結器
  for (const e of [-1, 1]) for (const o of [-1, 1]) g.tubeX('#777777', e * 0.445, 0.36, o * 0.13, 0.05, 0.08);
  if (kind === '客車') {
    g.box(color, 0, 0.5, 0, 0.86, 0.3, 0.46); g.box('#fff3d6', 0, 0.71, 0, 0.86, 0.14, 0.46); g.box(shade(color, 0.7), 0, 0.38, 0, 0.88, 0.05, 0.48);
    for (let i = 0; i < 4; i++) for (const o of [-1, 1]) g.box('#ffffff', -0.3 + i * 0.2, 0.65, o * 0.225, 0.16, 0.2, 0.03).box('#6fbfe0', -0.3 + i * 0.2, 0.65, o * 0.235, 0.12, 0.16, 0.03);
    for (const e of [-1, 1]) g.box('#6fbfe0', e * 0.43, 0.65, 0, 0.02, 0.16, 0.24);
    g.roof('#e9e2cf', 0, 0.77, 0, 0.94, 0.3, 0.56); return g.mesh();
  }
  const panes = (n, y, w, h, frame, glass) => { const p = 0.8 / n; for (let i = 0; i < n; i++) for (const o of [-1, 1]) { const x = (i - (n - 1) / 2) * p; if (frame) g.box(frame, x, y, o * 0.232, w + 0.04, h + 0.04, 0.02); g.box(glass, x, y, o * 0.24, w, h, 0.02); } };
  if (kind === '特急') { // 白い車体に、色の帯と、つながった窓
    g.box('#f7f9fb', 0, 0.56, 0, 0.92, 0.4, 0.46); g.box(color, 0, 0.45, 0, 0.93, 0.08, 0.47); g.box(shade(color, 0.7), 0, 0.38, 0, 0.93, 0.03, 0.47); g.box('#24384a', 0, 0.65, 0, 0.8, 0.15, 0.475); panes(5, 0.65, 0.11, 0.11, null, '#8fd6f2');
    for (const e of [-1, 1]) g.box('#24384a', e * 0.455, 0.62, 0, 0.02, 0.2, 0.26); g.roof(color, 0, 0.76, 0, 0.92, 0.2, 0.46); return g.mesh();
  }
  if (kind === '二階建て') {
    g.box(color, 0, 0.7, 0, 0.88, 0.7, 0.46); g.box('#fff3d6', 0, 0.71, 0, 0.89, 0.07, 0.47); g.box(shade(color, 0.7), 0, 0.37, 0, 0.89, 0.04, 0.47); panes(4, 0.55, 0.13, 0.16, '#ffffff', '#6fbfe0'); panes(4, 0.88, 0.13, 0.16, '#ffffff', '#6fbfe0');
    g.box('#e9e2cf', 0, 1.07, 0, 0.92, 0.06, 0.5); for (const x of [-0.2, 0.2]) g.box('#cfc6b0', x, 1.11, 0, 0.2, 0.05, 0.24); return g.mesh();
  }
  if (kind === '展望車') { // 上半分がガラスの丸い屋根
    g.box(color, 0, 0.5, 0, 0.88, 0.3, 0.46); g.box(GOLD, 0, 0.66, 0, 0.9, 0.04, 0.48); g.box('#ffffff', 0, 0.44, 0, 0.89, 0.05, 0.47); g.roof('#a5e0f7', 0, 0.67, 0, 0.84, 0.66, 0.46);
    for (const x of [-0.42, -0.14, 0.14, 0.42]) g.roof('#ffffff', x, 0.67, 0, 0.035, 0.7, 0.48); g.box('#ffffff', 0, 1.01, 0, 0.86, 0.03, 0.04); return g.mesh();
  }
  if (kind === '寝台車') { // 夜の色に、金の線と、あかりのついた窓
    g.box('#27407a', 0, 0.58, 0, 0.88, 0.44, 0.46); for (const y of [0.42, 0.76]) g.box(GOLD, 0, y, 0, 0.89, 0.03, 0.47); panes(3, 0.59, 0.17, 0.18, GOLD, '#ffe9a0'); for (const e of [-1, 1]) g.box('#ffe9a0', e * 0.44, 0.6, 0, 0.02, 0.18, 0.2);
    g.roof(color, 0, 0.8, 0, 0.94, 0.28, 0.56); return g.mesh();
  }
  if (kind === 'くま号') { // 屋根に耳、前後に顔
    const b = '#b98058'; g.box(b, 0, 0.56, 0, 0.88, 0.4, 0.46); g.box(color, 0, 0.42, 0, 0.89, 0.09, 0.47); panes(3, 0.63, 0.18, 0.18, '#fff3d6', '#8fd6f2'); g.roof(b, 0, 0.76, 0, 0.92, 0.44, 0.52);
    for (const o of [-1, 1]) g.put('ball', b, 0.3, 1.02, o * 0.2, 0.12, 0.24, 0.24).put('ball', '#f0cfa8', 0.35, 1.02, o * 0.2, 0.06, 0.15, 0.15).put('ball', b, -0.3, 1.02, o * 0.2, 0.12, 0.24, 0.24).put('ball', '#f0cfa8', -0.35, 1.02, o * 0.2, 0.06, 0.15, 0.15); for (const e of [-1, 1]) { g.put('ball', '#f0d9bd', e * 0.44, 0.6, 0, 0.1, 0.18, 0.24).put('ball', '#3a2a22', e * 0.485, 0.64, 0, 0.04, 0.06, 0.09); for (const o of [-1, 1]) g.put('ball', '#222222', e * 0.445, 0.72, o * 0.11, 0.03, 0.07, 0.06); } return g.mesh();
  }
  if (kind === 'おしろ') { // 石の壁と、四隅の塔
    g.box('#f2e3ea', 0, 0.55, 0, 0.8, 0.38, 0.44); g.box(color, 0, 0.39, 0, 0.88, 0.07, 0.47); panes(3, 0.62, 0.15, 0.2, color, '#fff0b8'); g.box('#dfc9d5', 0, 0.77, 0, 0.84, 0.06, 0.48); for (let i = 0; i < 5; i++) for (const o of [-1, 1]) g.box('#f2e3ea', -0.26 + i * 0.13, 0.83, o * 0.21, 0.08, 0.09, 0.05);
    for (const e of [-1, 1]) for (const o of [-1, 1]) g.put('tube', '#f7edf2', e * 0.39, 0.66, o * 0.2, 0.15, 0.62, 0.15).put('cone', color, e * 0.39, 1.09, o * 0.2, 0.22, 0.26, 0.22); g.put('tube', '#f7edf2', 0, 0.92, 0, 0.24, 0.28, 0.24).put('cone', color, 0, 1.2, 0, 0.34, 0.32, 0.34).put('ball', GOLD, 0, 1.37, 0, 0.06, 0.06, 0.06); return g.mesh();
  }
  if (kind === 'ケーキ号') { // スポンジとクリーム。屋根にいちご
    g.box('#f6c453', 0, 0.44, 0, 0.88, 0.16, 0.46); g.box('#fff6ea', 0, 0.63, 0, 0.88, 0.22, 0.46); g.box('#f6a9b8', 0, 0.52, 0, 0.89, 0.04, 0.47); panes(3, 0.63, 0.17, 0.16, '#f6a9b8', '#8fd6f2'); g.box('#fffaf3', 0, 0.79, 0, 0.94, 0.1, 0.52);
    for (let i = 0; i < 7; i++) for (const o of [-1, 1]) g.put('ball', '#fffaf3', -0.42 + i * 0.14, 0.74, o * 0.25, 0.13, 0.13 + (i % 2) * 0.07, 0.08); for (const x of [-0.28, 0, 0.28]) g.put('ball', '#ffffff', x, 0.86, 0, 0.22, 0.12, 0.22).put('cone', '#e0393e', x, 0.99, 0, 0.17, 0.2, 0.17).put('ball', '#e0393e', x, 0.92, 0, 0.17, 0.1, 0.17); g.put('tube', color, 0.42, 0.95, 0, 0.05, 0.24, 0.05).put('ball', '#ffd23f', 0.42, 1.1, 0, 0.06, 0.1, 0.06); return g.mesh();
  }
  if (kind === 'ふね') { // 船の形の貨車。へりは低く、中の荷物が見える
    g.box('#b98349', 0, 0.39, 0, 0.74, 0.07, 0.4); for (const o of [-1, 1]) g.box(color, 0, 0.46, o * 0.21, 0.72, 0.2, 0.05).box('#ffffff', 0, 0.57, o * 0.215, 0.76, 0.04, 0.07); g.put('cone', color, 0.44, 0.46, 0, 0.47, 0.2, 0.2, 0, 0, -Math.PI / 2).box(color, 0.36, 0.46, 0, 0.05, 0.2, 0.42).box(color, -0.38, 0.5, 0, 0.06, 0.28, 0.42); g.box('#ffffff', -0.38, 0.65, 0, 0.08, 0.04, 0.46);
    g.put('post', '#8a6a4a', -0.41, 0.88, 0, 0.035, 0.5, 0.035).box('#ffd34d', -0.3, 1.04, 0, 0.2, 0.15, 0.015); for (const o of [-1, 1]) g.put('tube', '#ffffff', 0.05, 0.45, o * 0.24, 0.15, 0.03, 0.15, 0, Math.PI / 2).put('tube', '#e4572e', 0.05, 0.45, o * 0.25, 0.08, 0.03, 0.08, 0, Math.PI / 2); return g.mesh();
  }
  if (kind === '花車') { // 花のかきねで囲んだ台
    g.box(color, 0, 0.39, 0, 0.88, 0.08, 0.44); for (const o of [-1, 1]) { g.box('#5da14b', 0, 0.47, o * 0.21, 0.88, 0.09, 0.06); for (let i = 0; i < 7; i++) g.put('ball', ['#ffffff', '#ff8fa3', '#ffd34d'][(i + (o > 0 ? 0 : 1)) % 3], -0.39 + i * 0.13, 0.52, o * 0.225, 0.1, 0.09, 0.08); } for (const e of [-1, 1]) { for (const o of [-1, 1]) g.box('#ffffff', e * 0.42, 0.66, o * 0.2, 0.04, 0.48, 0.04); g.box('#5da14b', e * 0.42, 0.9, 0, 0.06, 0.06, 0.46); for (const o of [-1, 0, 1]) g.put('ball', ['#ff8fa3', '#ffd34d', '#ffffff'][o + 1], e * 0.42, 0.94, o * 0.16, 0.12, 0.11, 0.12); } return g.mesh();
  }
  if (kind === 'タンク') { g.box(color, 0, 0.39, 0, 0.88, 0.07, 0.42); g.tubeX('#e3eaee', 0, 0.62, 0, 0.72, 0.42); for (const e of [-1, 1]) g.put('ball', '#d3dce1', e * 0.36, 0.62, 0, 0.14, 0.42, 0.42); for (const x of [-0.2, 0.2]) g.tubeX(color, x, 0.62, 0, 0.05, 0.44); g.put('tube', color, 0, 0.86, 0, 0.17, 0.12, 0.17); g.put('tube', shade(color, 0.75), 0, 0.93, 0, 0.21, 0.03, 0.21); return g.mesh(); }
  if (kind === '平台') { g.box(color, 0, 0.39, 0, 0.88, 0.08, 0.44); for (const x of [-0.41, 0.41]) { for (const o of [-1, 1]) g.box(shade(color, 0.7), x, 0.52, o * 0.2, 0.05, 0.24, 0.05); g.box(shade(color, 0.7), x, 0.62, 0, 0.04, 0.04, 0.42); } return g.mesh(); }
  if (kind === '丸太') {
    g.box(color, 0, 0.39, 0, 0.88, 0.08, 0.44); for (const x of [-0.32, 0.32]) for (const o of [-1, 1]) g.box(shade(color, 0.7), x, 0.6, o * 0.21, 0.05, 0.38, 0.04);
    for (const [y, z] of [[0.51, -0.125], [0.51, 0.125], [0.7, 0]]) { g.tubeX('#a8703c', 0, y, z, 0.82, 0.2); for (const e of [-1, 1]) g.tubeX('#e6c08a', e * 0.413, y, z, 0.01, 0.17).tubeX('#c4935a', e * 0.416, y, z, 0.01, 0.08); } return g.mesh();
  }
  // 箱の貨車: 底と4枚の壁。中が見える
  g.box('#5a4634', 0, 0.4, 0, 0.84, 0.06, 0.42); for (const o of [-1, 1]) { g.box(color, 0, 0.5, o * 0.22, 0.88, 0.24, 0.045); g.box(shade(color, 0.72), 0, 0.62, o * 0.22, 0.9, 0.035, 0.065); for (const x of [-0.28, 0, 0.28]) g.box(shade(color, 0.8), x, 0.5, o * 0.246, 0.04, 0.24, 0.02); }
  for (const e of [-1, 1]) { g.box(color, e * 0.42, 0.5, 0, 0.045, 0.24, 0.42); g.box(shade(color, 0.72), e * 0.42, 0.62, 0, 0.065, 0.035, 0.46); }
  if (kind === '荷台') return g.mesh(); // 空の貨車。荷物は後から乗せる
  if (kind === '玉') for (const [x, c] of [[-0.2, '#ff5d73'], [0.2, '#4fc3f7']]) g.put('ball', c, x, 0.68, 0, 0.38, 0.38, 0.38).put('tube', '#ffffff', x, 0.68, 0, 0.385, 0.07, 0.385, 0, 0.3);
  else for (let i = 0; i < 14; i++) { const x = ((i % 5) - 2) * 0.165 + (i > 9 ? 0.08 : 0), z = i > 9 ? 0 : i < 5 ? -0.1 : 0.1, y = i > 9 ? 0.71 : 0.6; if (kind === '石炭') g.put('rock', ['#3a3d40', '#4b4f53', '#2d3033'][i % 3], x, y, z, 0.2, 0.17, 0.2, i, i); else g.put('ball', ['#e63946', '#ffb703', '#7cb518'][i % 3], x, y, z, 0.18, 0.18, 0.18); }
  return g.mesh();
}

/* ---------- 機関車。4つの部品を、それぞれ5種類。画面にはそのうち3つが出る ---------- */
const BODY = [
  (g) => { const c = '#2f9e73'; g.tubeX(c, 0.12, 0.65, 0, 0.66, 0.4); for (const x of [-0.12, 0.12, 0.34]) g.tubeX(GOLD, x, 0.65, 0, 0.03, 0.415); g.tubeX(IRON, 0.46, 0.65, 0, 0.05, 0.42); g.tubeX('#46535c', 0.49, 0.65, 0, 0.02, 0.32); g.put('ball', GOLD, 0.0, 0.86, 0, 0.17, 0.2, 0.17); },
  (g) => { const c = '#d8432f'; g.tubeX(c, 0.12, 0.7, 0, 0.62, 0.52); g.put('ball', shade(c, 0.9), 0.43, 0.7, 0, 0.22, 0.52, 0.52); for (const x of [-0.1, 0.3]) g.tubeX('#fff3d6', x, 0.7, 0, 0.05, 0.535); g.box(shade(c, 0.7), 0.1, 0.44, 0, 0.62, 0.08, 0.46); g.put('ball', '#fff3d6', 0.02, 0.96, 0, 0.16, 0.14, 0.16); },
  (g) => { const c = '#2f77c9'; g.box(c, 0.08, 0.6, 0, 0.6, 0.36, 0.44); g.roof(c, 0.08, 0.78, 0, 0.6, 0.26, 0.44); g.put('ball', c, 0.38, 0.62, 0, 0.36, 0.52, 0.44); g.box('#ffffff', 0.08, 0.58, 0, 0.61, 0.06, 0.45); g.box(GOLD, 0.08, 0.5, 0, 0.61, 0.03, 0.452); },
];
BODY.push(
  (g) => { const c = ['#ef5350', '#f9a825', '#fdd835', '#66bb6a', '#42a5f5', '#7e57c2']; c.forEach((k, i) => g.tubeX(k, -0.155 + i * 0.11, 0.66, 0, 0.11, 0.44)); g.put('ball', '#7e57c2', 0.45, 0.66, 0, 0.16, 0.44, 0.44); g.put('ball', '#ffffff', 0.0, 0.89, 0, 0.17, 0.17, 0.17); }, // にじ色
  (g) => { const c = '#30383e'; g.tubeX(c, 0.12, 0.69, 0, 0.66, 0.48); for (const x of [-0.16, 0.04, 0.24, 0.43]) g.tubeX(GOLD, x, 0.69, 0, 0.025, 0.495); g.tubeX('#c23b2a', 0.47, 0.69, 0, 0.03, 0.4); g.box('#c23b2a', 0.1, 0.48, 0, 0.66, 0.06, 0.5); g.put('ball', GOLD, 0.02, 0.94, 0, 0.18, 0.18, 0.18).put('ball', GOLD, -0.13, 0.92, 0, 0.12, 0.14, 0.12); }, // 黒と金
);
const pane = (g, x, y, w = 0.15) => { for (const o of [-1, 1]) g.box('#ffffff', x, y, o * 0.255, w + 0.05, 0.23, 0.02).box('#8fd6f2', x, y, o * 0.262, w, 0.18, 0.02); };
const CAB = [
  (g) => { g.box('#1f7a57', -0.3, 0.68, 0, 0.3, 0.52, 0.5); pane(g, -0.3, 0.77); g.box('#c23b2a', -0.31, 0.97, 0, 0.44, 0.06, 0.62); g.box('#d9503c', -0.31, 1.01, 0, 0.36, 0.04, 0.5); },
  (g) => { g.box('#f3b32a', -0.3, 0.68, 0, 0.3, 0.52, 0.5); pane(g, -0.3, 0.77); g.roof('#7b4fa0', -0.31, 0.93, 0, 0.44, 0.38, 0.62); g.box('#ffd97a', -0.31, 0.93, 0, 0.44, 0.03, 0.62); },
  (g) => { g.box('#ffffff', -0.3, 0.74, 0, 0.32, 0.64, 0.5); pane(g, -0.3, 0.86, 0.2); g.box('#2f77c9', -0.3, 0.53, 0, 0.325, 0.1, 0.505); g.put('prism', '#2f77c9', -0.3, 1.06 + 0.14, 0, 0.44, 0.28, 0.62); },
];
CAB.push(
  (g) => { g.box('#fff3d6', -0.3, 0.68, 0, 0.3, 0.52, 0.48); pane(g, -0.3, 0.76); g.put('ball', '#e0393e', -0.3, 0.97, 0, 0.56, 0.5, 0.7); for (const [x, y, z, s] of [[-0.3, 1.21, 0, 0.14], [-0.14, 1.09, 0.2, 0.13], [-0.42, 1.1, 0.2, 0.12], [-0.28, 1.02, 0.32, 0.1], [-0.14, 1.09, -0.2, 0.13], [-0.42, 1.1, -0.2, 0.12]]) g.put('ball', '#ffffff', x, y, z, s, s * 0.7, s); }, // きのこ
  (g) => { g.box('#8e6bbf', -0.3, 0.66, 0, 0.32, 0.48, 0.5); pane(g, -0.3, 0.76); g.box('#f2e3ea', -0.3, 0.94, 0, 0.38, 0.1, 0.56); for (const x of [-0.44, -0.3, -0.16]) for (const o of [-1, 1]) g.box('#f2e3ea', x, 1.03, o * 0.24, 0.09, 0.1, 0.07); g.put('cone', '#f3a7bd', -0.3, 1.15, 0, 0.3, 0.36, 0.3).put('ball', GOLD, -0.3, 1.35, 0, 0.07, 0.07, 0.07); }, // おしろ
);
const TOP = { 0: 0.84, 1: 0.95, 2: 0.9, 3: 0.87, 4: 0.92 }; // 胴体ごとの、煙突が乗る高さ
const STACK = [
  (g, y) => { g.put('tube', IRON, 0.33, y + 0.16, 0, 0.13, 0.4, 0.13); g.put('tube', '#c23b2a', 0.33, y + 0.36, 0, 0.19, 0.07, 0.19); g.put('tube', '#111111', 0.33, y + 0.4, 0, 0.12, 0.01, 0.12); },
  (g, y) => { g.put('tube', IRON, 0.33, y + 0.08, 0, 0.11, 0.24, 0.11); g.put('flare', '#4a5660', 0.33, y + 0.27, 0, 0.34, 0.2, 0.34); g.put('tube', GOLD, 0.33, y + 0.38, 0, 0.35, 0.04, 0.35); g.put('tube', '#111111', 0.33, y + 0.405, 0, 0.24, 0.01, 0.24); },
  (g, y) => { for (const x of [0.22, 0.4]) { g.put('tube', GOLD, x, y + 0.1, 0, 0.13, 0.28, 0.13); g.put('tube', '#fff3d6', x, y + 0.24, 0, 0.17, 0.05, 0.17); g.put('tube', '#111111', x, y + 0.268, 0, 0.1, 0.01, 0.1); } },
];
STACK.push(
  (g, y) => { for (let i = 0; i < 4; i++) g.put('tube', i % 2 ? '#ffffff' : '#ff6f91', 0.33, y + 0.05 + i * 0.1, 0, 0.17, 0.1, 0.17); g.put('ball', '#fffaf3', 0.33, y + 0.41, 0, 0.27, 0.12, 0.27).put('tube', '#111111', 0.33, y + 0.465, 0, 0.11, 0.01, 0.11); }, // あめ
  (g, y) => { g.put('tube', '#3f9a6b', 0.33, y + 0.14, 0, 0.12, 0.36, 0.12); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; g.put('ball', '#ff8fa3', 0.33 + Math.cos(a) * 0.14, y + 0.35, Math.sin(a) * 0.14, 0.15, 0.08, 0.15); } g.put('tube', '#ffd23f', 0.33, y + 0.37, 0, 0.18, 0.06, 0.18).put('tube', '#111111', 0.33, y + 0.402, 0, 0.1, 0.01, 0.1); for (const o of [-1, 1]) g.put('ball', '#5da14b', 0.33, y + 0.14, o * 0.12, 0.08, 0.06, 0.18, 0, o * 0.4); }, // 花
);
const DECO = [
  (g) => { g.box(IRON, 0.53, 0.72, 0, 0.1, 0.05, 0.05); g.tubeX(GOLD, 0.58, 0.72, 0, 0.12, 0.24); g.put('ball', '#fffbd6', 0.645, 0.72, 0, 0.06, 0.2, 0.2); },
  (g) => { const p = 5; for (let i = 0; i < p; i++) { const a = (i / p) * Math.PI * 2; g.put('cone', '#ffd23f', 0.56, 0.7 + Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.15, 0.2, 0.08, 0, a, 0); } g.tubeX('#ffd23f', 0.56, 0.7, 0, 0.08, 0.17); g.tubeX('#e4572e', 0.6, 0.7, 0, 0.03, 0.1); },
  (g) => { for (const o of [-1, 1]) { g.put('post', '#ffffff', 0.5, 0.72, o * 0.22, 0.025, 0.62, 0.025); g.put('ball', GOLD, 0.5, 1.04, o * 0.22, 0.05, 0.05, 0.05); g.box(o > 0 ? '#e4572e' : '#2e86ab', 0.39, 0.94, o * 0.22, 0.2, 0.15, 0.015); } },
];
DECO.push(
  (g) => { const c = '#f7c873'; g.put('ball', c, 0.56, 0.7, 0, 0.14, 0.3, 0.34); for (const o of [-1, 1]) g.put('cone', c, 0.55, 0.88, o * 0.11, 0.08, 0.15, 0.12).put('ball', '#222222', 0.625, 0.74, o * 0.07, 0.03, 0.06, 0.05).box('#8a6a4a', 0.63, 0.67, o * 0.12, 0.01, 0.012, 0.11); g.put('ball', '#f08a8a', 0.64, 0.69, 0, 0.04, 0.035, 0.05); }, // ねこの顔
  (g) => { g.put('ball', '#fff8d8', 0.54, 0.74, 0, 0.12, 0.26, 0.26); for (let i = 0; i < 4; i++) g.put('tube', i % 2 ? '#ffd23f' : '#ff8fa3', 0.62 + i * 0.05, 0.76 + i * 0.03, 0, 0.13 - i * 0.03, 0.06, 0.13 - i * 0.03, 0, 0, -1.05); g.put('cone', '#ffd23f', 0.83, 0.88, 0, 0.05, 0.1, 0.05, 0, 0, -1.05); }, // つの
);
export const STEPS = ['胴体', '運転室', '煙突', 'かざり'];
export function makePart(step, kind, body = 0) { const g = new Geo(); [BODY, CAB, STACK, DECO][step][kind](g, TOP[body]); return g.mesh(); }
export function partCenter(mesh) { mesh.geometry.computeBoundingBox(); return mesh.geometry.boundingBox.getCenter(new THREE.Vector3()); }

export function makeLoco() { // 台車。ここに部品を付けていく。車輪は回る
  const o = new THREE.Group(), g = new Geo();
  g.box(IRON, 0, 0.42, 0, 0.98, 0.09, 0.42); g.box('#c23b2a', 0.49, 0.36, 0, 0.06, 0.16, 0.5); for (const q of [-1, 1]) { g.tubeX('#8b949b', 0.54, 0.38, q * 0.16, 0.07, 0.11); g.box('#c23b2a', 0, 0.4, q * 0.225, 0.96, 0.05, 0.03); g.tubeX('#59646c', 0.36, 0.27, q * 0.25, 0.2, 0.13); }
  g.box('#444444', -0.52, 0.3, 0, 0.14, 0.05, 0.07); for (let i = -2; i <= 2; i++) g.box('#a8301f', 0.56, 0.2, i * 0.09, 0.04, 0.2, 0.04, 0, 0, 0.4);
  o.add(g.mesh()); o.wheels = [];
  for (const x of [-0.31, -0.04, 0.23]) { const w = new Geo(); for (const q of [-1, 1]) { w.tubeZ('#262b2f', 0, 0, q * 0.19, 0.05, 0.27); w.tubeZ('#c23b2a', 0, 0, q * 0.205, 0.03, 0.21); w.tubeZ('#8b949b', 0, 0, q * 0.215, 0.03, 0.07); for (let i = 0; i < 3; i++) w.box('#f0d9c0', 0, 0, q * 0.217, 0.2, 0.025, 0.015, 0, 0, (i * Math.PI) / 3); } const m = w.mesh(); m.position.set(x, 0.265, 0); o.add(m); o.wheels.push(m); }
  const r = new Geo(); for (const q of [-1, 1]) r.box('#d5dbe0', -0.04, 0, q * 0.245, 0.62, 0.035, 0.02); o.rod = r.mesh(); o.add(o.rod);
  o.parts = []; o.spin = (a) => { o.wheels.forEach((w) => { w.rotation.z = -a; }); o.rod.position.set(Math.cos(a) * 0.065, 0.265 - Math.sin(a) * 0.065, 0); }; o.spin(0);
  return o;
}
