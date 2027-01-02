// 立体の夜の町と貨車。長さの単位は、荷台の1マス。荷物の正面は z=0 の面にそろえ、2Dの画面のマス目とぴったり重ねる
import * as THREE from 'three';
import { Geo, GLOW } from './geo.js';

const DEEP = 1.5, AHEAD = 96, BLOCK = 12, GROUND = -1.05, FAR = '#1c2450';
const TINT = { barrel: '#b5713c', safe: '#8d94b8', crate: '#d3a463', fridge: '#cfe3ea', glass: '#7fd4e8', bike: '#e0705c', steel: '#7f88ac', piano: '#7b6bb5', cotton: '#f1e8d6', sofa: '#5fa67a' };
let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// 荷物。マスの並び at の真ん中を原点にして作る。形はマス目どおり、絵は正面だけ
function cargo(id, at) {
  const g = new Geo(), t = TINT[id], W = Math.max(...at.map((p) => p[0])) + 1, H = Math.max(...at.map((p) => p[1])) + 1, has = (x, y) => at.some((p) => p[0] === x && p[1] === y), z = -DEEP / 2, e = 0.03;
  const X = (x) => x - W / 2, Y = (y) => y - H / 2;
  if (id !== 'barrel') for (const [x, y] of at) { const l = has(x - 1, y) ? 0 : e, r = has(x + 1, y) ? 0 : e, d = has(x, y - 1) ? 0 : e, u = has(x, y + 1) ? 0 : e; g.box(t, X(x) + (1 + l - r) / 2, Y(y) + (1 + d - u) / 2, z, 1 - l - r, 1 - d - u, DEEP); }
  const face = (c, x, y, w, h, rz = 0, up = 0.02) => g.box(c, X(x), Y(y), up / 2, w, h, up, 0, 0, rz), disc = (c, x, y, d, up = 0.03) => g.tubeZ(c, X(x), Y(y), up / 2, up, d);
  if (id === 'barrel') { g.tubeZ(t, 0, 0, z, DEEP, 0.94); for (const q of [-0.1, -0.75, -1.4]) g.tubeZ('#4a4f63', 0, 0, q, 0.1, 0.97); disc('#8a5228', 0.5, 0.5, 0.8); for (const q of [-0.2, 0, 0.2]) face('#6e3f1c', 0.5 + q, 0.5, 0.03, 0.66, 0, 0.04); }
  if (id === 'safe') { face('#6f769c', 0.5, 0.5, 0.78, 0.78); disc('#e6c46a', 0.5, 0.52, 0.4, 0.06); disc('#5b4a1c', 0.5, 0.52, 0.2, 0.08); face('#e6c46a', 0.5, 0.52, 0.5, 0.06, 0.6, 0.07); }
  if (id === 'crate') { for (const y of [0.09, 0.91]) face('#a87a3e', 1, y, 1.94, 0.13); for (const x of [0.09, 1, 1.91]) face('#a87a3e', x, 0.5, 0.13, 0.9); face('#bd8c4c', 0.55, 0.5, 0.95, 0.09, 0.7); face('#bd8c4c', 1.45, 0.5, 0.95, 0.09, -0.7); }
  if (id === 'fridge') { face('#8fa9b5', 0.5, 1.25, 0.94, 0.04); face('#6d8793', 0.2, 1.55, 0.06, 0.4, 0, 0.07); face('#6d8793', 0.2, 0.8, 0.06, 0.5, 0, 0.07); }
  if (id === 'glass') { for (const y of [0.07, 0.93]) face('#8b6b4a', 1.5, y, 2.94, 0.1, 0, 0.05); for (const x of [0.07, 1.5, 2.93]) face('#8b6b4a', x, 0.5, 0.1, 0.9, 0, 0.05); for (const x of [0.6, 0.85, 2.2]) face('#e9fbff', x, 0.5, 0.06, 0.62, -0.5); }
  if (id === 'bike') { for (const x of [0.5, 1.5]) { disc('#3b2530', x, 0.48, 0.8); disc('#f3b2a4', x, 0.48, 0.6, 0.04); disc('#3b2530', x, 0.48, 0.14, 0.06); } face('#fff1e6', 1, 0.52, 1, 0.07, 0, 0.06); face('#fff1e6', 0.5, 0.95, 0.07, 0.95, 0, 0.06); face('#3b2530', 0.5, 1.5, 0.55, 0.12, 0, 0.06); }
  if (id === 'steel') { for (const y of [0.12, 0.88]) face('#a5aecd', 2, y, 3.94, 0.16, 0, 0.1); face('#5c6486', 2, 0.5, 3.94, 0.5, 0, 0.01); for (let x = 0.4; x < 4; x += 0.8) disc('#c9cfe6', x, 0.5, 0.14, 0.05); }
  if (id === 'piano') { face('#5a4b8f', 1, 1.5, 1.7, 0.7); face('#ffffff', 1, 0.86, 1.76, 0.3, 0, 0.1); for (let i = 0; i < 9; i++) if (i % 4 !== 3) face('#1c1830', 0.28 + i * 0.18, 0.92, 0.09, 0.18, 0, 0.13); for (const x of [0.2, 1.8]) face('#4a3d78', x, 0.34, 0.16, 0.6); }
  if (id === 'cotton') { for (const x of [0.6, 1.4]) face('#c9a87a', x, 1, 0.1, 1.94); face('#c9a87a', 1, 1, 1.94, 0.1); for (const [x, y] of [[0.3, 0.45], [1.05, 1.5], [1.7, 0.5]]) disc('#ffffff', x, y, 0.34); }
  if (id === 'sofa') { face('#7cc397', 1.85, 0.62, 1.9, 0.5, 0, 0.08); face('#4c8a64', 1.9, 0.62, 0.05, 0.5, 0, 0.1); face('#7cc397', 0.5, 1.2, 0.66, 1.1, 0, 0.08); for (const x of [0.25, 2.75]) face('#3d2c22', x, 0.1, 0.2, 0.16, 0, 0.06); }
  return g.build();
}

