// 駅で待つ人と荷物。足元がy=0、顔は手前（z+）を向く
import { Geo } from './geo.js';

export const PEOPLE = ['帽子の子', 'リボンの子', 'おじいさん', '麦わらの人', 'ねこ', 'くま', 'うさぎ', 'ペンギン'], CARGO = ['はこ', 'かぼちゃ', 'ひつじ', 'りんご', 'ケーキ', 'たまご', 'にわとり'];
export const typeOf = (kind) => (CARGO.includes(kind) ? 'cargo' : 'person');
const LOOK = { 帽子の子: ['#2e86ab', '#f3c9a5', '#4a3426'], リボンの子: ['#e4572e', '#f6d3b3', '#8a4b2a'], おじいさん: ['#5b8e3e', '#eebf9a', '#e9e6df'], 麦わらの人: ['#8e5ea2', '#c98d62', '#2b2b2b'], ねこ: ['#3f9a6b', '#f7c873', '#f2b04e'], くま: ['#d1495b', '#b98058', '#a06a45'], うさぎ: ['#f3a7bd', '#ffffff', '#f3f1ee'], ペンギン: ['#27384a', '#ffffff', '#27384a'] };

function head(g, kind, y, s, z = 0) {
  const [c, skin, hair] = LOOK[kind];
  g.put('ball', skin, 0, y, z, 0.27 * s, 0.26 * s, 0.25 * s).put('ball', hair, 0, y + 0.035 * s, z - 0.025 * s, 0.285 * s, 0.25 * s, 0.25 * s);
  for (const o of [-1, 1]) g.put('ball', '#2b2b2b', o * 0.05 * s, y, z + 0.118 * s, 0.032 * s, 0.045 * s, 0.02 * s).put('ball', '#f2a08a', o * 0.085 * s, y - 0.045 * s, z + 0.1 * s, 0.04 * s, 0.025 * s, 0.02 * s);
  g.box('#b5523f', 0, y - 0.055 * s, z + 0.117 * s, 0.05 * s, 0.014 * s, 0.01 * s);
  if (kind === '帽子の子') g.put('ball', '#f3a712', 0, y + 0.08 * s, z, 0.29 * s, 0.19 * s, 0.28 * s).box('#d98d08', 0, y + 0.075 * s, z + 0.15 * s, 0.2 * s, 0.025 * s, 0.13 * s);
  if (kind === 'リボンの子') for (const o of [-1, 1]) g.put('ball', hair, o * 0.15 * s, y - 0.03 * s, z - 0.03 * s, 0.1 * s, 0.16 * s, 0.1 * s).put('ball', '#ff6f91', o * 0.06 * s, y + 0.15 * s, z + 0.03 * s, 0.11 * s, 0.08 * s, 0.05 * s);
  if (kind === 'おじいさん') g.put('tube', '#4d6b3a', 0, y + 0.1 * s, z, 0.36 * s, 0.025 * s, 0.36 * s).put('tube', '#5f8248', 0, y + 0.15 * s, z, 0.22 * s, 0.1 * s, 0.22 * s).put('ball', '#f4f1ea', 0, y - 0.07 * s, z + 0.1 * s, 0.14 * s, 0.05 * s, 0.05 * s);
  if (kind === 'ねこ') for (const o of [-1, 1]) { g.put('cone', hair, o * 0.085 * s, y + 0.16 * s, z, 0.11 * s, 0.13 * s, 0.08 * s, 0, 0, -o * 0.25).put('cone', '#f7a9a0', o * 0.085 * s, y + 0.15 * s, z + 0.025 * s, 0.06 * s, 0.08 * s, 0.05 * s, 0, 0, -o * 0.25); for (const k of [-1, 1]) g.box('#8a6a4a', o * 0.14 * s, y + (k * 0.018 - 0.025) * s, z + 0.1 * s, 0.1 * s, 0.01 * s, 0.01 * s, 0, 0, o * k * 0.2); }
  if (kind === 'くま') { for (const o of [-1, 1]) g.put('ball', hair, o * 0.105 * s, y + 0.13 * s, z, 0.11 * s, 0.11 * s, 0.07 * s).put('ball', '#e7c7a3', o * 0.105 * s, y + 0.13 * s, z + 0.025 * s, 0.06 * s, 0.06 * s, 0.04 * s); g.put('ball', '#f0d9bd', 0, y - 0.045 * s, z + 0.105 * s, 0.12 * s, 0.09 * s, 0.07 * s).put('ball', '#3a2a22', 0, y - 0.025 * s, z + 0.14 * s, 0.045 * s, 0.032 * s, 0.03 * s); }
  if (kind === 'うさぎ') for (const o of [-1, 1]) g.put('ball', hair, o * 0.065 * s, y + 0.22 * s, z, 0.075 * s, 0.25 * s, 0.05 * s, 0, 0, -o * 0.14).put('ball', '#f7b3c2', o * 0.065 * s, y + 0.22 * s, z + 0.018 * s, 0.04 * s, 0.18 * s, 0.03 * s, 0, 0, -o * 0.14);
  if (kind === 'ペンギン') g.put('ball', hair, 0, y + 0.07 * s, z + 0.06 * s, 0.08 * s, 0.13 * s, 0.16 * s).put('cone', '#f3a712', 0, y - 0.03 * s, z + 0.16 * s, 0.1 * s, 0.1 * s, 0.05 * s, 0, Math.PI / 2);
  if (kind === '麦わらの人') g.put('tube', '#f0d58a', 0, y + 0.09 * s, z, 0.42 * s, 0.022 * s, 0.42 * s).put('ball', '#f0d58a', 0, y + 0.1 * s, z, 0.25 * s, 0.18 * s, 0.25 * s).put('tube', c, 0, y + 0.115 * s, z, 0.252 * s, 0.03 * s, 0.252 * s);
}
const arms = (g, c, skin, y, w) => { for (const o of [-1, 1]) g.box(c, o * w, y, 0, 0.055, 0.2, 0.055, 0, 0, -o * 0.55).put('ball', skin, o * (w + 0.06), y + 0.11, 0, 0.07, 0.07, 0.07); };
const DRAW = {
  はこ(g) { g.stand('#e4572e', 0, 0, 0, 0.4, 0.34, 0.36); g.stand('#ffd34d', 0, 0, 0, 0.08, 0.345, 0.365); g.stand('#ffd34d', 0, 0, 0, 0.405, 0.345, 0.08); for (const o of [-1, 1]) g.put('ball', '#ffd34d', o * 0.07, 0.38, 0, 0.14, 0.09, 0.07, 0, 0, o * 0.5); },
  かぼちゃ(g) { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.put('ball', i % 2 ? '#f08a24' : '#e57a14', Math.cos(a) * 0.09, 0.17, Math.sin(a) * 0.09, 0.27, 0.33, 0.27); } g.put('post', '#4d8f43', 0, 0.37, 0, 0.06, 0.12, 0.06, 0, 0, 0.2).put('ball', '#5da14b', 0.07, 0.35, 0.04, 0.14, 0.03, 0.09); },
  ひつじ(g) { for (const x of [-0.11, 0.11]) for (const z of [-0.07, 0.07]) g.put('post', '#4a403a', x, 0.06, z, 0.05, 0.13, 0.05); for (const [x, y, z, s] of [[0, 0.24, 0, 0.3], [-0.13, 0.25, 0, 0.22], [0.13, 0.25, 0, 0.22], [0, 0.32, -0.02, 0.24], [0, 0.22, 0.08, 0.22]]) g.put('rock', '#fbf8f0', x, y, z, s * 1.15, s, s); g.put('ball', '#5a4c44', 0, 0.29, 0.2, 0.17, 0.2, 0.14).put('rock', '#fbf8f0', 0, 0.39, 0.17, 0.17, 0.1, 0.13); for (const o of [-1, 1]) g.put('ball', '#ffffff', o * 0.04, 0.31, 0.265, 0.04, 0.05, 0.02).put('ball', '#222222', o * 0.04, 0.31, 0.275, 0.022, 0.03, 0.02).put('ball', '#5a4c44', o * 0.12, 0.31, 0.17, 0.1, 0.05, 0.05, 0, 0, -o * 0.4); },
};
Object.assign(DRAW, {
  りんご(g) { g.put('tube', '#b98349', 0, 0.11, 0, 0.42, 0.2, 0.36).put('tube', '#d9a566', 0, 0.2, 0, 0.45, 0.05, 0.39); [[-0.1, 0.25, 0.05], [0.1, 0.25, 0.06], [0, 0.26, -0.08], [0, 0.34, 0.02]].forEach(([x, y, z], i) => g.put('ball', i === 2 ? '#8fc04a' : '#e0393e', x, y, z, 0.19, 0.18, 0.19).box('#5a3d28', x, y + 0.1, z, 0.015, 0.05, 0.015)); },
  ケーキ(g) { g.put('tube', '#ffffff', 0, 0.02, 0, 0.48, 0.03, 0.42).put('tube', '#f6c453', 0, 0.11, 0, 0.38, 0.16, 0.34).put('tube', '#fff6ea', 0, 0.2, 0, 0.4, 0.06, 0.36).put('tube', '#f6a9b8', 0, 0.28, 0, 0.26, 0.12, 0.23).put('tube', '#fff6ea', 0, 0.34, 0, 0.28, 0.04, 0.25).put('ball', '#e0393e', 0, 0.4, 0, 0.1, 0.11, 0.1); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.put('ball', '#e0393e', Math.cos(a) * 0.165, 0.245, Math.sin(a) * 0.145, 0.06, 0.06, 0.06); } },
  たまご(g) { g.put('ball', '#9be0c8', 0, 0.23, 0, 0.36, 0.46, 0.36); for (const [x, y, z, w] of [[0.05, 0.3, 0.155, 0.1], [-0.1, 0.2, 0.14, 0.12], [0.11, 0.14, 0.12, 0.09], [-0.04, 0.38, 0.1, 0.08], [0.15, 0.27, 0.06, 0.1]]) g.put('ball', '#4fa98d', x, y, z, w, w, 0.06, Math.atan2(x, z)); g.put('tube', '#d9b36a', 0, 0.04, 0, 0.4, 0.08, 0.38); },
  にわとり(g) { for (const o of [-1, 1]) g.box('#f3a712', o * 0.06, 0.05, 0, 0.025, 0.1, 0.025).box('#f3a712', o * 0.06, 0.01, 0.03, 0.07, 0.02, 0.1); g.put('ball', '#ffffff', 0, 0.21, -0.02, 0.3, 0.27, 0.36).put('ball', '#ffffff', 0, 0.38, 0.09, 0.19, 0.22, 0.19).put('cone', '#f3a712', 0, 0.38, 0.21, 0.07, 0.09, 0.05, 0, Math.PI / 2).put('ball', '#e0393e', 0, 0.3, 0.17, 0.05, 0.07, 0.04); for (const k of [-1, 0, 1]) g.put('ball', '#e0393e', 0, 0.49 - Math.abs(k) * 0.015, 0.09 + k * 0.05, 0.04, 0.08, 0.06); for (const o of [-1, 1]) g.put('ball', '#222222', o * 0.06, 0.41, 0.16, 0.03, 0.04, 0.03).put('ball', '#ece7dd', o * 0.15, 0.22, -0.03, 0.06, 0.16, 0.24); g.put('ball', '#ece7dd', 0, 0.31, -0.18, 0.12, 0.2, 0.12, 0, -0.5); },
});
const cache = {};
// stand=立っている姿、sit=窓から顔と手を出した姿（中心は頭）
export function rider(kind) {
  if (cache[kind]) return cache[kind]; const a = new Geo(), b = new Geo();
  if (typeOf(kind) === 'cargo') { DRAW[kind](a); const g = a.build(); return (cache[kind] = { stand: g, sit: g }); }
  const [c, skin] = LOOK[kind]; a.put('cone', c, 0, 0.22, 0, 0.36, 0.46, 0.34).put('ball', c, 0, 0.33, 0, 0.2, 0.2, 0.2); for (const o of [-1, 1]) a.box('#4a3b33', o * 0.06, 0.02, 0.03, 0.07, 0.05, 0.11); arms(a, c, skin, 0.38, 0.13); head(a, kind, 0.55, 1);
  head(b, kind, 0, 0.9); for (const o of [-1, 1]) b.put('ball', skin, o * 0.115, -0.1, 0.06, 0.07, 0.07, 0.07);
  return (cache[kind] = { stand: a.build(), sit: b.build() });
}
const three = (y, z) => [-0.27, 0, 0.27].map((x) => [x, y, z]);
// 車両ごとの席。数がそのまま定員になる
export const SEATS = { 客車: three(0.65, 0.27), 特急: three(0.65, 0.27), 二階建て: [...three(0.55, 0.27), ...three(0.88, 0.27)], 展望車: three(0.8, 0.25), 寝台車: three(0.59, 0.27), 荷台: three(0.43, 0), 平台: three(0.43, 0), くま号: three(0.63, 0.27), おしろ: three(0.62, 0.27), ケーキ号: three(0.62, 0.27), ふね: three(0.43, 0), 花車: three(0.43, 0) };
