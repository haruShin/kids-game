// 街の暮らし: 対向列車・車・歩く人・船・飛行機・鳥。どれも自分で動いていて、遊ぶ人のじゃまはしない
import * as THREE from 'three';
import { Geo } from './geo.js';
import { LEG, SPAN, PAIR, STREETS, mod, smooth, near, bend, rise, ground, person, shade, PROP } from './world-f.js';
import { makeCar } from './models.js';

const TAU = Math.PI * 2, pick = (a) => a[Math.floor(Math.random() * a.length)], V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- 形 ---------- */
function auto(kind, c) { // 車。+z が前
  const g = new Geo(), L = { car: 0.9, taxi: 0.9, truck: 1.25, bus: 1.7 }[kind], w = kind === 'bus' ? 0.56 : 0.5;
  if (kind === 'bus') { g.box(c, 0, 0.45, 0, w, 0.62, L).box('#ffffff', 0, 0.79, 0, w - 0.06, 0.07, L - 0.1).box('#ffffff', 0, 0.3, 0, w + 0.01, 0.07, L + 0.01); for (let i = 0; i < 4; i++) g.box('#ffe7a3', 0, 0.56, -0.57 + i * 0.36, w + 0.02, 0.22, 0.26); g.box('#bfe3f0', 0, 0.54, L / 2, w - 0.1, 0.3, 0.03); }
  else if (kind === 'truck') { g.box(c, 0, 0.36, 0.4, w, 0.46, 0.4).box('#bfe3f0', 0, 0.46, 0.5, w + 0.01, 0.16, 0.22).box('#f7f3e8', 0, 0.48, -0.2, w + 0.04, 0.66, 0.78).box(c, 0, 0.5, -0.2, w + 0.05, 0.12, 0.79); }
  else { g.box(c, 0, 0.25, 0, w, 0.24, L).box(shade(c, 1.15), 0, 0.47, -0.04, 0.42, 0.22, 0.5).box('#bfe3f0', 0, 0.48, -0.04, 0.44, 0.14, 0.4).box('#bfe3f0', 0, 0.48, -0.04, 0.34, 0.14, 0.52); if (kind === 'taxi') g.box('#ffe27a', 0, 0.62, -0.04, 0.2, 0.09, 0.12).box('#2b2b2b', 0, 0.3, 0, w + 0.01, 0.05, L - 0.1); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.put('tube', '#2b2b2b', x * (w / 2 - 0.01), 0.12, z * (L / 2 - 0.18), 0.24, 0.1, 0.24, 0, 0, Math.PI / 2);
  for (const x of [-1, 1]) g.box('#fff3b0', x * 0.16, 0.28, L / 2 + 0.01, 0.1, 0.08, 0.02).box('#d64933', x * 0.16, 0.28, -L / 2 - 0.01, 0.1, 0.08, 0.02); const m = g.mesh(); m.userData.len = L; return m;
}
function dog(c) { const g = new Geo(); g.box(c, 0, 0.16, 0, 0.12, 0.12, 0.28).box(c, 0, 0.26, 0.17, 0.12, 0.13, 0.14).box('#4a3426', 0, 0.24, 0.25, 0.05, 0.05, 0.04).box(c, 0, 0.25, -0.17, 0.04, 0.14, 0.04, 0, -0.5); for (const x of [-1, 1]) { g.box('#4a3426', x * 0.07, 0.29, 0.15, 0.03, 0.1, 0.07); for (const z of [-1, 1]) g.box(c, x * 0.04, 0.06, z * 0.1, 0.035, 0.12, 0.035); } return g.mesh(); }
// 対向列車。-x が前。[先頭, 中ほど…, 最後]
const wheels = (g) => { for (const x of [-0.3, 0.3]) for (const z of [-0.17, 0.17]) g.put('tube', '#3a3f44', x, 0.22, z, 0.2, 0.06, 0.2, 0, Math.PI / 2); g.box('#4a5056', 0, 0.3, 0, 0.8, 0.08, 0.4).box('#4a5056', 0, 0.3, 0, 1, 0.05, 0.08); };
export function coach(body, line, end) { // 電車。end: -1=先頭 1=最後 0=中
  const g = new Geo(); wheels(g); g.box(body, 0, 0.68, 0, 0.94, 0.68, 0.62).box(line, 0, 0.46, 0, 0.945, 0.12, 0.63).box('#8b969c', 0, 1.05, 0, 0.9, 0.08, 0.54).box('#a9b3b8', 0.1, 1.12, 0, 0.36, 0.08, 0.34);
  for (const x of [-0.28, 0, 0.28]) g.box('#ffe7a3', x, 0.78, 0, 0.2, 0.24, 0.64); if (end) { const e = end * 0.47; g.box('#22313a', e, 0.82, 0, 0.03, 0.26, 0.5).box(line, e, 0.46, 0, 0.04, 0.16, 0.58); for (const z of [-0.2, 0.2]) g.box(end < 0 ? '#fff3b0' : '#d64933', e * 1.03, 0.5, z, 0.04, 0.09, 0.1); } return g.mesh();
}
export function swift(body, line, end) { // 鼻の長い、速そうな電車
  const g = new Geo(); wheels(g); if (!end) g.box(body, 0, 0.64, 0, 0.98, 0.58, 0.6); else { g.box(body, -end * 0.2, 0.64, 0, 0.58, 0.58, 0.6).put('ball', body, end * 0.1, 0.58, 0, 0.95, 0.66, 0.6).box('#22313a', end * 0.22, 0.79, 0, 0.24, 0.13, 0.36, 0, 0, -end * 0.5); for (const z of [-0.17, 0.17]) g.put('ball', end < 0 ? '#fff3b0' : '#d64933', end * 0.47, 0.5, z, 0.1, 0.08, 0.12); }
  g.box(line, -end * 0.17, 0.5, 0, end ? 0.66 : 0.985, 0.09, 0.61).put('half', body, -end * 0.2, 0.93, 0, 0.24, end ? 0.56 : 0.98, 0.6, 0, 0, Math.PI / 2); for (let i = 0; i < (end ? 2 : 4); i++) g.box('#ffe7a3', (end ? -end * (0.14 + i * 0.22) : -0.33 + i * 0.22), 0.74, 0, 0.13, 0.15, 0.615); return g.mesh();
}
function diesel(c) { const g = new Geo(); wheels(g); g.box(c, 0.16, 0.6, 0, 0.66, 0.5, 0.5).box(c, -0.28, 0.72, 0, 0.36, 0.74, 0.62).box('#22313a', -0.47, 0.88, 0, 0.03, 0.24, 0.5).box('#ffe7a3', -0.28, 0.88, 0, 0.2, 0.2, 0.64).box('#fffaf0', 0, 0.46, 0, 0.99, 0.08, 0.63).box('#4b5a63', 0.3, 0.9, 0, 0.14, 0.16, 0.14); for (const z of [-0.2, 0.2]) g.box('#fff3b0', -0.48, 0.5, z, 0.04, 0.1, 0.1); return g.mesh(); }
function load(c) { const g = new Geo(); wheels(g); g.box('#6b5a4a', 0, 0.38, 0, 0.96, 0.08, 0.56).box(c, 0, 0.72, 0, 0.88, 0.58, 0.54); for (let i = 0; i < 6; i++) g.box(shade(c, 0.82), -0.36 + i * 0.145, 0.72, 0, 0.04, 0.5, 0.56); return g.mesh(); }
export const TRAINS = [
  () => [-1, 0, 0, 0, 1].map((e) => coach('#f4f1e6', '#e07a2f', e)), () => [-1, 0, 0, 1].map((e) => coach('#dfe9ec', '#3f9a6b', e)),
  () => [-1, 0, 0, 0, 0, 1].map((e) => swift('#ffffff', '#2e6fb0', e)), () => [-1, 0, 0, 0, 1].map((e) => swift('#e24a4a', '#ffffff', e)),
  () => [diesel('#d0523d'), load('#2e86ab'), load('#f3a712'), makeCar('石炭', '#8e5ea2'), load('#3f9a6b'), makeCar('タンク', '#e07a2f')],
];
export function planeShape(c) { // +x が前
  const o = new THREE.Group(), g = new Geo(); g.put('ball', c, 0.1, 0, 0, 1.7, 0.5, 0.46).put('cone', c, -0.85, 0.04, 0, 0.36, 0.9, 0.3, 0, 0, Math.PI / 2).box('#ffffff', 0.2, 0.3, 0, 0.5, 0.05, 2.7).box('#ffffff', 0.2, -0.12, 0, 0.5, 0.05, 2.5).box('#ffffff', -1.15, 0.05, 0, 0.3, 0.04, 0.95).box('#ffffff', -1.18, 0.25, 0, 0.3, 0.42, 0.05).put('ball', '#bfe3f0', 0.02, 0.24, 0, 0.44, 0.3, 0.28);
  for (const z of [-0.95, 0.95]) g.box('#8a6a4a', 0.2, 0.09, z, 0.05, 0.4, 0.05).box(c, 0.2, 0.33, z * 1.15, 0.5, 0.02, 0.34); for (const z of [-0.26, 0.26]) g.put('tube', '#2b2b2b', 0.35, -0.38, z, 0.2, 0.07, 0.2, 0, Math.PI / 2).box('#8a6a4a', 0.35, -0.25, z, 0.05, 0.24, 0.05);
  const p = new Geo(); p.box('#5a4634', 0, 0, 0, 0.04, 1.1, 0.1).put('ball', '#ffd34d', 0.04, 0, 0, 0.16, 0.16, 0.16); const prop = p.mesh(); prop.position.x = 0.98; o.add(g.mesh(), prop); o.prop = prop; return o;
}
export function birdShape(c) { // 羽は、V字を上下につぶして羽ばたく
  const b = new Geo(), w = new Geo(), o = new THREE.Group(); b.put('ball', c, 0, 0, 0, 0.44, 0.15, 0.15).put('ball', c, 0.22, 0.05, 0, 0.14, 0.13, 0.13).put('cone', '#f2a33a', 0.33, 0.04, 0, 0.05, 0.12, 0.05, 0, 0, -Math.PI / 2).box(c, -0.26, 0.01, 0, 0.14, 0.02, 0.12);
  for (const e of [-1, 1]) for (const k of [1, 0]) { const a = [0.1, 0, 0], d = [0, 0.24, e * 0.62], q = [-0.1, 0, 0]; k ? w.quad(c, a, d, q, q) : w.quad(c, a, q, d, d); } const m = w.mesh(); o.add(b.mesh(), m); o.wing = m; return o;
}
function ferry() { const g = new Geo(); g.box('#ffffff', 0, 0.25, 0, 3.4, 0.5, 1).box('#2e6fb0', 0, 0.06, 0, 3.42, 0.2, 1.02).put('cone', '#ffffff', 1.95, 0.25, 0, 0.72, 1, 1, 0, 0, -Math.PI / 2).box('#f7f3e8', -0.2, 0.74, 0, 2.3, 0.5, 0.78).box('#ffffff', 0.1, 1.15, 0, 1.3, 0.34, 0.66).put('tube', '#e4572e', -0.5, 1.55, 0, 0.36, 0.6, 0.36).put('tube', '#ffffff', -0.5, 1.6, 0, 0.37, 0.12, 0.37); for (let i = 0; i < 6; i++) g.box('#ffe7a3', -1.1 + i * 0.36, 0.78, 0, 0.2, 0.2, 0.8); return g.mesh(); }
function sail(r) { const g = new Geo(); PROP.boat.put(g, 0, 0, 0, r); const m = g.mesh(); m.geometry.translate(0, 0.45, 0); return m; }

/* ---------- 車の通る道すじ。1周の輪になっていて、左側を走る。道どうしは交わらない ---------- */
function lane({ a, b, t, z }) {
  const p = [], k = 0.42, line = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.3); for (let i = 0; i < n; i++) p.push([x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n]); }, turn = (f) => { for (let i = 0; i < 12; i++) p.push(f((i / 12) * Math.PI)); }, bulge = (q) => k * (1 + 1.1 * Math.sin(q)), F = 15;
  line(t - k, F, t - k, z + k + 0.5); for (let i = 0; i < 6; i++) { const q = (i / 6) * Math.PI / 2; p.push([t - k - 0.5 + 0.5 * Math.cos(q), z + k + 0.5 - 0.5 * Math.sin(q)]); }
  line(t - k - 0.5, z + k, a, z + k); turn((q) => [a - Math.sin(q) * 0.85, z + Math.cos(q) * bulge(q)]); line(a, z - k, b, z - k); turn((q) => [b + Math.sin(q) * 0.85, z - Math.cos(q) * bulge(q)]);
  line(b, z + k, t + k + 0.5, z + k); for (let i = 0; i < 6; i++) { const q = (i / 6) * Math.PI / 2; p.push([t + k + 0.5 - 0.5 * Math.sin(q), z + k + 0.5 - 0.5 * Math.cos(q)]); } line(t + k, z + k + 0.5, t + k, F); turn((q) => [t + Math.cos(q) * bulge(q), F + Math.sin(q) * 0.85]);
  const s = [0]; for (let i = 1; i <= p.length; i++) { const q = p[i % p.length], o = p[i - 1]; s.push(s[i - 1] + Math.hypot(q[0] - o[0], q[1] - o[1])); } const len = s[p.length], c = bend(t);
  const at = (u) => { u = mod(u, len); let i = 0, j = p.length; while (j - i > 1) { const m = (i + j) >> 1; if (s[m] <= u) i = m; else j = m; } const q = p[i], o = p[(i + 1) % p.length], f = (u - s[i]) / (s[i + 1] - s[i]); return [q[0] + (o[0] - q[0]) * f, q[1] + (o[1] - q[1]) * f]; };
  const up = F - (c + 1.85); let back = 0; for (let i = 0; i < p.length; i++) if (p[i][0] > t && p[i][1] >= c - PAIR - 1.85 && p[i][1] < F && i > p.length / 2) { back = s[i]; break; }
  return { at, len, stops: [[up, up + PAIR + 3.7], [back, back + PAIR + 3.7]] }; // stops=[止まる所, 渡り終わる所]
}
const roadY = (x, z, c) => ground(x, z) + 0.05 + (Math.min(Math.abs(z - c), Math.abs(z - c + PAIR)) < 0.9 ? 0.09 : 0);