// 町の1区画。side は線路のどちら側か
function block(side) {
  const g = new Geo(), walls = ['#2b3566', '#343a70', '#26305c', '#3d3568', '#2f4068'], lit = '#ffe9a0', dim = '#4a568c';
  for (let row = 0; row < 3; row++) for (let i = 0; i < 2; i++) {
    const w = 3 + rnd() * 1.8, d = 4 + rnd(), h = [2.2, 4.5, 8][row] + rnd() * [2, 3.5, 6][row], x = side * (6.6 + row * 6 + rnd() * 1.5), z = -BLOCK / 2 + 3 + i * 6, c = walls[Math.floor(rnd() * 5)];
    g.stand(c, x, GROUND, z, w, h, d); if (row === 0 && rnd() < 0.6) g.put('prism', ['#7a3d4c', '#4b5a8f', '#5d4a7c'][Math.floor(rnd() * 3)], x, GROUND + h + 0.6, z, w + 0.4, 1.2, d + 0.3); else g.box('#1d254a', x, GROUND + h + 0.1, z, w + 0.2, 0.2, d + 0.2);
    for (let y = 1; y < h - 0.6; y += 1.25) { for (let q = -w / 2 + 0.7; q < w / 2 - 0.3; q += 1) { const a = x + q, b = GROUND + y, f = z + d / 2 + 0.02; g.quad(rnd() < 0.42 ? lit : dim, [a - 0.25, b - 0.3, f], [a + 0.25, b - 0.3, f], [a + 0.25, b + 0.35, f], [a - 0.25, b + 0.35, f]); } for (const q of [-1.2, 0.4]) { const s = x - side * (w / 2 + 0.02), b = GROUND + y, p = z + q, k = side * 0.3; g.quad(rnd() < 0.5 ? lit : dim, [s, b - 0.3, p - k], [s, b - 0.3, p + k], [s, b + 0.35, p + k], [s, b + 0.35, p - k]); } }
  }
  const lx = side * 4.3; g.put('post', '#59628f', lx, GROUND + 1.6, 0, 0.12, 3.2, 0.12); g.box('#59628f', lx - side * 0.4, GROUND + 3.2, 0, 0.9, 0.08, 0.08); g.put('ball', lit, lx - side * 0.8, GROUND + 3.1, 0, 0.34, 0.26, 0.34); // 街灯
  for (const z of [-4, 3.5]) { const x = side * (4.6 + rnd()); g.put('post', '#4a3a3a', x, GROUND + 0.4, z, 0.16, 0.8, 0.16); g.put('rock', '#2f5a58', x, GROUND + 1.3, z, 1.3, 1.5, 1.3); }
  return g.build();
}

