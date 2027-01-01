// 道中の出来事に出てくる物。線路の上に置くので、足元がy=0、線路の向きがx
import { Geo } from './geo.js';
import { rider } from './riders.js';

function cow() {
  const g = new Geo(); for (const x of [-0.24, 0.24]) for (const z of [-0.13, 0.13]) g.stand('#f4efe6', x, 0, z, 0.1, 0.3, 0.1).stand('#5a4a42', x, 0, z, 0.11, 0.07, 0.11);
  g.put('ball', '#fffdf7', 0, 0.48, 0, 0.84, 0.48, 0.48); for (const [x, y, z, s] of [[-0.18, 0.56, 0.17, 0.26], [0.14, 0.44, 0.2, 0.2], [-0.05, 0.66, -0.08, 0.28], [0.2, 0.58, -0.17, 0.24]]) g.put('ball', '#3c3532', x, y, z, s, s * 0.8, s * 0.55);
  g.put('ball', '#fffdf7', 0.44, 0.68, 0, 0.34, 0.36, 0.34).put('ball', '#f4b4ae', 0.58, 0.6, 0, 0.2, 0.19, 0.28).put('ball', '#3c3532', 0.4, 0.78, 0.1, 0.2, 0.18, 0.16);
  for (const o of [-1, 1]) g.put('ball', '#222222', 0.58, 0.75, o * 0.1, 0.05, 0.07, 0.05).put('ball', '#c98a84', 0.67, 0.61, o * 0.06, 0.03, 0.04, 0.03).put('ball', '#3c3532', 0.4, 0.76, o * 0.21, 0.08, 0.1, 0.16).put('cone', '#e9dcb8', 0.4, 0.89, o * 0.09, 0.07, 0.14, 0.07);
  return g.box('#f4efe6', -0.45, 0.48, 0, 0.04, 0.34, 0.04, 0, 0, -0.25).put('ball', '#3c3532', -0.5, 0.32, 0, 0.09, 0.12, 0.09).build();
}
function log() { // 線路をふさぐ倒れた木。根元が奥、葉が手前
  const g = new Geo(); g.tubeZ('#8a5a3b', 0, 0.3, -0.25, 2, 0.3).tubeZ('#e6c08a', 0, 0.3, -1.26, 0.02, 0.27).tubeZ('#c4935a', 0, 0.3, -1.275, 0.02, 0.13);
  for (const [x, y, z, s, c] of [[0, 0.44, 0.95, 0.95, '#58ad4c'], [0.34, 0.34, 0.7, 0.62, '#4b9a44'], [-0.32, 0.36, 0.75, 0.62, '#7cc257'], [0.05, 0.78, 0.8, 0.55, '#6bbd55'], [0.1, 0.34, 1.35, 0.6, '#4b9a44']]) g.put('rock', c, x, y, z, s, s * 0.85, s, z * 5);
  return g.put('post', '#7a4e33', 0.16, 0.5, -0.5, 0.09, 0.4, 0.09, 0, 0, -0.7).build();
}
const boulder = (c, d) => () => { const g = new Geo(); return g.put('rock', c, 0, 0.27, 0, 0.66, 0.58, 0.6, 0.4).put('rock', d, 0.16, 0.2, 0.14, 0.38, 0.38, 0.38, 1.3).build(); };
const DRAW = { うし: cow, 木: log, 岩: boulder('#a3a49c', '#8f9089'), 雪玉: boulder('#ffffff', '#e3eef5'), ひつじ: () => rider('ひつじ').stand, にわとり: () => rider('にわとり').stand };
const cache = {}; export const jamShape = (kind) => (cache[kind] ??= DRAW[kind]());

// 「汽笛を鳴らすと、くじらが跳ぶ」と伝える標識。左に汽笛、右に跳ぶくじら。上の信号は、別に色を変える
export function whaleSign(whale) {
  const g = new Geo(), Y = 1.95; for (const o of [-0.95, 0.95]) g.stand('#ffffff', o, -0.6, 0, 0.1, 2.2, 0.1);
  g.box('#2f6fb0', 0, Y, 0, 2.7, 1.25, 0.1).box('#ffffff', 0, Y, 0.03, 2.5, 1.06, 0.1).box('#bfe6f5', 0.55, Y - 0.34, 0.06, 1.3, 0.34, 0.09);
  g.box('#e39a12', -1.02, Y, 0.1, 0.16, 0.2, 0.08); g.put('prism', '#e39a12', -0.78, Y, 0.1, 0.08, 0.42, 0.56, Math.PI / 2, 0, Math.PI / 2); // ラッパ
  for (const [x, h] of [[-0.44, 0.2], [-0.32, 0.36], [-0.2, 0.52]]) g.box('#e39a12', x, Y, 0.1, 0.05, h, 0.06); // 音の波
  const w = new Geo(); whale(w, 0.33); const a = 0.45, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < w.p.length; i += 3) { const [x, y, z] = [w.p[i], w.p[i + 1], w.p[i + 2]], [u, v, n] = [w.n[i], w.n[i + 1], w.n[i + 2]]; g.p.push(0.62 + x * c - y * s, Y + 0.12 + x * s + y * c, 0.14 + z * 0.35); g.n.push(u * c - v * s, u * s + v * c, n); g.c.push(w.c[i], w.c[i + 1], w.c[i + 2]); }
  return g.stand('#3a444b', 0, Y + 0.62, 0, 1.15, 0.56, 0.2).build();
}