export function createLife(scene, gates) {
  /* --- 対向列車 --- */
  const side = (x, r) => V3(x, rise(x, r), bend(x, r) - PAIR), X = V3(), Y = V3(), Z = V3(), M = new THREE.Matrix4(), made = []; let on = null, wait = 4, bag = [];
  const routeOf = (x) => on.ways[Math.floor(x / LEG)] ?? 1, ride = (x) => side(x, routeOf(x));
  const pace = (x) => { const a = ride(x - 0.1), b = ride(x + 0.1); return a.distanceTo(b) / 0.2; }; // 曲がりや坂の分、xの進みは遅くなる
  function seat(o, x) { const a = ride(x + 0.24), b = ride(x - 0.24); X.subVectors(a, b).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); o.position.addVectors(a, b).multiplyScalar(0.5); }
  function send(p) { if (!bag.length) bag = TRAINS.map((_, i) => ({ i, o: Math.random() })).sort((a, b) => a.o - b.o).map((q) => q.i); const i = bag.shift(); made[i] ??= TRAINS[i]().map((m) => { scene.add(m); return m; }); made[i].forEach((m) => { m.visible = true; }); on = { cars: made[i], x: p.x + 40, v: 5.4, ways: { ...p.ways }, horn: false, met: false }; }
  const gone = () => { on?.cars.forEach((m) => { m.visible = false; }); on = null; };
  function rails(dt, p, say) {
    if (!on) { if (p.hold) return; wait -= dt; if (wait <= 0) send(p); return; }
    on.x -= (on.v * dt) / pace(on.x); let x = on.x; for (const m of on.cars) { seat(m, x + 0.5); x += 1.04 / pace(x + 0.5); } on.tail = x;
    if (!on.horn && on.x - p.x < 15) { on.horn = true; say('horn'); } if (!on.met && on.x < p.x + 1) { on.met = true; say('pass'); }
    if (on.tail < p.x - 34 || on.x < p.x - 75) { gone(); wait = p.riding ? 5 + Math.random() * 5 : 14 + Math.random() * 10; }
  }
  /* --- 車 --- */
  const HUE = ['#4d7ab5', '#e8a33d', '#d1495b', '#3f9a6b', '#f4f1e6', '#8e5ea2'], roads = STREETS.map((st, k) => { const l = lane(st), n = k ? 7 : 9; return { ...l, st, c: bend(st.t), gate: gates.find((g) => g.x === st.t), cars: Array.from({ length: n }, (_, i) => { const kind = ['car', 'bus', 'car', 'taxi', 'truck', 'car', 'car', 'truck', 'taxi'][(i + k * 3) % 9], m = auto(kind, kind === 'taxi' ? '#f6c945' : kind === 'bus' ? (k ? '#2e9a8f' : '#d0523d') : HUE[(i * 5 + k) % 6]); scene.add(m); return { m, s: (l.len * i) / n, v: 2, top: 1.9 + ((i * 7) % 5) * 0.12 }; }) }; });
  function drive(dt, x) {
    for (const r of roads) {
      const n = r.cars.length, shut = r.gate.down > 0.03 || r.gate.shut; r.cars.forEach((c, i) => {
        const q = r.cars[(i + 1) % n], gap = mod(q.s - c.s, r.len) - (q.m.userData.len + c.m.userData.len) / 2; let v = Math.min(c.top, Math.max(0, (gap - 0.35) * 1.6)); // 前の車との間をあける
        for (const [stop, end] of r.stops) { const d = stop - c.m.userData.len / 2 + 0.45 - c.s; if (d > -0.05 && d < 5 && shut) v = Math.min(v, Math.max(0, d) * 1.5); else if (c.s > stop && c.s < end) v = Math.min(c.top * 1.7, Math.max(0, (gap - 0.35) * 2)); }
        c.v += Math.max(-7 * dt, Math.min(2.4 * dt, v - c.v)); c.s = mod(c.s + Math.max(0, c.v) * dt, r.len);
        const h = c.m.userData.len * 0.32, [x1, z1] = r.at(c.s + h), [x0, z0] = r.at(c.s - h), X0 = near(r.st.t, x) - r.st.t, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; c.m.visible = Math.abs(mx + X0 - x) < 32 && mz < 11; if (!c.m.visible) return;
        const y1 = roadY(x1, z1, r.c), y0 = roadY(x0, z0, r.c); c.m.position.set(mx + X0, (y0 + y1) / 2, mz); c.m.rotation.set(-Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0)), Math.atan2(x1 - x0, z1 - z0), 0, 'YXZ');
      });
    }
  }
  /* --- 歩く人。道のはしを行ったり来たりする --- */
  const walks = [], walk = (a, b, z, n, seed) => { for (let i = 0; i < n; i++) { const f = ((i + 0.5) / n + seed) % 1, m = person(((i * 0.37 + seed * 3.1) % 1)); scene.add(m); const o = { a, b, z: z + ((i * 7) % 3) * 0.1 - 0.1, f: f * 2, v: 0.42 + ((i * 5) % 4) * 0.07, m, r: i * 1.7 }; if (i % 3 === 1) { o.dog = dog(i % 2 ? '#c98d4f' : '#f4f1e6'); scene.add(o.dog); } walks.push(o); } };
  for (const s of STREETS) { walk(s.a + 1, s.b - 1, s.z - 1.02, 6, 0.1); walk(s.a + 1, s.t - 1.9, s.z + 1.02, 5, 0.6); } walk(42.5, 50.5, -3.6, 4, 0.3);
  function stroll(dt, x, clock) {
    for (const w of walks) {
      w.f = (w.f + (w.v * dt) / (w.b - w.a)) % 2; const back = w.f > 1, px = w.a + (back ? 2 - w.f : w.f) * (w.b - w.a), wx = near(px, x), seen = Math.abs(wx - x) < 24; w.m.visible = seen; if (w.dog) w.dog.visible = seen; if (!seen) continue;
      const u = clock * w.v * 15 + w.r, e = back ? -1 : 1; w.m.position.set(wx, ground(px, w.z) + 0.08 + Math.abs(Math.sin(u)) * 0.05, w.z); w.m.rotation.set(0, (e * Math.PI) / 2, Math.sin(u) * 0.1, 'YXZ'); if (w.dog) { const d = px + e * 0.42; w.dog.position.set(wx + e * 0.42, ground(d, w.z + 0.14) + 0.08 + Math.abs(Math.sin(u * 1.5)) * 0.04, w.z + 0.14); w.dog.rotation.y = (e * Math.PI) / 2; }
    }
  }
  /* --- 船 --- */
  const sea = LEG * 2, fleet = [[ferry(), -18.6, 1.0, 0.1], [sail(0.9), -16.9, 0.55, 0.5], [sail(0.2), -21.4, 0.6, 0.85], [sail(0.7), -23.4, 0.7, 0.3], [ferry(), -25.4, 1.2, 1.3], [sail(0.1), -21.4, 0.6, 1.85]].map(([m, z, v, f]) => { scene.add(m); return { m, z, v, f, yaw: 0 }; });
  function float(dt, x, clock) { const a = sea - 6, b = sea + 46; for (const s of fleet) { s.f = (s.f + (s.v * dt) / (b - a)) % 2; const back = s.f > 1, px = a + (back ? 2 - s.f : s.f) * (b - a), wx = near(px, x), to = back ? Math.PI : 0; s.yaw += (to - s.yaw) * Math.min(1, dt * 0.8); s.m.visible = Math.abs(wx - x) < 42; s.m.position.set(wx, -0.46 + Math.sin(clock * 1.4 + s.z) * 0.05, s.z); s.m.rotation.set(Math.sin(clock * 1.1 + s.z) * 0.04, s.yaw, Math.sin(clock * 0.9 + s.z * 2) * 0.03); } }
  /* --- 空。見下ろすカメラなので、画面の上の方に入る高さを毎回求めて飛ぶ --- */
  const ray = V3(), planes = ['#e4572e', '#f3a712'].map((c) => { const o = planeShape(c); o.visible = false; scene.add(o); return o; }), flock = Array.from({ length: 5 }, (_, i) => { const o = birdShape(i % 2 ? '#ffffff' : '#f4f6f8'); o.visible = false; scene.add(o); return o; }); let fly = null, flyIn = 3, turn = 0;
  const clear = (x, r) => { const u = mod(x, SPAN), v = mod(x + LEG / 2, LEG) - LEG / 2; let h = rise(x, r) + 2.5; h += 2.4 * (1 - smooth(6, 10, Math.abs(v + 2))); if (!r) for (const c of [38, LEG * 2 + 44]) h = Math.max(h, 5.9 * (1 - smooth(5, 10, Math.abs(u - c)))); return h; }; // 駅の屋根と、トンネルの山をこえる
  function air(dt, clock, p, camera) {
    if (!fly) { flyIn -= dt; if (flyIn > 0 || p.still) return; const bird = turn++ % 2 === 1, e = Math.random() < 0.5 ? -1 : 1; fly = { bird, e, x: p.x - e * 24, y: null, z: null, v: (bird ? 3 : 5.5) * e + (p.v ?? 0), t: 0, o: bird ? null : planes[(turn >> 1) % 2] }; if (!bird) p.say('plane'); }
    fly.t += dt; fly.x += fly.v * dt; const z = bend(fly.x, p.way) - (fly.bird ? 2.2 : 3.4); ray.set(0, fly.bird ? 0.6 : 0.72, 0.5).unproject(camera).sub(camera.position); const k = (z - camera.position.z) / ray.z, y = Math.max(clear(fly.x, p.way), k > 0 ? Math.min(12, camera.position.y + ray.y * k) : 4), s = fly.y === null ? 1 : Math.min(1, dt * 1.3); const y0 = fly.y ?? y; fly.y = y0 + (y - y0) * s; fly.z = (fly.z ?? z) + (z - (fly.z ?? z)) * s;
    if (fly.bird) flock.forEach((o, i) => { const row = Math.ceil(i / 2), q = i % 2 ? 1 : -1; o.visible = true; o.position.set(fly.x - fly.e * row * 0.75, fly.y + Math.sin(clock * 2 + i) * 0.08, fly.z + q * row * 0.55); o.rotation.y = fly.e > 0 ? 0 : Math.PI; o.scale.setScalar(1.35); o.wing.scale.y = Math.sin(clock * 9 + i * 0.8) * 1.3 + 0.2; });
    else { const o = fly.o; o.visible = true; o.position.set(fly.x, fly.y + Math.sin(clock * 1.5) * 0.12, fly.z); o.rotation.set(Math.sin(clock * 1.1) * 0.12, fly.e > 0 ? 0 : Math.PI, Math.sin(clock * 1.5 + 1) * 0.05, 'YXZ'); o.prop.rotation.x = clock * 40; }
    if (Math.abs(fly.x - p.x) > 30 && fly.t > 2 || fly.t > 30) { flock.forEach((o) => { o.visible = false; }); planes.forEach((o) => { o.visible = false; }); fly = null; flyIn = 3 + Math.random() * 4; }
  }
  return {
    soon(s) { wait = Math.min(wait, s); }, clear: () => { gone(); wait = 6; }, get train() { return on; }, get fly() { return fly; }, roads, walks, fleet, seat: side,
    trainNear: (x, r) => !!on && routeOf(x) === r && on.x < x + 13 && on.tail > x - 1, // 踏切を閉める合図
    // p: 遊んでいる列車 { x, way, ways:[道], riding, hold=いまは対向列車を出さない, still=空も休み, v, say(音) }
    update(dt, clock, camX, p, camera) { rails(dt, p, p.say); drive(dt, camX); stroll(dt, camX, clock); float(dt, camX, clock); air(dt, clock, p, camera); },
  };
}