export function createScene(canvas, CARGO) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
  GLOW.value = 0.75; const mat = new Geo().mesh().material, shapes = {}, sprites = {}, one = (geo) => new THREE.Mesh(geo, mat);
  for (const id of Object.keys(CARGO)) shapes[id] = cargo(id, CARGO[id].at);
  const lights = (to) => { to.add(new THREE.HemisphereLight('#aebcff', '#3a3350', 1.5)); const a = new THREE.DirectionalLight('#ffe3bd', 2.1); a.position.set(-3, 6, 9); to.add(a); };
  { // 荷物の絵を先に1枚ずつ撮っておく。画面の下の置き場と、指で持っている間に使う
    const s = new THREE.Scene(), o = new THREE.OrthographicCamera(-2, 2, 1, -1, 0.1, 20), m = one(shapes.crate); lights(s); s.add(m); o.position.z = 8; r.setPixelRatio(1); r.setSize(640, 320, false); r.setClearColor(0, 0);
    for (const id of Object.keys(shapes)) { m.geometry = shapes[id]; r.render(s, o); const c = document.createElement('canvas'); c.width = 640; c.height = 320; c.getContext('2d').drawImage(r.domElement, 0, 0); sprites[id] = c; }
  }
  lights(scene); scene.fog = new THREE.Fog(FAR, 26, AHEAD);
  { const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 256); a.addColorStop(0, '#0b1030'); a.addColorStop(0.35, FAR); g.fillStyle = a; g.fillRect(0, 0, 2, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; }
  const plain = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
  const land = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshLambertMaterial({ color: '#232c50' })); land.rotation.x = -Math.PI / 2; land.position.set(0, GROUND - 0.06, -60); scene.add(land);
  { const p = []; for (let i = 0; i < 160; i++) p.push((rnd() - 0.5) * 190, 8 + rnd() * 60, -92); const s = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: '#dfe6ff', size: 1.6, sizeAttenuation: false, fog: false })); scene.add(s); const m = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), plain('#fff3cf', { fog: false })); m.position.set(13, 27, -91); scene.add(m); }

  // 線路と町。曲がるときは、遠い物ほど横へずらす
  const STEP = 3, ties = new Geo(), rails = []; for (const x of [-7.4, 0]) { for (const q of [-1, 1]) ties.box('#9aa3c9', x + q * 1.5, GROUND + 0.16, 0, 0.14, 0.14, STEP + 0.15); for (const z of [-1, 0, 1]) ties.box('#4b4152', x, GROUND + 0.04, z, 4, 0.12, 0.42); }
  const tie = ties.build(); for (let i = 0; i < 36; i++) { const m = one(tie); rails.push(m); scene.add(m); }
  const town = [], kinds = [-1, 1].map((s) => Array.from({ length: 4 }, () => block(s))); for (let i = 0; i < 10; i++) for (const s of [0, 1]) { const m = one(kinds[s][(i * 3 + s) % 4]); m.userData.i = i; town.push(m); scene.add(m); }

  // 前を走る車両と機関車
  const van = (c, roof) => { const g = new Geo(); g.box(c, 0, 1.1, 0, 4.4, 2.6, 4.6).box(roof, 0, 2.5, 0, 4.7, 0.24, 4.8).box('#171c38', 0, -0.35, 0, 3.8, 0.3, 4.6); for (const q of [-1, 1]) g.tubeX('#10142a', q * 1.5, -0.5, 1.4, 0.24, 0.9); return one(g.build()); };
  const ahead = [van('#3c4f86', '#2a3763'), van('#70465a', '#4d3043'), van('#3f5f6e', '#2c4450')]; ahead.forEach((m, i) => { m.userData.z = -6 - i * 5.4; scene.add(m); });
  const puffs = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), plain('#aab4dc', { transparent: true, opacity: 0.3, depthWrite: false })); m.userData.t = i / 8; scene.add(m); return m; });

  // 荷台。重さとカーブで傾く
  const body = new THREE.Group(), inner = new THREE.Group(), cart = new THREE.Group(); body.position.y = -0.5; inner.position.y = 0.5; body.add(inner); scene.add(body, cart); let high = 0, frame = null;
  { const g = new Geo(); g.box('#2a3054', 0, -0.5, -DEEP / 2, 3.6, 0.22, 2); for (const q of [-1, 1]) { g.tubeX('#171b33', q * 1.5, -0.52, -0.35, 0.26, 1); g.tubeX('#8a93b8', q * 1.64, -0.52, -0.35, 0.05, 0.5); g.tubeZ('#59628f', q * 1.9, -0.28, 0.25, 0.3, 0.34); } cart.add(one(g.build())); for (const q of [-1, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), plain('#ff5a4a')); m.position.set(q * 2.35, -0.17, 0.3); inner.add(m); } }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), plain('#0e1430', { transparent: true, opacity: 0.66 })); inner.add(back);
  function build(W, H) { if (high === H) return; high = H; if (frame) { inner.remove(frame); frame.geometry.dispose(); } const g = new Geo(), wood = '#a07a50'; g.box(wood, 0, -0.17, -DEEP / 2, W + 0.5, 0.32, DEEP + 0.4); g.box('#5d452e', 0, -0.36, -DEEP / 2, W + 0.3, 0.08, DEEP + 0.3); for (const q of [-1, 1]) { const x = q * (W / 2 + 0.13); for (const z of [0.02, -DEEP]) g.box('#c2986a', x, H / 2, z, 0.16, H + 0.1, 0.16); for (let y = 0.5; y < H; y += 1) g.box(wood, x, y, -DEEP / 2, 0.08, 0.36, DEEP); } for (let y = 0.5; y < H; y += 1) g.box('#4d3c3a', 0, y, -DEEP - 0.12, W, 0.1, 0.06); frame = one(g.build()); inner.add(frame); back.scale.set(W, H, 1); back.position.set(0, H / 2, -DEEP - 0.05); }

  const live = new Map(), flying = []; let pr = Math.min(window.devicePixelRatio || 1, 2), slow = 0, seen = 0, clock = 0, view = { w: 1, h: 1, c: 1, cx: 0, floor: 0 }, curve = 0;
  const sharp = () => { r.setPixelRatio(pr); r.setSize(view.w, view.h, false); }, bend = (z) => (z < 0 ? curve * z * z * 0.0065 : 0);
  return {
    sprites,
    layout(v) { // z=0 の面の1マスが、画面の c ピクセルになるように、見え方を決める
      view = v; const D = 9, up = 4.5, n = 0.5, k = n / D, left = -v.cx / v.c, right = (v.w - v.cx) / v.c, top = v.floor / v.c - up, bottom = (v.floor - v.h) / v.c - up; cam.position.set(0, up, D); cam.near = n; cam.far = 160;
      cam.projectionMatrix.makePerspective(left * k, right * k, top * k, bottom * k, n, 160); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); sharp();
    },
    fling(p, spot, dir) { const m = one(shapes[p.id]); m.position.set(...spot, -DEEP / 2 + 0.75); m.rotation.z = (-p.rot * Math.PI) / 2; flying.push({ m, x: dir * (4 + rnd() * 2), y: 4.5, a: -dir * (2 + rnd() * 2) }); scene.add(m); },
    clear() { for (const f of flying) scene.remove(f.m); flying.length = 0; },
    draw(o, dt) { // o: {W, H, tilt, sink, shift, curve, away, fast, pieces:[{key,id,rot,x,y}]}
      clock += dt; curve = o.curve; build(o.W, o.H); body.rotation.z = -o.tilt; body.position.y = -0.5 - o.sink;
      const now = new Set(); for (const p of o.pieces) { now.add(p.key); let m = live.get(p.key); if (!m || m.userData.id !== p.id) { if (m) inner.remove(m); m = one(shapes[p.id]); m.userData.id = p.id; live.set(p.key, m); inner.add(m); } m.position.set(p.x, p.y, 0); m.rotation.z = (-p.rot * Math.PI) / 2; } for (const [k, m] of live) if (!now.has(k)) { inner.remove(m); live.delete(k); }
      for (let i = flying.length; i--;) { const f = flying[i]; f.y -= 16 * dt; f.m.position.x += f.x * dt; f.m.position.y += f.y * dt; f.m.position.z += 1.5 * dt; f.m.rotation.z += f.a * dt; if (f.m.position.y < -16) { scene.remove(f.m); flying.splice(i, 1); } }
      rails.forEach((m, i) => { const z = 6 - i * STEP + (o.shift % STEP); m.position.set(bend(z), 0, z); m.rotation.y = z < 0 ? Math.atan(2 * curve * z * 0.0065) : 0; });
      for (const m of town) { const z = 18 - (((m.userData.i * BLOCK - o.shift) % (10 * BLOCK)) + 10 * BLOCK) % (10 * BLOCK); m.position.set(bend(z), 0, z); m.rotation.y = z < 0 ? Math.atan(2 * curve * z * 0.0065) : 0; }
      body.position.z = cart.position.z = -o.away; body.position.x = cart.position.x = bend(-o.away);
      for (const m of ahead) { m.position.z = m.userData.z - o.away; m.position.x = bend(m.position.z); m.position.y = Math.sin(clock * 9 + m.position.z) * (o.fast ? 0.03 : 0); m.rotation.y = Math.atan(2 * curve * m.position.z * 0.0065); }
      for (const m of puffs) { const t = (m.userData.t = (m.userData.t + dt * (o.fast ? 0.55 : 0.18)) % 1), z = -19 + t * 9 - o.away; m.position.set(bend(z) + Math.sin(t * 9) * 0.4, 3 + t * 4, z); m.scale.setScalar(0.5 + t * 1.5); m.material.opacity = 0.3 * (1 - t); }
      r.render(scene, cam);
      if (dt > 0) { slow += dt; if (++seen >= 24) { const a = slow / seen; seen = slow = 0; if (a > 0.03 && pr > 0.5) { pr = Math.max(0.5, pr * 0.7); sharp(); } } } // 重い端末では、細かさを下げてなめらかさを保つ
    },
  };
}
