/* ========== GAME 完成版: 朝の車庫で列車を組み立て、コースを選び、始発駅で初めてのお客さんを乗せる。道を選んで3つの駅を回り、夜になったら車庫へ帰る。試作 j と同じ物に、前の版の記録を読む機能を足した。作ってきた順は docs/2-prototype.md ========== */
const GAME = (() => {
  const LAST = STEPS.length, FOV = 42;
  // phase: course=コースを選ぶ / enter=始発駅へ走ってくる / title=スタート画面 / party=車庫のおいわい / over=おしまい。ここから先はない / gate=道を選んで出発を待つ / board=人や荷物を乗せる / alight=降りる / build=部品を選ぶ / built=機関車の完成。貨車へ進むボタンを待つ / off=取り外す / ready=車両を選ぶ。出発もできる / snap=吸いつく / clank=衝撃が伝わる / go=1両ぶん進む / ride=運転 / stop=駅に着く
  let scene = 'play', phase = 'title', yard = false, undoId = null, kept = 0, t = 0, // yard=車両をつなぐ場面
    clock = 0, step = 0, here = 0, L = null;
  let cars = [], tray = [], loose = null, grab = null, demo = null, from = null, // demo=お手本で動いている物と、いまの位置
    hole = 0, shock = 9, bags = {}, design = [];
  let pos = 0, v = 0, goal = 0, start = 0, throttle = 0, lastPress = 9, tooted = 9, hornAt = -9, bellAt = 0, chuffN = 0;
  const press = new Map(); // 押している指 → ボタン
  let queue = [], held = null, hops = [], out = [], waitOut = [], leaving = [], gap = 9, boarded = 0, chain = 0, beg = 0; // 待つ列 / 指についてくる列 / 飛び移っている人 / 降りた人

  /* --- 3Dの用意 --- */
  const gl = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.NoToneMapping;
  const world3 = new THREE.Scene(); world3.background = new THREE.Color('#bfe6f7'); world3.fog = new THREE.Fog('#cdebf7', 26, 62);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 90);
  world3.add(new THREE.HemisphereLight('#e6f4ff', '#93a36c', 1.75));
  const sun = new THREE.DirectionalLight('#fff0cf', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 }); world3.add(sun, sun.target);
  const sound = createAudio(KIT.ctx, TUNING.volume, BAND), ways = {}; // ways=通ってきた道
  /* --- コース。世界は、初めて行くときに作る。見えるのは、いま走っているコースだけ --- */
  const made = []; let course = 0, C = COURSES[0], world = null, life = null, root = null, fresh = true; // fresh=まわりの景色を、まとめて作る
  function travel(k) {
    if (life) { life.clear(); world.signs.flat().forEach((q) => { q.badge.visible = false; }); } course = k; C = COURSES[k]; setCourse(k); for (const q in ways) delete ways[q]; bagJ = [];
    if (!made[k]) { const g = new THREE.Group(); world3.add(g); const w = C.m.createWorld(g, { call: true }); made[k] = { root: g, world: w, life: C.life(g, w.gates) }; } ({ root, world, life } = made[k]); made.forEach((q) => { if (q) q.root.visible = q === made[k]; }); fresh = true;
  }
  let loco = makeLoco(); world3.add(loco);
  // 煙: 丸い玉を使い回す
  const PUFFS = 70, smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 9, 7), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#9aa3a8' }), PUFFS), puffs = []; smoke.frustumCulled = false; world3.add(smoke);
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }); let ghost = null; // つなぐ場所の目印
  const panel = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.62, fog: false, depthWrite: false })); world3.add(panel);
  const arrows = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(arrowShape(), new THREE.MeshBasicMaterial({ color: '#ffd21f', side: THREE.DoubleSide })); m.visible = false; world3.add(m); return m; });
  function arrowShape() { const s = new THREE.Shape(); [[-0.5, -0.5], [-0.05, -0.5], [0.45, 0], [-0.05, 0.5], [-0.5, 0.5], [0, 0]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); }
  const O = new THREE.Object3D(), V3 = (x, y, z) => new THREE.Vector3(x, y, z), X = V3(), Y = V3(), Z = V3(), MX = new THREE.Matrix4();

  /* --- 1日=3駅。走るほど日が傾き、3つ目の駅に着くと夜。行き先は車庫だけになる --- */
  const DAY = 3, SY = -200; // 車庫は、外の景色とは別の場所（ずっと下）に置く
  let dawn = 0, tone = 0, shed = null, inShed = false, morn = false, morning = null, veil = 0, veilTo = 0, lamp = 1, album = null, shoot = false, flash = 9, log = null; // dawn=朝にいた駅 / morn=朝の車庫にいる / veil=場面の切りかえの幕
  const newLog = () => ({ roads: [], jams: [], person: 0, cargo: 0 }), last = () => here - dawn >= DAY; log = newLog();
  const railAt = (s) => (inShed ? new THREE.Vector3(here * LEG + s, SY, 0) : pointAt(s));
  const hemi = world3.children.find((o) => o.isHemisphereLight), C1 = new THREE.Color(), C2 = new THREE.Color(), blend = (a, b, u) => a.map((p, i) => (typeof p === 'number' ? p + (b[i] - p) * u : '#' + C1.set(p).lerp(C2.set(b[i]), u).getHexString()));
  const beam = new THREE.Mesh(fade(new THREE.ConeGeometry(0.95, 4.4, 24, 8, true).rotateZ(Math.PI / 2).translate(2.8, 0.62, 0)), new THREE.MeshBasicMaterial({ color: '#ffe9a0', vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); // 前照灯
  function fade(g) { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const u = Math.max(0, 1 - (p.getX(i) - 0.6) / 4.4) ** 1.5; c.push(u, u, u); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; } // 先へ行くほど消える光
  const MORN = ['#cfeaf8', '#cfeaf8', '#fff8ea', '#b89c78', 2.25, '#fff0cf', 1.9, '#ffffff']; // 朝の車庫
  function sky(dt) { const SKY = C.SKY;
    const go = phase === 'ride' || phase === 'stop' ? Math.max(0, Math.min(1, (pos - HALT) / (goal - HALT))) : 0, want = phase === 'title' || phase === 'enter' ? 0 : Math.min(DAY, here - dawn + go); tone += (want - tone) * Math.min(1, dt * 1.5); if (Math.abs(want - tone) < 0.001) tone = want;
    const k = Math.min(SKY.length - 2, Math.floor(tone)), c = morn ? MORN : inShed ? blend(DARK, LIT, lamp) : blend(SKY[k], SKY[k + 1], tone - k), night = Math.min(1, Math.max(0, tone - 1.5) / 1.1);
    world3.background.set(c[0]); world3.fog.color.set(c[1]); hemi.color.set(c[2]); hemi.groundColor.set(c[3]); hemi.intensity = c[4]; sun.color.set(c[5]); sun.intensity = c[6]; world.clouds.material.color.set(c[7]); GLOW.value = morn ? 0.1 : inShed ? lamp : night; root.visible = !inShed; world.paint?.(c, night); if (beam.parent !== loco) loco.add(beam); beam.material.opacity = inShed ? 0 : night * 0.42; beam.visible = beam.material.opacity > 0.01; if (inShed) shed.userData.light(morn ? 0.12 : lamp);
  }

  // 線路の上に置く。前後の車輪が線路に乗るので、坂では傾く
  function seat(obj, s, bob = 0) {
    const a = railAt(s + 0.24), b = railAt(s - 0.24); X.subVectors(a, b).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X);
    obj.quaternion.setFromRotationMatrix(MX.makeBasis(X, Y, Z)); obj.position.addVectors(a, b).multiplyScalar(0.5); obj.position.y += bob;
  }
  const joint = () => (inShed ? -11.2 : JOINT); // つなぐ場所。車庫の中では、少し奥
  const full = () => cars.length >= TUNING.rounds, canGo = () => phase === 'ready' && cars.length > 0, atGate = () => phase === 'gate', moving = () => phase === 'ride' || phase === 'stop' || phase === 'enter';

  /* --- 画面の割りつけ --- */
  function measure() { // いつも横長。右の列にボタン、下に選ぶ物、残りが景色
    const w = KIT.w, h = KIT.h, S = KIT.minTarget, side = Math.min(1, (w - S * 4) / (KIT.pad.l + KIT.pad.r)), tall = Math.min(1, (h - S * 2) / (KIT.pad.t + KIT.pad.b));
    const l = KIT.pad.l * side, mr = KIT.pad.r * side, top = KIT.pad.t * tall, yb = h - KIT.pad.b * tall - S / 2, xr = w - mr - S / 2, room = xr - S / 2 - l, g = Math.min(S * 1.25, room / 3);
    const slots = [-1, 0, 1].map((k) => ({ x: l + room / 2 + k * g, y: yb })), go = { x: xr, y: yb }, undo = { x: xr, y: yb - S }, low = yb - S / 2;
    const area = (x0, x1, y0, y1) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 });
    L = { slots, go, undo, S, l, top, yb, xr, low, pick: area(l, xr - S / 2, 14, low - 10), ride: area(l + 6, w - mr - 6, 16, low + 6), end: area(l + 6, w - mr - 6, 16, low - 6), title: area(l + 6, w - mr - 6, h * 0.34, low - 4), start: { x: w / 2, y: yb } };
    L.undo2 = { x: l + S / 2, y: yb }; const zw = Math.min(room / 2, 290); L.zones = [-1, 1].map((k) => ({ x: l + room / 2 + (k * zw) / 2, y: yb, w: zw - 10, h: S, cx: l + room / 2 + (k * zw) / 2 + 20 })); // 乗せる場面: 左=お客さん、右=荷物
    const xs = slots.map((p) => p.x), ys = slots.map((p) => p.y), x0 = Math.min(...xs) - S / 2 + 4, x1 = Math.max(...xs) + S / 2 - 4, y0 = Math.min(...ys) - S / 2 + 4, y1 = Math.max(...ys) + S / 2 - 2, r = 22;
    const s = new THREE.Shape(), a = (x1 - x0) / 2, b = (y1 - y0) / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    panel.geometry.dispose(); panel.geometry = new THREE.ShapeGeometry(s); L.panel = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[level][0])); gl.setSize(w, h, false); camera.aspect = w / h; view(0, true);
  }

  /* --- カメラ。場面ごとの「ねらい」へ、なめらかに移る --- */
  const cam = { look: V3(), off: V3(), x: 0, y: 0, rel: V3(), vRel: V3(), vOff: V3(), vx: 0, vy: 0, at: V3(), far: 99 };
  const steepNear = (x) => { const y = rise(x, way()); return y <= 0 ? 0 : Math.min(1, y / 0.9) ** 2 * (3 - 2 * Math.min(1, y / 0.9)); }; // 坂では低く横から見て、傾きを見せる
  const FX = V3(), FY = V3(), FP = V3();
  // 渡した点がすべて枠に収まる、いちばん近いカメラを求める。列車が長いほど、自動で引く
  function fit(mode, pts, x, y, z, R, min) {
    const off = V3(x, y, z).normalize(), look = V3(), k = Math.tan((FOV * Math.PI) / 360) / (KIT.h / 2), tw = (R.w / 2) * k, tv = (R.h / 2) * k; let d = min;
    FX.set(off.z, 0, -off.x).normalize(); FY.crossVectors(off, FX); for (const p of pts) look.addScaledVector(p, 1 / pts.length);
    for (let i = 0; i < 6; i++) {
      d = min; for (const p of pts) { FP.subVectors(p, look); d = Math.max(d, Math.abs(FP.dot(FX)) / tw + FP.dot(off), Math.abs(FP.dot(FY)) / tv + FP.dot(off)); }
      let a = 9, b = -9, c = 9, e = -9; for (const p of pts) { FP.subVectors(p, look); const q = d - FP.dot(off), u = FP.dot(FX) / q, v = FP.dot(FY) / q; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); e = Math.max(e, v); }
      look.addScaledVector(FX, ((a + b) / 2) * d).addScaledVector(FY, ((c + e) / 2) * d); // 真ん中に寄せる
    }
    return [mode, look, off.multiplyScalar(d), R];
  }
  function span(from, to, high) { const n = Math.max(2, Math.ceil((to - from) / 1.5)), pts = []; for (let i = 0; i <= n; i++) { const p = railAt(from + ((to - from) * i) / n); pts.push(p.clone(), p.clone().add(V3(0, high, 0))); } return pts; }
  const smoothBell = (d) => { const u = Math.min(1, Math.max(0, 1 - Math.abs(d)) * 1.6); return u * u * (3 - 2 * u); }; // 近づくほど1に近い
  function wish() {
    const N = cars.length, long = Math.min(1, N / 8), tail = pos - N - 0.6;
    if (phase === 'title') return fit('title', span(tail, pos + 0.9, 1.45), -0.5, 0.36, 0.9, L.title, 6);
    if (phase === 'course') return fit('course', span(tail, pos + 1.3, 2.4), -0.3, 0.13, 0.95, L.ride, 9);
    if (morn) { const j = joint(); return yard ? fit('ready', span(j - 0.6, pos + 0.7, 1.45), -0.3 + 0.2 * long, 0.2, 0.95, full() ? { ...L.pick, y: L.ride.y, h: L.ride.h } : L.pick, 5) : fit('build', span(j + 0.35, j + 1.7, 1.35), 0.32, 0.2, 1, L.pick, 3.8); } // 屋根の下なので、低い所から見る
    if (phase === 'enter') return fit('enter', span(tail, pos + 2.6, 1.7), -0.5 + 0.2 * long, 0.4, 0.8, L.ride, 8);
    if (inShed) return fit('shed', phase === 'park' ? [...span(tail, pos + 2.4, 1.9)] : span(tail, pos + 1.3, 1.9), -0.3, 0.15, 0.95, L.ride, 6.5);
    if (last() && (atGate() || phase === 'leave')) return fit('end', [...span(tail, pos + 3.2, 1.9), ...span(tail, pos + 1, 0).map((p) => p.setZ(p.z + 1.7))], 0.1, course ? 0.2 : 0.38, 0.9, L.end, 4.6); // 終点。見送るみんなと、列車
    if (atGate() || phase === 'leave') { const o = here * LEG + 13, pts = [...span(Math.min(tail, HALT - N - 0.6), HALT + 1, 1.3), V3(o, 3.4, -6.4), V3(o, 0.2, -6.4), V3(o + 1, 3, 3.6), V3(o + 1, 0, 3.6)]; return fit('gate', pts, -0.85 + 0.35 * long, 0.5, 0.62 + 0.15 * long, L.end, 6); } // 列車と、2本に分かれる所が両方見える
    if (phase === 'alight') return fit('end', [...span(tail, pos + 1, 1.9), ...span(tail, pos + 1, 0).map((p) => p.setZ(p.z + 1.7))], 0.4 - 0.15 * long, 0.42, 0.85, L.end, 4.6);
    if (moving()) {
      const jam = phase === 'ride' && coming(); if (jam && jam.kind !== C.call.kind && jam.stop - pos < 5) { const R = L.ride, x0 = L.l + L.S + 10; return fit('jam', [...span(pos - Math.min(N, 2) - 0.6, Math.max(pos + 0.7, jam.s + 0.6), 1.5), V3(1.2, 0, 1.6).add(jam.p), V3(1.2, { ききゅう: 3.6, あめ雲: 2.9 }[jam.kind] ?? 1.4, -1.2).add(jam.p)], -0.45, 0.5, 0.8, { ...R, x: (x0 + R.x + R.w / 2) / 2, w: R.x + R.w / 2 - x0 }, 6.2); } // 出来事に近づくと、寄って見せる
      // 見どころに近づくほど、全体が入るまで少しずつ引く。坂の見せ方と混ぜるので、途中で途切れない
      const see = way() && C.SIGHT[here % 3], x = xAt(pos), k = Math.max(steepNear(x - 3), steepNear(x), steepNear(x + 4)), c = see && near(see.x, x), w = see ? smoothBell((x - N / 2 - c) / 15) : 0, a = span(tail, pos + 2.6, 1.5);
      if (w > 0) { const m = V3(x - N / 2, 1, bend(x - N / 2, 1)); see.pts.forEach(([dx, y, z]) => a.push(V3(c + dx, y, z).sub(m).multiplyScalar(w).add(m))); }
      return fit('ride', a, (-0.7 + 0.32 * k) * (1 - long * 0.5) * (1 - w * 0.6), 0.46 - 0.1 * course - (0.12 - 0.05 * course) * k - 0.16 * w * (1 - k), 0.6 + 0.3 * Math.max(w, k, long), L.ride, 9.5);
    }
    if (phase === 'board') return fit('board', span(tail, pos + 0.7, 1.5), -0.34 * (1 - long), 0.5, 0.85, L.pick, 3.6);
    const j = joint(); if (!yard) return fit('build', span(j + 0.35, j + 1.7, 1.3), 0.5, 0.42, 1, L.pick, 3.6);
    return fit('ready', span(j - 0.6, pos + 0.7, 1.35), -0.62 + 0.3 * long, 0.5, 0.75, L.pick, 5);
  }
  // ねらいが急に変わっても、カメラは速さを保ったまま追いかける（ばねのような動き）。向きも位置も、飛ばない
  const SOFT = 0.5, sm = (c, to, v, dt) => { const w = 2 / SOFT, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = c - to, q = (v + w * d) * dt; return [to + (d + q) * e, (v - w * q) * e]; };
  const smV = (c, to, v, dt) => { for (const k of ['x', 'y', 'z']) [c[k], v[k]] = sm(c[k], to[k], v[k], dt); };
  function view(dt, now) {
    const [, look, off, R] = wish(), at = railAt(pos), step = V3().subVectors(at, cam.at); cam.at.copy(at); look.sub(at); // 列車から見た位置で追うので、走っていても遅れない
    if (!now && step.length() > 0.6) { if (step.length() > 45) { cam.rel.copy(look); cam.vRel.set(0, 0, 0); } else cam.rel.sub(step); } // 列車が別の場所へ移ったとき
    if (now) { cam.rel.copy(look); cam.off.copy(off); cam.x = R.x; cam.y = R.y; cam.vRel.set(0, 0, 0); cam.vOff.set(0, 0, 0); cam.vx = cam.vy = 0; } else { smV(cam.rel, look, cam.vRel, dt); smV(cam.off, off, cam.vOff, dt); [cam.x, cam.vx] = sm(cam.x, R.x, cam.vx, dt); [cam.y, cam.vy] = sm(cam.y, R.y, cam.vy, dt); }
    cam.far = Math.max(cam.rel.distanceTo(look), cam.off.distanceTo(off) * 0.67, Math.hypot(cam.x - R.x, cam.y - R.y) / 20); cam.look.addVectors(at, cam.rel);
    camera.position.addVectors(cam.look, cam.off); camera.lookAt(cam.look); camera.setViewOffset(KIT.w, KIT.h, KIT.w / 2 - cam.x, KIT.h / 2 - cam.y, KIT.w, KIT.h); camera.updateMatrixWorld();
  }
  const steady = () => cam.far < 0.1;
  const project = (p) => { X.copy(p).project(camera); return { x: (X.x + 1) / 2 * KIT.w, y: (1 - X.y) / 2 * KIT.h }; };
  const DEEP = 1.7; // 選ぶ部品や車両は、カメラのすぐ前に浮かべる
  const perPx = (d) => (2 * d * Math.tan((FOV * Math.PI) / 360)) / KIT.h;
  function float(obj, x, y, d) { X.set((x / KIT.w) * 2 - 1, 1 - (y / KIT.h) * 2, 0.5).unproject(camera).sub(camera.position); camera.getWorldDirection(Z); obj.position.copy(camera.position).addScaledVector(X, d / X.dot(Z)); }

  /* --- 選ぶ物 --- */
  function wrap(mesh, slot, extra) { // 中心を原点にそろえて、画面の枠に合う大きさにする
    const c = partCenter(mesh), size = mesh.geometry.boundingBox.getSize(V3()), obj = new THREE.Group(); mesh.position.copy(c).negate(); obj.add(mesh); mesh.castShadow = mesh.receiveShadow = false; world3.add(obj);
    return { obj, mesh, c, slot, fit: 92 / Math.max(size.x * 0.95 + size.z * 0.35, size.y, size.z * 1.5), born: 0, ...L.slots[slot], ...extra };
  }
  function drop(o) { if (!o) return; world3.remove(o.obj); o.mesh.geometry.dispose(); }
  function fill(i) { // 空いた所に、ほかと違う種類の車両を出す
    const shown = tray.filter(Boolean), n = shown.filter((c) => COACH.includes(c.kind)).length, set = n === 0 ? COACH : n === shown.length && n > 1 ? FREIGHT : Math.random() < 0.5 ? COACH : FREIGHT; // 客車と貨車が、いつも両方ある
    const id = set === COACH ? 'c' : 'f', free = (k) => !shown.some((c) => c.kind === k); if (!bags[id]?.some(free)) bags[id] = set.map((k) => ({ k, o: Math.random() })).sort((a, b) => a.o - b.o).map((b) => b.k);
    const kind = bags[id].splice(bags[id].findIndex(free), 1)[0], colors = COLORS.filter((k) => !shown.some((c) => c.color === k)), color = colors[Math.floor(Math.random() * colors.length)];
    tray[i] = wrap(makeCar(kind, color), i, { kind, color });
  }
  function setGhost(mesh, where) { if (ghost) { world3.remove(ghost); ghost.geometry.dispose(); ghost = null; } if (!mesh) return; ghost = new THREE.Mesh(mesh.geometry.clone(), ghostMat); ghost.userData.c = partCenter(mesh); ghost.userData.where = where; world3.add(ghost); }
  const clear = () => { dismiss(); tray.forEach(drop); tray = []; loose = null; grab = null; setGhost(null); };
  function offer() { // いまの段階で選べる3つを並べる
    clear(); t = 0;
    if (yard) { phase = 'ready'; if (full()) return; for (let i = 0; i < TUNING.choices; i++) fill(i); setGhost(makeCar('石炭', '#ffffff'), 'joint'); }
    else if (step < LAST) { phase = 'build'; const ks = [0, 1, 2, 3, 4].map((k) => ({ k, o: Math.random() })).sort((a, b) => a.o - b.o).slice(0, 3).map((q) => q.k); for (let i = 0; i < 3; i++) tray.push(wrap(makePart(step, ks[i], design[0]), i, { kind: ks[i], color: ['#33a07a', '#e4572e', '#2e86ab'][i] })); setGhost(tray[1].mesh, 'loco'); }
    else phase = 'built';
    save();
  }
  const addPart = (kind) => { const m = makePart(step, kind, design[0]); loco.add(m); loco.parts.push(m); design.push(kind); step++; };
  const addCar = (kind, color, mesh = makeCar(kind, color)) => { const o = new THREE.Group(); mesh.position.set(0, 0, 0); o.add(mesh); world3.add(o); cars.push({ obj: o, mesh, kind, color, riders: [], squash: 9 }); };
  const freeCar = (c) => { world3.remove(c.obj); c.mesh.geometry.dispose(); };
  const calm = () => { sweep(); picked = false; v = throttle = 0; press.clear(); scene = 'play'; };
  function toYard() { yard = true; calm(); pos = joint() + 1 + cars.length; offer(); } // 列車はそのまま、つなぐ場面へ
  function rebuild() { cars.forEach(freeCar); cars = []; yard = false; calm(); pos = joint() + 1; loco.parts.forEach((m) => { loco.remove(m); m.geometry.dispose(); }); loco.parts = []; design = []; step = 0; offer(); }

  /* --- 乗せる。待っている列をつかむと、手をつないでついてくる。列車をなぞると、近くの車両へ1人ずつ飛び乗る --- */
  const PX = 92, MID = 0.34; // 待つ人の大きさ（画面上の1単位）と、体の真ん中の高さ
  const takes = (c) => (FREIGHT.includes(c.kind) ? 'cargo' : 'person'), room = (c) => SEATS[c.kind].length - c.riders.length, open = (type) => cars.filter((c) => takes(c) === type && room(c) > 0);
  const aboard = () => cars.reduce((n, c) => n + c.riders.length, 0);
  const packed = () => cars.every((c) => room(c) === 0), any = (a) => a[Math.floor(Math.random() * a.length)];
  const spot = (c) => project(V3(0, 0.62, 0).add(c.obj.position));
  const nearest = (type, x, y) => open(type).map((c) => { const p = spot(c); return { c, d: Math.hypot(p.x - x, p.y - y) }; }).sort((a, b) => a.d - b.d)[0];
  function body(kind) { const o = new THREE.Group(), m = new THREE.Mesh(rider(kind).stand, material); m.position.y = -MID; o.add(m); o.m = m; world3.add(o); return o; }
  const TYPES = ['person', 'cargo']; let zone = []; // お客さんの場所（左）と、荷物の場所（右）。full=満席になったか、at=そうなってからの秒数
  const exists = (type) => cars.some((c) => takes(c) === type), filled = (type) => exists(type) && !open(type).length;
  function call(i) { // 空いた所へ、次の列が歩いてくる。席より多くは来ない。満席なら、だれも来ない
    const type = TYPES[i], seats = open(type).reduce((n, c) => n + room(c), 0); queue[i] = null; if (!seats) return; const n = Math.min(seats, any([1, 2, 2, 3, 3])), one = any(CARGO), p = L.zones[i];
    const g = { slot: i, type, rush: false, no: 9, born: 0, list: [] }; for (let k = 0; k < n; k++) g.list.push({ kind: type === 'cargo' ? one : any(PEOPLE), x: p.cx + (i ? 90 : -90) + k * 30, y: p.y, o: null }); for (const m of g.list) m.o = body(m.kind); queue[i] = g;
  }
  const home = (g, k) => ({ x: L.zones[g.slot].cx + (k - (g.list.length - 1) / 2) * 38, y: L.zones[g.slot].y + 7 });
  const settledQ = (g) => g && !g.rush && g !== held && g.list.length > 0 && (g.demo || g.list.every((m, k) => { const p = home(g, k); return Math.hypot(m.x - p.x, m.y - p.y) < 6; }));
  function dismiss() { queue.forEach((g) => g?.list.forEach((m) => world3.remove(m.o))); queue = []; held = null; hops.forEach(land); hops = []; }
  function toBoard() { clear(); yard = true; calm(); phase = 'board'; t = 0; chain = 0; goodbye(); zone = TYPES.map((type) => ({ type, full: filled(type), at: 9, no: 9, s: 1 })); TYPES.forEach((_, i) => call(i)); save(); }
  function goodbye() { leaving.push(...out.map((p) => ({ o: p.o, t: 0 }))); out = []; }
  function jump(g, c) { // 列の先頭が、車両へ飛ぶ
    const m = g.list.shift(), r = { kind: m.kind, o: m.o, seat: SEATS[c.kind][c.riders.length], from: here }; c.riders.push(r); hops.push({ r, c, t: 0, p: m.o.position.clone(), q: m.o.quaternion.clone(), s: m.o.scale.x, n: chain++ }); gap = 0; boarded++; log[takes(c)]++; sound.voice(m.kind, chain % 3);
  }
  function land(h) { const { r, c } = h; world3.remove(r.o); r.o.m.geometry = rider(r.kind).sit; r.o.m.position.set(0, 0, 0); r.o.position.set(...r.seat); r.o.quaternion.identity(); r.o.scale.setScalar(takes(c) === 'cargo' ? 0.66 : 1); c.obj.add(r.o); c.squash = 0; }
  function follow(g, x, y, dt) { // 手をつないだ列: 先頭が指に、後ろは前の人に引かれる
    const k = Math.min(1, dt * 26); g.list.forEach((m, i) => {
      if (!i) { m.x += (x - m.x) * k; m.y += (y - m.y) * k; return; } const q = g.list[i - 1]; m.y += 150 * dt; const a = m.x - q.x, b = m.y - q.y, d = Math.hypot(a, b) || 1, far = 42; if (d > far) { m.x = q.x + (a / d) * far; m.y = q.y + (b / d) * far; } });
  }
  function boarding(dt) {
    gap += dt; beg = Math.max(0, beg - dt); demo = null; const show = KIT.idle - TUNING.hintAfter, wishG = queue.find((g) => settledQ(g) && open(g.type).length) ?? queue.find((g) => g?.demo);
    zone.forEach((z, i) => { // 満席になったら知らせて、まだ空いている方が、すぐにお手本を見せる
      z.at += dt; z.no += dt; if (!z.full && filled(z.type)) { z.full = true; z.at = 0; z.lead = !packed(); KIT.sound(659, 0.16, 'triangle', 1.01); KIT.sound(988, 0.4, 'triangle', 1.01); sparkle(L.zones[i], '#3ecf8e'); }
      if (z.lead && z.at > 0.9) { z.lead = false; if (!held) KIT.idle = Math.max(KIT.idle, TUNING.hintAfter); }
    });
    for (const [i, g] of queue.entries()) {
      if (!g) continue; g.born += dt; g.no += dt;
      if (!g.list.length) { if (held === g) held = null; g.wait = (g.wait ?? 0) + dt; if (g.wait > 0.3) { queue[i] = null; call(i); KIT.sound(660, 0.08, 'sine', 1.3); } continue; }
      if (g === held) { follow(g, g.x, g.y, dt); const n = nearest(g.type, g.list[0].x, g.list[0].y); if (n && n.d < TUNING.reach && gap > TUNING.hopGap && t > 0.1) jump(g, n.c); continue; }
      if (g.rush) { if (gap > TUNING.hopGap) { const n = nearest(g.type, g.list[0].x, g.list[0].y); if (n) jump(g, n.c); else { g.rush = false; refuse(g); } } continue; }
      if (!held && show > 0 && g === wishG) { const d = aim(), u = ease(Math.min(1, (show % 3) / 1.7)) * 0.85, p = home(g, 0); g.demo = true; follow(g, p.x + (d.x - p.x) * u, p.y + (d.y - p.y) * u, dt); demo = { c: g, x: g.list[0].x, y: g.list[0].y }; continue; } // 触られないときは、自分で動いて見せる
      g.demo = false; const k = Math.min(1, dt * 9); g.list.forEach((m, j) => { const p = home(g, j); m.x += (p.x - m.x) * k; m.y += (p.y - m.y) * k; });
    }
  }
  function refuse(g) { g.no = 0; if (!open(g.type).length) { beg = 2.4; KIT.sound(300, 0.14, 'sine', 0.85); } } // 席がない: 首を振って戻り、「つなぐ」ボタンが弾む
  function flying(dt) {
    for (const h of hops) {
      h.t += dt; if (h.t < TUNING.hopTime) continue; land(h); h.done = true; const p = project(V3(0, 0.6, 0).add(h.c.obj.position)); sparkle(p, h.c.color); sound.plop(h.n); if (navigator.vibrate) navigator.vibrate(12);
    }
    hops = hops.filter((h) => !h.done);
    for (const l of leaving) { l.t += dt; l.o.scale.setScalar(Math.max(0.001, 1 - l.t / 0.35)); if (l.t > 0.35) world3.remove(l.o); } leaving = leaving.filter((l) => l.t <= 0.35);
  }
  /* --- 着いたら、乗ったまま喜ぶ。降りるのは「乗せる」を押したときだけで、この駅で乗ったばかりの人は降りない --- */
  function arrive() { log.roads.push([(here - 1) % 3, way()]); picked = false; scene = last() ? 'play' : 'end'; phase = 'gate'; t = 0; tooted = 0; save(); KIT.sound(523, 0.7, 'sine', 1.01); cars.flatMap((c) => c.riders).slice(0, 1).forEach((r) => sound.voice(r.kind)); if (last()) { shot1 = false; guests = cars.flatMap((c) => c.riders.map((r) => r.kind)); getOff(); } } // 3つ目の駅は終点。みんな降りて、写真をとってから、空の列車で車庫へ
  let guests = []; // きょう最後まで乗っていた人と荷物
  // 1人ずつ手前のホームへ飛び降り、並んで手を振る
  const arrived = () => cars.some((c) => c.riders.some((r) => r.from !== here));
  function getOff() { phase = 'alight'; t = 0; gap = 0; chain = 0; waitOut = cars.flatMap((c) => c.riders.map((r, i) => ({ r, c, i }))).filter((q) => last() || q.r.from !== here); boardedNow = waitOut.length; }
  function alight(dt) {
    gap += dt; const step = Math.min(0.17, 4 / Math.max(1, boardedNow));
    if (t > 0.5 && waitOut.length && gap > step) {
      gap = 0; const { r, c, i } = waitOut.shift(); c.squash = 0.1; world3.attach(r.o); r.o.m.geometry = rider(r.kind).stand; r.o.m.position.y = 0; const sx = c.obj.position.x + [-0.32, 0, 0.32][i % 3] + (Math.random() - 0.5) * 0.08;
      out.push({ o: r.o, kind: r.kind, t: 0, p: r.o.position.clone(), q: V3(sx, 0.11, (i < 3 ? 0.98 : 1.5) + (Math.random() - 0.5) * 0.16), s: r.o.scale.x, r: Math.random() * 6, down: false }); sound.voice(r.kind, chain % 3); if (!waitOut.length) cars.forEach((k) => { k.riders = k.riders.filter((q) => !last() && q.from === here); k.riders.forEach((q, j) => { q.seat = SEATS[k.kind][j]; q.o.position.set(...q.seat); }); });
    }
    if (!waitOut.length && out.every((p) => p.down) && t > 0.6 + (out.length ? 0.9 : 0)) { if (!last()) toBoard(); else if (!shot1) { if (steady() || t > 12) { shot1 = true; shoot = true; flash = 0; tooted = 0; shotAt = t; sound.shutter(); } } else if (t > shotAt + 1.5) { phase = 'gate'; t = 0; save(); } }
  }
  let boardedNow = 1, cheered = false, legs = 0; // legs=走った区間の数
  function stroll(dt) { for (const p of out) { p.t += dt; if (!p.down && p.t >= TUNING.hopTime) { p.down = true; sparkle(project(p.o.position), '#ffd166'); sound.plop(chain++); } } }

  // 最後に付けた物を1つ取り外す。車両がなければ、機関車の画面へ戻る
  const canUndo = () => (phase === 'ready' || phase === 'build' || phase === 'built') && !grab && (yard || step > 0);
  function undo() {
    if (yard && !cars.length) { yard = false; offer(); return; }
    phase = 'off'; t = 0; sound.steam(); KIT.sound(420, 0.22, 'triangle', 0.6);
    if (yard) { const c = cars.pop(); from = { car: c, p: c.obj.position.clone(), pos }; } else from = { part: loco.parts[loco.parts.length - 1] };
  }
  function undone() { if (from.car) { pos = from.pos - 1; if (tray.some(Boolean)) { phase = 'ready'; t = 0; save(); } else offer(); } else offer(); }

  /* --- 続きから。列車と場所を、端末の中にだけ覚える。「おしまい」も1時間は覚えていて、開き直しても始めからにならない --- */
  const KEY = 'kyou-no-ressha', REST = 3600e3, num = (q, a, b) => Number.isFinite(q) && q >= a && q <= b, int = (q, a, b) => Number.isInteger(q) && num(q, a, b), list = (q, max, ok) => Array.isArray(q) && q.length <= max && q.every(ok);
  let kept2 = null; // 起動したときに見つけた続き
  function save() {
    kept = clock; if (phase === 'title') return; // スタート画面の見本の列車は、覚えない
    const shut = phase === 'over' || phase === 'quiz' || (phase === 'party' && t > TUNING.party), done = plan.filter((j) => !j.done && j.wait > 0); // done=片づけたばかりで、まだ数えていない出来事
    const mode = shut ? 'over' : phase === 'right' ? 'new' : ['leave', 'park', 'parked', 'dark', 'party'].includes(phase) ? 'shed' : phase !== 'enter' && moving() ? 'ride' : atGate() ? 'gate' : phase === 'alight' && last() ? 'gate' : phase === 'enter' || phase === 'board' || phase === 'alight' ? 'board' : yard ? 'yard' : 'loco';
    const d = mode === 'new' ? { mode } : mode === 'over' ? { mode, closed: closed || Date.now() } : {
      mode, here, course, morn, way: way(), end: scene === 'end', pos, start, cheered, legs, design, log: { ...log, jams: [...log.jams, ...done.map((j) => j.who ?? j.kind)] },
      cars: cars.map((c) => [c.kind, c.color, c.riders.filter((q) => phase !== 'alight' || (!last() && q.from === here)).map((q) => [q.kind, q.from])]), plan: plan.filter((j) => !j.done && !(j.wait > 0)).map((j) => [j.kind, j.u]),
    };
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* 覚えられない端末では、最初から */ }
  }
  function recall() { // 覚えた物を読む。こわれていたら、なかったことにする
    let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
    if (d?.mode === 'over') return num(Date.now() - d.closed, 0, REST) ? d : null;
    if (d && d.course === undefined) { d.course = 0; d.morn = d.here === 0 && ['loco', 'yard'].includes(d.mode) && Array.isArray(d.cars) && d.cars.every((c) => !c?.[2]?.length); } // コースが1つだった前の版の記録は、街の続きとして読む。まだ誰も乗せていなければ、朝の車庫から
    const met = ['うし', 'ひつじ', 'にわとり', 'くじら', '木', '岩', '雪玉', 'かみなり', 'ひつじ雲', 'りゅう', 'ほし', 'ききゅう', 'わたあめ', 'あめ雲'], kinds = (k) => (FREIGHT.includes(k) ? CARGO : PEOPLE), g = d?.log;
    const ok = d && ['shed', 'ride', 'gate', 'board', 'yard', 'loco'].includes(d.mode) && int(d.here, 0, DAY) && int(d.course, 0, COURSES.length - 1) && typeof d.morn === 'boolean' && (!d.morn || (d.here === 0 && ['loco', 'yard'].includes(d.mode))) && int(d.way, 0, 1) && num(d.pos, -99, 999) && num(d.start, -99, 999) && int(d.legs, 0, 1e6) && list(d.design, LAST, (k) => int(k, 0, 4))
      && list(d.cars, TUNING.rounds, (c) => [...FREIGHT, ...COACH].includes(c?.[0]) && COLORS.includes(c[1]) && list(c[2], SEATS[c[0]].length, (q) => kinds(c[0]).includes(q?.[0]) && Number.isInteger(q[1])))
      && list(d.plan, 3, (j) => [...met, '迷子'].includes(j?.[0]) && num(j[1], 0, LEG)) && g && int(g.person, 0, 1e6) && int(g.cargo, 0, 1e6) && list(g.roads, 9, (q) => int(q?.[0], 0, 2) && int(q[1], 0, 1)) && list(g.jams, 99, (q) => [...met, ...PEOPLE].includes(q))
      && (d.mode === 'loco' || d.design.length === LAST) && (['loco', 'yard'].includes(d.mode) || d.cars.length > 0) && (d.mode !== 'shed' || d.here === DAY) && (d.mode !== 'ride' || d.here < DAY);
    return ok ? d : null;
  }
  const ride = (o, c, [kind, at]) => { const q = { kind, seat: SEATS[c.kind][c.riders.length], from: at, o }; c.riders.push(q); land({ r: q, c }); }; // もう乗っている人として座らせる
  function restore(d) { // 幕が閉じている間に、覚えた場面を作り直す
    clear(); if (!d.morn) outdoors(); if (d.course !== course) travel(d.course); here = d.here; guests = []; album = null; log = { roads: d.log.roads, jams: d.log.jams, person: d.log.person, cargo: d.log.cargo }; legs = d.legs; setRail(here, d.way); tone = Math.min(DAY, here); d.design.forEach(addPart);
    if (d.mode !== 'loco') d.cars.forEach(([kind, color, on]) => { addCar(kind, color); const c = cars[cars.length - 1]; if (!last()) on.forEach((q) => ride(body(q[0]), c, q)); });
    yard = d.mode !== 'loco'; pos = joint() + 1 + cars.length; goal = railLength() + HALT; boarded = 0;
    if (d.mode === 'loco' || d.mode === 'yard') offer(); else if (d.mode === 'board') toBoard(); else if (d.mode === 'shed') enterShed();
    else if (d.mode === 'gate') { toGate(); pos = HALT; if (d.end && !last()) scene = 'end'; }
    else {
      start = Math.max(0, Math.min(d.start, goal - 1)); pos = Math.max(start, Math.min(d.pos, goal - 0.5)); cheered = !!d.cheered; d.plan.forEach(([kind, u]) => put(kind, u)); plan.sort((a, b) => a.s - b.s); const j = plan[0]; if (j) pos = Math.min(pos, j.stop);
      tone += Math.max(0, Math.min(1, (pos - HALT) / (goal - HALT))); phase = 'ride'; t = 0; v = throttle = 0; lastPress = 9; press.clear(); setGhost(null);
    }
    save();
  }
  function begin() { here = dawn = 0; tone = 0; log = newLog(); puffs.length = 0; travel(0); setRail(0, 0); indoors(true); rebuild(); } // 朝の車庫で、機関車の組み立てから始める
  function indoors(am) { // 車庫に入る。am=朝。窓の外が、朝と夜でかわる
    if (!shed) { shed = makeDepot(); world3.add(shed); } if (am && !morning) { morning = morningView(); shed.add(morning); } if (morning) morning.visible = am; shed.userData.night.visible = !am; shed.position.set(here * LEG, SY, 0); shed.visible = true; inShed = true; morn = am; camera.far = 170; camera.updateProjectionMatrix(); lamp = 1;
  }
  function outdoors() { inShed = morn = false; if (shed) shed.visible = false; camera.far = 150; camera.updateProjectionMatrix(); lamp = 1; }
  /* --- コースを選ぶ。絵をたたくと幕が閉じ、始発駅に、車庫で作った列車が走ってくる --- */
  let chosen = -1;
  const cards = COURSES.map((q, k) => { // 空の色の大きな札に、景色の模型が浮かぶ
    const rect = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return new THREE.ShapeGeometry(s); };
    const flat = (c, n) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: c, fog: false, depthWrite: false, transparent: true })); m.renderOrder = n; m.visible = false; world3.add(m); return m; }; return { rect, rim: flat('#3a9d5d', 1), face: flat(['#bfe6f7', '#a9c9fa'][k] ?? '#bfe6f7', 2), pic: null, big: 1, mid: null, key: '', s: 1 };
  });
  const cardBox = (k) => { const n = COURSES.length, gap = 22, W = KIT.w - 32, w = Math.min(430, (W - gap * (n - 1)) / n), top = Math.max(50, KIT.h * 0.16), h = Math.min(330, L.low - top - 4); return { id: COURSES[k].name, x: KIT.w / 2 + (k - (n - 1) / 2) * (w + gap) - w / 2, y: top + Math.max(0, L.low - top - 4 - h) / 2, w, h }; };
  function toCourse() { clear(); calm(); yard = true; phase = 'course'; t = 0; chosen = -1; save(); }
  function pick1(k) { chosen = k; turned = 0; const q = cardBox(k); for (const c of ['#fff3b0', '#8fe0a8', '#ff9fbf']) KIT.react(q.x + q.w / 2, q.y + q.h / 2, c, 14); sound.clank(); KIT.sound(k ? 660 : 523, 0.35, 'triangle', 1.02); KIT.sound(k ? 990 : 784, 0.5, 'triangle', 1.02); if (navigator.vibrate) navigator.vibrate(30); }
  function choosing() { if (chosen < 0) return; if (t > 0 && turned > 0.55) veilTo = 1; if (veil >= 1) { const k = chosen; chosen = -1; outdoors(); travel(k); here = 0; setRail(0, 0); pos = -25; goal = HALT; v = 5; chain = 0; phase = 'enter'; t = 0; puffs.length = 0; press.clear(); turned = 9; veilTo = 0; save(); view(0, true); } }
  let came = 0; // 着いてからの秒数
  function enter(dt) { // 始発駅に、ひとりでに着く
    const left = HALT - pos, old = pos; if (left > 0.004) { came = 0; v = Math.min(5, Math.sqrt(2 * 1.5 * left) + 0.08); pos = Math.min(HALT, pos + v * dt); if (Math.floor(pos / 0.5) !== Math.floor(old / 0.5)) { sound.chuff(left < 6 ? 0.3 : 0.6, chuffN++ % 4 === 0, false); puff(0.9); } if (Math.floor(pos / 1.5) !== Math.floor(old / 1.5)) sound.joint(true, v); if (old < -9 && pos >= -9) toot(); return; }
    if (!came) { v = 0; tooted = 0; sound.steam(); KIT.sound(523, 0.5, 'triangle', 1.01); any(PEOPLE) && sound.voice(any(PEOPLE)); } came += dt; if (came > 1.1) { pos = HALT; toBoard(); }
  }
  function cardsDraw(dt) {
    cards.forEach((q, k) => {
      const on = phase === 'course'; q.rim.visible = q.face.visible = on; if (q.pic) q.pic.visible = on; if (!on) return; const b = cardBox(k), key = `${Math.round(b.w)},${Math.round(b.h)}`, mine = chosen === k, lose = chosen >= 0 && !mine, x = b.x + b.w / 2, y = b.y + b.h / 2;
      if (q.key !== key) { q.key = key; for (const [m, e] of [[q.rim, 0], [q.face, 7]]) { m.geometry.dispose(); m.geometry = q.rect(b.w / 2 - e, b.h / 2 - e, 26 - e); } }
      if (!q.pic) { const geo = COURSES[k].poster(); geo.computeBoundingBox(); const c = geo.boundingBox.getCenter(V3()), z = geo.boundingBox.getSize(V3()); geo.translate(-c.x, -c.y, -c.z); q.w = z.x; q.h = z.y; q.pic = new THREE.Mesh(geo, material); world3.add(q.pic); }
      q.s += ((mine ? 1.05 : lose ? 0.8 : 1 + Math.sin(clock * 2.6 + k * Math.PI) * 0.012) - q.s) * Math.min(1, dt * 12); const e = Math.min(1, t / 0.35), s = q.s * (0.6 + 0.4 * ease(e)), D = 2.3, far = [D + 1.02, D + 1]; [q.rim, q.face].forEach((m, i) => { float(m, x, y, far[i]); m.scale.setScalar(s * perPx(far[i])); m.quaternion.copy(camera.quaternion); m.material.opacity = lose ? 0.4 : 1; });
      const z = Math.min((b.w * 0.84) / q.w, (b.h * 0.66) / q.h) * s * perPx(D); float(q.pic, x, y - b.h * 0.07, D); EU.set(0.14, Math.sin(clock * 1.1 + k * 2) * 0.28, 0); q.pic.quaternion.copy(camera.quaternion).multiply(TILT.setFromEuler(EU)); q.pic.scale.setScalar(z); q.pic.visible = !lose;
    });
  }
  function title() { // 起動したときだけ出る。町を、見本の列車が走っている
    travel(0); scene = 'play'; phase = 'title'; t = 0; yard = true; here = 1; setRail(1, 0); for (const k of [3, 1, 2, 0]) addPart(k); ['客車', 'おしろ', '花車', 'ケーキ号'].forEach((k, i) => { addCar(k, COLORS[(i * 2 + 1) % 7]); const c = cars[i]; SEATS[k].slice(0, 2).forEach((seat, j) => { const q = { kind: takes(c) === 'cargo' ? 'りんご' : PEOPLE[(i * 2 + j) % PEOPLE.length], seat, from: -1 }; q.o = body(q.kind); c.riders.push(q); land({ r: q, c }); }); }); pos = 16; life.soon(1.5);
  }
  function parade(dt) { // スタート画面の列車。押されたら、幕が閉じてゲームが始まる
    v = 2.3; const old = pos; pos += v * dt; if (Math.floor(pos / 0.5) !== Math.floor(old / 0.5)) puff(0.9); if (pos >= railLength() + HALT) { ways[here] = way(); here++; setRail(here, here % 2); pos = HALT; }
    if (veil >= 1) { veilTo = 0; boarded = 0; begin(); if (kept2) { restore(kept2); kept2 = null; } view(0, true); }
  }
  const startBox = () => box('はじめる', L.start, L.S * 1.5, L.S);

  /* --- 分かれ道。行き先の絵をたたくと、線路が切りかわり、そのまま出発する --- */
  let turned = 9, turns = 0, picked = false; // 線路が切りかわってからの秒数 / 行き先を選び、出発を待っている
  const early = () => picked || (phase === 'ride' && pos < FORK); // 選んだ線路を、矢印で見せている間
  function toGate() { picked = false; clear(); goodbye(); calm(); yard = true; phase = 'gate'; t = 0; save(); }
  function choose(to) { if (last()) to = 0;
    setRail(here, to); goal = railLength() + HALT; turned = 0; turns++; picked = true; scene = 'play';
    sound.clank(); KIT.sound(to ? 660 : 494, 0.35, 'triangle', 1.02); shock = 0; if (navigator.vibrate) navigator.vibrate(30); const q = badgeSpot()[to]; KIT.react(q.x, q.y, '#fff3b0', 18); KIT.react(q.x, q.y, '#8fe0a8', 12);
  }
  // 行き先の札: 2つの道の先に浮かぶ。「次へ」と同じ緑で囲む。押すと出発する
  const disc = (c) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: c, fog: false, depthWrite: false, transparent: true })); m.visible = false; world3.add(m); return m; }, plates = [0, 1].map((r) => ({ rim: disc('#3a9d5d'), face: disc('#fffaf0'), s: 1 })); plates.forEach((p) => { p.rim.renderOrder = 1; p.face.renderOrder = 2; });
  // 札は大きなボタンでもある。触れる範囲が重ならないよう離して置く
  const badgeSpot = () => { const q = [0, 1].map(signSpot), g = L.S / 2 + 12, h = L.S / 2, m = Math.max(L.l + g + h, Math.min(KIT.w - g - h - 8, (q[0].x + q[1].x) / 2)), y = Math.max(h + 2, Math.min(L.low - h - 4, (q[0].y + q[1].y) / 2)); return last() ? [{ x: m, y }, { x: m, y }] : [{ x: m + g, y }, { x: m - g, y }]; };
  const roads = () => (last() ? [box('車庫', badgeSpot()[0])] : badgeSpot().map((p, r) => box(['道（手前）', '道（奥）'][r], p)));
  function badges(dt) {
    world.signs.flat().forEach((q) => { q.badge.visible = false; }); nightSign.badge.visible = false; const any2 = atGate(), at = any2 && badgeSpot();
    plates.forEach((p, r) => {
      const on = any2 && !(last() && r); p.rim.visible = p.face.visible = on; if (!on) return; const mine = picked && r === way(), lose = picked && !mine, sign = last() ? nightSign : signOf(r), q = sign.badge, w = perPx(DEEP), pop = mine && turned < 0.5 ? Math.sin((turned / 0.5) * Math.PI) * 0.22 : 0; p.s += ((mine ? 1.1 : lose ? 0.55 : 1 + Math.sin(clock * 3.2 + r * Math.PI) * 0.045) - p.s) * Math.min(1, dt * 12); const R = 58 * (p.s + pop);
      if (q.parent !== world3) world3.add(q); q.visible = true; float(p.rim, at[r].x, at[r].y, DEEP + 0.32); float(p.face, at[r].x, at[r].y, DEEP + 0.31); float(q, at[r].x, at[r].y, DEEP); p.rim.scale.setScalar(R * perPx(DEEP + 0.32)); p.face.scale.setScalar(R * 0.88 * perPx(DEEP + 0.31)); for (const m of [p.rim, p.face]) m.quaternion.copy(camera.quaternion);
      EU.set(0.2, Math.sin(clock * 2.2 + r) * 0.35, 0); q.quaternion.copy(camera.quaternion).multiply(TILT.setFromEuler(EU)); q.scale.setScalar((R * 1.3 * w) / sign.big);
    });
  }
  const nightSign = { badge: shedBadge(), big: 1.5 }; // 夜の行き先は、車庫だけ
  const signOf = (r) => world.signs[here % 3][r], signSpot = (r) => { const q = signOf(r); return project(V3(Math.floor(here / 3) * LEG * 3 + q.x, q.m.position.y + 2, q.z)); };

  /* --- 車庫に帰る: 終点で全員降りて写真をとる → 空の列車で出る → 車庫に入れる → 明かりを消す → きょうのれっしゃ --- */
  function leave() { clear(); sweep(); picked = false; phase = 'leave'; t = 0; v = 0; press.clear(); toot(); }
  function enterShed() {
    out.forEach((p) => world3.remove(p.o)); out = [];
    indoors(false); sound.hornOff(); hornAt = -9; puffs.length = 0; pos = -9; goal = 0; v = 1.4; throttle = 0; lastPress = 9; press.clear(); phase = 'park'; t = 0; veilTo = 0; view(0, true);
  }
  function park(dt) { // 車庫の中は、ゆっくり。最後はひとりでに止まる
    const held = new Set(press.values()), left = goal - pos, old = pos; lastPress = held.has('アクセル') ? 0 : lastPress + dt; throttle = Math.max(0, Math.min(1, 1 - (lastPress - 0.25) / 0.35));
    const want = Math.min(throttle * 3.2, Math.sqrt(2.4 * Math.max(0, left)) + 0.06); v += Math.max(-1.6 * dt, Math.min(2.2 * dt, want - v)); if (left < 3) v = Math.max(v, Math.min(0.9, want || 0.9, Math.sqrt(2.4 * left) + 0.06)); v = Math.min(v, Math.sqrt(2.4 * Math.max(0, left)) + 0.06); pos = Math.min(goal, pos + v * dt);
    if (Math.floor(pos / 0.5) !== Math.floor(old / 0.5)) { sound.chuff(Math.max(0.2, throttle * 0.6), chuffN++ % 4 === 0, false); puff(0.6); } if (Math.floor(pos / 1.5) !== Math.floor(old / 1.5)) sound.joint(true, v);
    if (goal - pos < 0.01) { pos = goal; v = throttle = 0; press.clear(); phase = 'parked'; t = 0; tooted = 0; shock = 0; shot1 = !!album; sound.steam(); KIT.sound(523, 0.5, 'triangle', 1.01); cars.flatMap((c) => c.riders).slice(0, 2).forEach((q, i) => sound.voice(q.kind, i)); }
  }
  let shot1 = false, shotAt = 0;
  /* --- 終わり方: 明かりが消える → 花火と風船で大きくおいわい → ゆっくり暗くなって、おしまい。もう一度遊ぶには、足し算を1問解く --- */
  function goodnight() { phase = 'dark'; t = 0; press.clear(); KIT.sound(300, 0.12, 'square', 0.7); }
  const HUES = ['#ff5a5f', '#ffb400', '#ffe14d', '#3ecf8e', '#4db5ff', '#b388ff', '#ff8fc7'], rnd = (a, b) => a + Math.random() * (b - a);
  let show = { shells: [], stars: [], balloons: [], paper: [], next: 0, glow: 0, n: 0, lit: 9, bits: [] };
  function party() { phase = 'party'; t = 0; tooted = 0; show = { shells: [], stars: [], balloons: [], paper: [], next: 0, glow: 0, n: 0, lit: 9, bits: [] }; sound.fanfare(); sound.cheer(); for (let i = 0; i < 20; i++) show.balloons.push({ x: (((i * 7) % 20) + 0.5) / 20 + rnd(-0.02, 0.02), y: 1.1 + i * 0.07, v: rnd(0.17, 0.27), r: rnd(0.06, 0.095) * KIT.h, c: HUES[i % 7], p: rnd(0, 6) }); }
  // 花火が開くのは、画面全体で1秒に3回まで（TUNING.flash 秒に1回）。同時に開くのは1回と数える。激しい点滅を避けるため
  const mayBurst = () => show.lit >= TUNING.flash || show.lit < 0.001;
  function burst(x, y, big) { show.lit = 0; const c = any(HUES), c2 = any(HUES), n = big ? 46 : 26, s = (big ? 1.35 : 0.8) * KIT.h; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = i % 2 ? 1 : 0.58; show.stars.push({ x, y, vx: Math.cos(a) * s * k, vy: Math.sin(a) * s * k, t: 0, life: rnd(1.1, 1.7), c: i % 2 ? c : c2, front: t > TUNING.party - 2.6 }); } show.glow = 1; if (show.stars.length > 300) show.stars.splice(0, show.stars.length - 300); }
  /* 風船をたたくと、パンと割れる。指で狙いやすいよう、見た目より広く当てる。割れた分は、また下から上がってくる */
  const where = (b) => ({ x: b.x * KIT.w + Math.sin(clock * 1.3 + b.p) * 12, y: b.y * KIT.h });
  function popAt(x, y) {
    let best = null, far = 1e9; for (const b of show.balloons) { const p = where(b), q = Math.hypot(p.x - x, p.y - y); if (p.y - b.r < KIT.h && q < Math.max(63, b.r * 1.3) && q < far) { far = q; best = b; } } if (!best) return false;
    const p = where(best), calm = t > TUNING.party; show.bits.push({ x: p.x, y: p.y, r: best.r, c: best.c, t: 0, a: rnd(0, 6) }); for (let i = 0; i < (calm ? 0 : 7); i++) show.paper.push({ x: p.x + rnd(-1, 1) * best.r, y: p.y + rnd(-1, 1) * best.r, v: rnd(70, 130), p: rnd(0, 6), c: any(HUES), w: rnd(7, 12) });
    sound.pop(1.5 - best.r / KIT.h * 7); KIT.feedback++;
    if (t < TUNING.party - 2) Object.assign(best, { x: rnd(0.05, 0.95), y: 1.15 + rnd(0, 0.25), v: rnd(0.17, 0.27), c: any(HUES) }); else show.balloons.splice(show.balloons.indexOf(best), 1); return true;
  }
  function revel(dt) {
    const end = TUNING.party, W = KIT.w, H = KIT.h; show.next -= dt; show.glow = Math.max(0, show.glow - dt * 1.6); show.lit += dt;
    if (t < end && show.next <= 0) { // 最後は、左右から2発ずつ、たてつづけに上がる
      const fin = t > end - 2.6, e = show.n++ % 2 ? 1 : -1, up = (q) => show.shells.push({ x: W / 2 + q * rnd(W * 0.18, W * 0.42), y: H, to: rnd(H * 0.14, H * 0.5), t: 0, big: fin || show.n % 3 === 0 }); up(e); if (fin) up(-e); else sound.rocket(); show.next = fin ? 0.4 : rnd(0.38, 0.65);
    }
    for (const q of show.shells) { q.t += dt; if (q.t >= 0.55 && mayBurst()) { q.done = true; burst(q.x, q.to, q.big); sound.boom(q.big); } } show.shells = show.shells.filter((q) => !q.done);
    for (const q of show.stars) { q.t += dt; const k = Math.exp(-2.2 * dt); q.vx *= k; q.vy = q.vy * k + 60 * dt; q.x += q.vx * dt; q.y += q.vy * dt; } show.stars = show.stars.filter((q) => q.t < q.life);
    for (const b of show.balloons) { b.y -= b.v * dt; if (b.y < -0.25 && t < end - 2) b.y = 1.2; } for (const q of show.bits) q.t += dt; show.bits = show.bits.filter((q) => q.t < 0.75);
    if (t > 1 && t < end && show.paper.length < 170) for (let i = 0; i < 3; i++) show.paper.push({ x: rnd(0, W), y: -12, v: rnd(70, 130), p: rnd(0, 6), c: any(HUES), w: rnd(7, 12) });
    for (const q of show.paper) { q.y += q.v * dt; q.x += Math.sin(clock * 2 + q.p) * 30 * dt; } show.paper = show.paper.filter((q) => q.y < H + 20);
    if (t < end) { if (tooted > 0.85) tooted = 0; if (Math.floor(t / 3) !== Math.floor((t - dt) / 3)) { sound.cheer(); guests.slice(0, 3).forEach((q, i) => sound.voice(q, i)); } }
    if (t >= end && t - dt < end) sound.farewell();
    if (t >= end + TUNING.fade) finish();
  }
  let closed = 0, opened = false; // 終わった時刻 / スタート画面を出したか。画面の向きが変わっても、始めからにならない
  /* --- もう一度の逃げ道: おしまいの少しあと、すみに小さく「もう いっかい」。一桁の足し算に正解すると、機関車の組み立てから始まる。時間切れはない。答えは消して直せる。まちがえると、数えられる丸が出る。3回まちがえたら、おしまいの画面に戻る --- */
  let quiz = null, asked = '';
  const offerOn = () => phase === 'over' && t > TUNING.again && !veilTo;
  const againBox = () => ({ id: 'もう いっかい', x: KIT.w - 176, y: KIT.h - 130, w: 170, h: 126 });
  function ask() {
    let a, b; do { a = 2 + Math.floor(Math.random() * 8); b = 2 + Math.floor(Math.random() * 8); } while (a + b < TUNING.sumMin || a + b > TUNING.sumMax || a + b === 10 || /* 小さい画面では「0」のボタンを置けない */ `${a}+${b}` === asked); asked = `${a}+${b}`; // 続けて同じ問題は出さない
    quiz = { a, b, got: '', wrong: 0, judge: 0, bye: 0, shake: 9, hit: null, hitT: 9 }; phase = 'quiz'; t = 0; KIT.sound(523, 0.2, 'triangle', 1.2);
  }
  const typed = () => quiz.got.length >= String(quiz.a + quiz.b).length;
  const keys = () => { // 数字と「けす」。数字がそろったら、「けす」と「こたえあわせ」の2つだけになる
    const W = KIT.w, h = Math.max(126, Math.min(140, KIT.h * 0.34)), y0 = KIT.h - h * 2; if (quiz.judge > 0 || quiz.bye > 0) return [];
    if (typed()) { const w = Math.min(300, W / 2 - 24); return ['けす', 'こたえあわせ'].map((id, i) => ({ id, x: W / 2 + (i ? 12 : -12 - w), y: y0 + h * 0.3, w, h: h * 1.25 })); }
    const wide = W >= 756, n = wide ? 6 : 5, w = Math.min(150, W / n), x0 = (W - w * n) / 2, at = (i) => ({ x: x0 + (i % 5) * w, y: y0 + Math.floor(i / 5) * h, w, h }), list = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d, i) => ({ id: String(d), ...at(i) }));
    return wide ? [...list, { id: '0', ...at(9) }, { id: 'けす', x: x0 + w * 5, y: y0, w, h: h * 2 }] : [...list, { id: 'けす', ...at(9) }];
  };
  function press1(n, x, y) {
    const q = quiz; if (q.judge > 0 || q.bye > 0) return; q.hit = n; q.hitT = 0; KIT.react(x, y, '#ffe08a', 6);
    if (n === 'けす') { KIT.sound(q.got ? 330 : 220, 0.12, 'triangle', 0.8); q.got = q.got.slice(0, -1); return; } // 1文字ずつ消える
    if (n === 'こたえあわせ') { q.judge = 0.45; KIT.sound(523, 0.2, 'triangle', 1.2); return; }
    KIT.sound(392 + Number(n) * 30, 0.14, 'triangle', 1.02); q.got += n;
  }
  function think(dt) {
    const q = quiz; q.shake += dt; q.hitT += dt;
    if (q.judge > 0 && (q.judge -= dt) <= 0) {
      if (Number(q.got) === q.a + q.b) { phase = 'right'; t = 0; [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => KIT.sound(f, 0.3, 'triangle', 1), i * 110)); sound.cheer(); }
      else { q.wrong++; q.shake = 0; KIT.sound(262, 0.25, 'sine', 0.94); if (q.wrong >= TUNING.tries) q.bye = 2.2; else q.got = ''; }
    }
    if (q.bye > 0 && (q.bye -= dt) <= 0) { phase = 'over'; t = 0; quiz = null; } // 3回まちがえたら、月の画面へ
  }
  function restart() { // もう一度。車庫から出て、機関車の組み立てから
    quiz = null; closed = 0; outdoors(); album = null; shot1 = false; picked = false; KIT.over = KIT.wake = false; KIT.log.replays++; scene = 'play'; press.clear(); life.clear(); boarded = 0; begin(); view(0, true); veilTo = 0;
  }
  function finish() { phase = 'over'; scene = 'end'; t = 0; closed = Date.now(); KIT.over = KIT.wake = true; KIT.log.finished++; sound.hornOff(); show.stars = []; show.paper = []; show.balloons = []; show.bits = []; save(); }
  const gloom = () => (['over', 'quiz', 'right'].includes(phase) ? 1 : phase === 'party' ? ease(Math.max(0, Math.min(1, (t - TUNING.party) / TUNING.fade))) : 0); // 画面全体の暗さ
  function homing(dt) {
    if (phase === 'leave') { v = Math.min(2.6, v + dt * 1.8); const old = pos; pos += v * dt; if (Math.floor(pos / 0.5) !== Math.floor(old / 0.5)) { sound.chuff(0.5, chuffN++ % 4 === 0, false); puff(1); } if (t > 1) veilTo = 1; if (veil >= 1) enterShed(); }
    else if (phase === 'park') park(dt);
    else if (phase === 'parked') { if (!shot1 && t > 1.3 && steady()) { shot1 = true; shoot = true; flash = 0; tooted = 0; sound.shutter(); } if (album && t > 12) goodnight(); } // 触らなくても、先へ進む
    else if (phase === 'dark') { lamp = Math.max(0, 1 - t / 0.9); if (t > 1.5) party(); }
    else if (phase === 'party') { revel(dt); lamp = 0.28 + show.glow * 0.5; }
  }
  const canDim = () => album && t > 1.2; // 車庫に入った列車を、少し眺めてから
  const bulb = () => box('明かり', { x: Math.min(L.xr - L.S / 2, KIT.w / 2 + L.S * 1.2), y: L.yb });
  // 写真と、きょう通った道・助けた物のシール。3Dの絵を写し取って使う
  const mini = new THREE.Scene(); mini.background = new THREE.Color('#fff6df'); mini.add(new THREE.HemisphereLight('#ffffff', '#cdbf9f', 2.4)); const miniSun = new THREE.DirectionalLight('#fff3d8', 1.8); miniSun.position.set(2, 4, 5); mini.add(miniSun); const miniCam = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
  function sticker(geo, mat = material) {
    const m = new THREE.Mesh(geo, mat), px = 120, k = gl.getPixelRatio(), c = document.createElement('canvas'); geo.computeBoundingSphere(); const b = geo.boundingSphere; mini.add(m); miniCam.position.copy(b.center).add(V3(0.45, 0.32, 1).normalize().multiplyScalar(b.radius * 4.4)); miniCam.lookAt(b.center); miniCam.updateMatrixWorld();
    const g0 = GLOW.value; GLOW.value = 0; gl.setViewport(0, 0, px, px); gl.setScissor(0, 0, px, px); gl.setScissorTest(true); gl.render(mini, miniCam); gl.setScissorTest(false); gl.setViewport(0, 0, KIT.w, KIT.h); GLOW.value = g0; mini.remove(m);
    c.width = c.height = Math.floor(px * k); c.getContext('2d').drawImage(gl.domElement, 0, gl.domElement.height - c.height, c.width, c.height, 0, 0, c.width, c.height); return c;
  }
  function takePhoto() {
    const src = gl.domElement, k = src.width / KIT.w, near0 = span(pos - cars.length - 0.6, pos + 0.75, 1.75), ps = (inShed ? near0 : [...near0, ...near0.map((p) => p.clone().setY(0).add(V3(0, 0, 1.8)))]).map(project), xs = ps.map((p) => p.x), ys = ps.map((p) => p.y), f = frame(), want = f.pw / f.ph; let x0 = Math.min(...xs) - 12, x1 = Math.max(...xs) + 12, y0 = Math.min(...ys) - 14, y1 = Math.max(...ys) + 22, w = x1 - x0, h = y1 - y0;
    if (w / h > want) { const d = w / want - h; y0 -= d * 0.6; h += d; } else { const d = h * want - w; x0 -= d / 2; w += d; } w = Math.min(w, KIT.w); h = Math.min(h, KIT.h); x0 = Math.max(0, Math.min(KIT.w - w, x0)); y0 = Math.max(0, Math.min(KIT.h - h, y0));
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d').drawImage(src, x0 * k, y0 * k, w * k, h * k, 0, 0, c.width, c.height);
    const seen = [...new Map(log.roads.map((q) => [q.join(), q])).values()].map(([a, b]) => sticker(world.signs[a][b].badge.geometry)), met = [...new Set(log.jams)].filter((q) => q !== C.call.kind).slice(0, 5).map((q) => sticker(PEOPLE.includes(q) ? rider(q).stand : C.jam(q)));
    album = { photo: c, seen, met, person: log.person, cargo: log.cargo };
  }

  /* --- 触れるもの --- */
  const box = (id, p, w = L.S, h = L.S) => ({ id, x: p.x - w / 2, y: p.y - h / 2, w, h });
  const inside = (r, x, y, m = 0) => x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m;
  const pedals = () => [{ x: L.l + L.S / 2, y: L.yb }, { x: L.l + L.S * 1.5, y: L.yb }, { x: L.xr, y: L.yb }, { x: L.l + L.S / 2, y: Math.min(L.top + L.S / 2, L.yb - L.S) }];
  const controls = () => ['ブレーキ', '汽笛', 'アクセル', '駅へ戻る'].map((id, i) => box(id, pedals()[i]));
  const ends = () => (last() ? [] : scene === 'end' ? ['つなぎ直す', '乗せる'] : ['乗せる']).map((id, i, a) => box(id, { x: KIT.w / 2 + (i - (a.length - 1) / 2) * L.S * 1.2, y: L.yb }));
  const goalPoint = () => phase === 'board' ? board4() : railAt(joint()).add(yard ? V3(0, 0.4, 0) : V3(1, 0.55, 0));
  const board4 = () => { const g = held ?? queue.find((q) => q?.demo) ?? waiters().find((q) => settledQ(q) && open(q.type).length), c = (g && open(g.type)[0]) ?? cars[0]; return V3(0, 0.6, 0).add(c.obj.position); }; // 次に乗せる車両
  const aim = () => { const p = project(goalPoint()), h = L.S / 2; return { x: Math.max(L.l + h, Math.min(L.xr - L.S, p.x)), y: Math.max(h, Math.min(L.low - h, p.y)) }; }; // 運ぶ先。画面からはみ出さない
  const settled = (c) => c && Math.hypot(c.x - L.slots[c.slot].x, c.y - L.slots[c.slot].y) < 2;
  const waiters = () => queue.filter(Boolean), zoneBox = (i) => box(['お客さん', '荷物'][i], L.zones[i], L.zones[i].w, L.zones[i].h);
  function targets() {
    if (phase === 'enter') return []; if (phase === 'course') return chosen < 0 && t > 0.4 && steady() ? [...COURSES.map((_, k) => cardBox(k)), box('つなぐ', L.undo2)] : [];
    if (phase === 'park') return controls().filter((c) => c.id === '汽笛' || c.id === 'アクセル'); if (phase === 'parked') return canDim() ? [bulb()] : []; if (phase === 'title') return veilTo ? [] : [startBox()]; if (phase === 'over') return offerOn() ? [againBox()] : []; if (phase === 'quiz') return keys(); if (['leave', 'dark', 'party', 'right'].includes(phase)) return [];
    if (atGate()) return picked ? [] : [...ends(), ...roads()];
    if (phase === 'ride') { const j = waiting(); return j ? [...controls().filter((c) => c.id === '汽笛' || c.id === '駅へ戻る'), box(j.kind, jamSpot(j))] : controls(); }
    if (phase === 'board') return held || !steady() || !waiters().every(settledQ) ? [] : [...waiters().map((g) => zoneBox(g.slot)), ...(waiters().length ? [box('乗せる場所', aim())] : []), box('つなぐ', L.undo), box('道を選ぶ', L.go)];
    if ((phase !== 'ready' && phase !== 'build' && phase !== 'built') || grab || !steady() || !tray.every(settled)) return [];
    const list = !tray.length ? [] : [...tray.map((c, i) => box((phase === 'build' ? '部品' : '車両') + (i + 1), c)), box('つなぐ場所', aim())];
    if (canUndo()) list.push(box('取り外す', L.undo));
    if (phase === 'built') list.push(box('貨車へ', L.go));
    if (canGo()) list.push(box(morn ? 'コースへ' : '乗せる', L.go));
    return list;
  }

  function couple() { grab = null; from = { p: loose.obj.position.clone(), q: loose.obj.quaternion.clone(), s: loose.obj.scale.x, build: phase === 'build' }; phase = 'snap'; t = 0; }
  function sparkle(p, color) { KIT.react(p.x, p.y, '#fff3b0', 16); KIT.react(p.x, p.y, color, 8); }
  function clank() {
    const m = loose.mesh, p = project(loose.obj.position), n = from.build ? step : cars.length; m.castShadow = m.receiveShadow = true;
    world3.remove(loose.obj); tray[loose.slot] = null; hole = loose.slot;
    if (from.build) { m.position.set(0, 0, 0); loco.add(m); loco.parts.push(m); design.push(loose.kind); step++; tray.forEach(drop); tray = []; setGhost(null); }
    else addCar(loose.kind, loose.color, m);
    save();
    sparkle(p, loose.color); sound.clank(); KIT.sound(330 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19][n % 12] / 12), 0.35, 'triangle', 1.02);
    if (navigator.vibrate) navigator.vibrate(25);
    loose = null; phase = 'clank'; t = 0; shock = 0;
  }
  function puff(big) { X.set(0.33, 1.32, 0).applyMatrix4(loco.matrixWorld); if (inTunnel(X.x)) return; puffs.push({ p: X.clone(), t: 0, big, w: Math.random() - 0.5 }); if (puffs.length > PUFFS) puffs.shift(); }
  function toot() { tooted = 0; hornAt = clock; sound.hornOn(); const j = phase === 'ride' && plan.find((q) => !q.done); if (j && byHorn(j) && j.stop - pos < 6) help(j); else if (way() && phase === 'ride' && Math.abs(near(C.call.x, xAt(pos)) - xAt(pos)) < 14 && world.callWhale()) callSound(); } // 近くにいれば、汽笛に応える
  function depart() { clear(); start = pos; goal = railLength() + HALT; cheered = false; tray.forEach(drop); tray = []; picked = false; plot(); phase = 'ride'; brake = false; t = 0; v = 0; throttle = 0; lastPress = 9; press.clear(); setGhost(null); life.soon(2 + Math.random() * 3); toot(); save(); }

  /* --- 道中の出来事。列車は手前で自然に止まり、どれも触れば必ず通れる。時間制限や失敗はない --- */
  const callSound = () => { if (course) { sound.rocket(); [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => KIT.sound(f, 0.25, 'triangle', 1.02), 250 + i * 130)); } else sound.splash(); }; // くじら / 竜
  const BEASTS = ['うし', 'ひつじ', 'にわとり', 'ひつじ雲'], HORNS = [...BEASTS, 'くじら', 'りゅう', 'かみなり'], CRY = { ひつじ雲: 'ひつじ' }; // 汽笛で片づくもの
  let plan = [], bagJ = [], pull = null, solved = 0; // plan=この区間で起きること / pull=木をつかんでいる指
  const shape = (kind) => { const m = new THREE.Mesh(C.jam(kind), material); m.castShadow = m.receiveShadow = true; world3.add(m); return m; };
  const waiting = () => (phase === 'ride' ? plan.find((j) => j.met && !j.done) : null), coming = () => plan.find((j) => !j.done || j.after < 0.9);
  function sweep() { plan.forEach((j) => { j.list.forEach((q) => world3.remove(q.o)); if (j.arch) world3.remove(j.arch); j.extra?.forEach((m) => world3.remove(m)); }); plan = []; pull = null; }
  function draw1() { // 同じ出来事が続かないように、袋から順に引く
    const ok = (k) => k !== '迷子' || open('person').length > 0; if (!bagJ.some(ok)) bagJ = C.bag.map((k) => ({ k, o: Math.random() })).sort((a, b) => a.o - b.o).map((q) => q.k); return bagJ.splice(bagJ.findIndex(ok), 1)[0];
  }
  function plot() { // 出発のたびに、何がどこで起きるかを決める
    sweep(); legs++; const k = here % 3, r = way(), whale = k === 2 && r === 1, own = C.own?.[k][r]; if (whale) put(C.call.kind, C.call.x - k * LEG + C.call.sign);
    const at = C.PLACES[k][r].map((u) => ({ u, o: Math.random() })).sort((a, b) => a.o - b.o).slice(0, whale ? (Math.random() < 0.5 ? 1 : 0) : legs > 1 && Math.random() < 0.45 ? 2 : 1); at.forEach(({ u }, i) => put(!i && own ? own : draw1(), u)); /* 雲の上では、道ごとに決まった出来事が1つある */ plan.sort((a, b) => a.s - b.s);
  }
  function put(type, u) {
    const s = sAt(here * LEG + u), p = railAt(s), snow = !course && here % 3 === 0 && way() === 1 && u < 50, kind = type === '動物' ? any(['うし', 'うし', 'ひつじ', 'にわとり']) : type === '岩' && snow ? '雪玉' : type, j = { kind, u, s, p, stop: s - 1.75, list: [], met: false, done: false, after: 0, wait: 0, bump: 9, pull: 0 };
    const add = (o, x, z, ry = 0, size = 1, y = 0.1) => { const q = { o, x, y, z, ry, size, t: -1, r: Math.random() * 6 }; j.list.push(q); return q; };
    if (kind === 'かみなり') { const q = add(shape(kind), 0, -0.1, 0, 1.25, 0.25); q.o.castShadow = false; }
    else if (kind === 'ほし') [[0.1, -0.85], [0.35, 0], [0, 0.85]].forEach(([x, z], i) => add(shape(kind), x, z, [0.25, -0.2, 0.15][i], 1.05, 0.08 + (i === 1 ? 0.3 : 0)));
    else if (kind === 'わたあめ') [[0, -0.5, 0], [0.1, 0.45, 0], [0, 0, 0.62]].forEach(([x, z, y], i) => add(shape(kind), x, z, i * 0.7, 1.15, y + 0.05));
    else if (kind === 'ききゅう') add(shape(kind), 0, 0, 0.3, 1.15, 0.05);
    else if (kind === 'あめ雲') { add(shape(kind), 0, -0.2, 0, 1.25, 0.35); j.arch = new THREE.Mesh(C.jam('にじの門'), material); j.arch.visible = false; world3.add(j.arch); }
    else if (BEASTS.includes(kind)) { const n = any([1, 2, 2, 3]); for (let i = 0; i < n; i++) add(shape(kind), i * 0.28, (i - (n - 1) / 2) * 0.95, kind === 'うし' ? any([0.5, -0.4, 2.7]) : any([0, 0.6, -0.6]), kind === 'うし' ? 1.15 : 1.5); }
    else if (kind === '木') add(shape('木'), 0, 0, 0.12);
    else if (kind === '岩' || kind === '雪玉') [[0, -0.42, 0], [0.1, 0.36, 0], [-0.05, -0.02, 0.44]].forEach(([x, z, y], i) => add(shape(kind), x, z, i * 2, 1.25, y + 0.05));
    else if (kind === '迷子') { const who = any(PEOPLE), o = new THREE.Group(), m = new THREE.Mesh(rider(who).stand, material); m.castShadow = true; o.add(m); o.m = m; world3.add(o); const q = add(o, -0.5, 1.05, 0.2, 1.35, 0); q.who = who; }
    else { // くじらの標識。上の信号が、赤から緑に変わる
      const m = new THREE.Mesh(jamSign[course] ??= C.sign(), material); add(m, 0, -1.3, 0, 1.4, 0); world3.add(m); j.extra = ['#ff3b30', '#39d353'].map((c, i) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), new THREE.MeshBasicMaterial({ color: '#333' })); l.userData = { on: c, x: i ? 0.38 : -0.38 }; world3.add(l); return l; });
    }
    plan.push(j); return j;
  }
  const jamSign = [];
  const byHorn = (j) => HORNS.includes(j.kind);
  const jamSpot = (j) => { const p = project(V3(0, j.kind === C.call.kind ? 0.6 + course : ['かみなり', 'あめ雲', 'ききゅう'].includes(j.kind) ? 0.9 : 0.5, j.kind === C.call.kind ? C.call.z - j.p.z : j.kind === '迷子' ? 1 : 0).add(j.p)), h = L.S / 2; return { x: Math.max(L.l + L.S + h + 6, Math.min(L.xr, p.x)), y: Math.max(h + 2, Math.min(L.low - h - 2, p.y)) }; }; // 触れる範囲。ボタンと重ならない
  function meet(j) { j.met = brake = true; v = throttle = 0; sound.squeal(2.5); sound.steam(); if (j.kind === '迷子') sound.voice(j.list[0].who, 2); else if (j.kind === 'かみなり') sound.boom(false); else if (byHorn(j) && j.kind !== C.call.kind) sound.voice(CRY[j.kind] ?? j.kind); }
  // 触るか、汽笛を鳴らすたびに、1つ片づく
  function help(j) {
    if (j.done || j.wait > 0) return; const left = j.list.filter((q) => q.t < 0), q = left[left.length - 1], at = (o) => project(o.position); j.bump = 0; if (navigator.vibrate) navigator.vibrate(18);
    if (j.kind === C.call.kind) { j.wait = course ? 2.4 : 1.5; { world.callWhale(); callSound(); cars.flatMap((c) => c.riders).slice(0, 2).forEach((p, i) => sound.voice(p.kind, i)); } return; }
    if (!q) return;
    if (j.kind === '迷子') { const c = open('person')[0]; q.t = 0; j.wait = 0.8; j.who = q.who; if (!c) return; log.person++; const o = q.o; j.list = []; const p = { kind: q.who, o, seat: SEATS[c.kind][c.riders.length], from: here }; c.riders.push(p); hops.push({ r: p, c, t: 0, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.x, n: chain++ }); sound.voice(q.who, 3); return; }
    q.t = 0; q.way = q.z > 0.1 || left.length % 2 ? 1 : -1; if (['かみなり', 'あめ雲', 'ほし', 'わたあめ', 'ききゅう'].includes(j.kind)) { soft(j, q, j.list.length - left.length); if (left.length === 1) j.wait = { かみなり: 1.3, あめ雲: 1.5, ききゅう: 0.9 }[j.kind] ?? 0.6; return; } if (j.kind === '木' || j.kind === '岩' || j.kind === '雪玉') { sound.knock(j.list.length - left.length); sparkle(at(q.o), j.kind === '雪玉' ? '#dff0fa' : j.kind === '木' ? '#7cc257' : '#b8b9b2'); } else sound.voice(CRY[j.kind] ?? j.kind, j.list.length - left.length);
    if (left.length === 1) j.wait = 0.6; else KIT.sound(440 * 2 ** ((j.list.length - left.length) / 6), 0.16, 'triangle', 1.2);
  }
  function soft(j, q, n) { // 雲の上の物が片づくとき
    const p = project(q.o.position); sparkle(p, { かみなり: '#ffffff', あめ雲: '#9fd8fb', ほし: '#ffe680', わたあめ: '#ffb3cf', ききゅう: '#ff8f9c' }[j.kind]);
    if (j.kind === 'かみなり') { q.o.geometry = C.jam('にこにこ雲'); [523, 659, 784].forEach((f, i) => setTimeout(() => KIT.sound(f, 0.25, 'triangle', 1.02), i * 120)); } // おこり顔が、笑顔になる
    else if (j.kind === 'あめ雲') { q.o.geometry = C.jam('にこにこ雲'); j.arch.visible = true; j.grow = 0; [523, 587, 659, 698, 784, 880, 988].forEach((f, i) => setTimeout(() => KIT.sound(f, 0.3, 'triangle', 1), i * 110)); } // 雨がやんで、虹の門がかかる
    else if (j.kind === 'ほし') KIT.sound([784, 988, 1319][n % 3], 0.5, 'triangle', 1.04); else if (j.kind === 'わたあめ') { sound.pop(1 + n * 0.15); cars.flatMap((c) => c.riders).slice(n, n + 1).forEach((r) => sound.voice(r.kind, 1)); } else { sound.rocket(); sound.voice('くま', 1); }
  }
  function tug(j, d) { j.pull = Math.min(1, d / 90); if (j.pull >= 1) { pull = null; help(j); } } // 木は、引っぱった分だけ動く
  function jams(dt) {
    for (const j of plan) {
      j.bump += dt; if (j.done) j.after += dt; else if (j.wait > 0 && (j.wait -= dt) <= 0) { j.done = true; solved++; log.jams.push(j.who ?? j.kind); tooted = 0; KIT.sound(523, 0.16, 'triangle', 1.02); KIT.sound(784, 0.4, 'triangle', 1.02); sparkle(jamSpot(j), '#8fe0a8'); }
      if (j.grow !== undefined) j.grow += dt; if (!pull && j.pull < 1) j.pull = Math.max(0, j.pull - dt * 1.5); for (const q of j.list) if (q.t >= 0) q.t += dt;
    }
  }
  function placeJams() {
    for (const j of plan) {
      const nudge = j.bump < 0.4 ? Math.sin(j.bump * 32) * (1 - j.bump / 0.4) * 0.12 : 0, a = railAt(j.s + 0.2), b = railAt(j.s - 0.2), yaw = Math.atan2(b.z - a.z, a.x - b.x);
      for (const q of j.list) {
        const u = Math.min(1, Math.max(0, q.t) / 0.75), beast = BEASTS.includes(j.kind), w0 = Math.max(0, q.t), e = 1 - (1 - u) ** 2, side = q.way ?? 1; let x = q.x, y = q.y, z = q.z, rx = 0, rz = 0, ry = q.ry;
        if (beast) { z += e * (2.1 + j.list.indexOf(q) * 0.8 - q.z); x += e * (0.5 + side * 0.3); y += u > 0 && u < 1 ? Math.abs(Math.sin(u * Math.PI * 3)) * 0.35 : Math.abs(Math.sin(clock * 2 + q.r)) * 0.02; y -= e * 0.12; ry += e * (side > 0 ? -1 : 1); rz = Math.sin(clock * 1.6 + q.r) * 0.03 + nudge; }
        else if (j.kind === '木') { const w = Math.max(e, j.pull * 0.35); z += w * 2.5; x += w * 0.5; ry += w * 1.35 + nudge; y += Math.sin(u * Math.PI) * 0.5 - e * 0.1; }
        else if (j.kind === '岩' || j.kind === '雪玉') { z += e * (2.3 + j.list.indexOf(q) * 0.7 - q.z); x += e * side * 0.7; y += Math.sin(u * Math.PI) * 0.9 - e * (q.y + 0.1); rx = e * 5 * side; x += nudge * 0.6; }
        else if (j.kind === '迷子') { y += Math.abs(Math.sin(clock * 5)) * 0.16; rz = Math.sin(clock * 6) * 0.1; }
        else if (j.kind === 'かみなり' || j.kind === 'あめ雲') { const g = Math.min(1, w0 / 1.6), h = g * g * (3 - 2 * g); ry = -yaw - 0.5; y += Math.sin(clock * 2.2) * 0.07 + h * 4.6; z += h * -2.4; x += nudge + (q.t < 0 && j.kind === 'かみなり' ? Math.sin(clock * 17) * 0.014 : 0); q.o.visible = w0 < 4; }
        else if (j.kind === 'ほし') { const g = Math.min(1, w0 / 1.5); ry = -yaw - 0.5 + q.ry * 0.6 + g * 9; rz = Math.sin(clock * 3 + q.r) * 0.12 + nudge; y += (q.t < 0 ? Math.abs(Math.sin(clock * 2.6 + q.r)) * 0.1 : 0) + g * g * 9; x += g * side * 1.6; z -= g * 2.5; q.o.visible = g < 1; }
        else if (j.kind === 'わたあめ') { const g = Math.min(1, w0 / 0.6), h = g * g; x += nudge * 0.5 - h * 2.2; y += Math.sin(g * Math.PI) * 0.9 + h * 0.5; z *= 1 - h; rz = Math.sin(clock * 2 + q.r) * 0.03; q.k = 1 - h; q.o.visible = g < 1; } // 列車のほうへ飛んで、ぱくっと消える
        else if (j.kind === 'ききゅう') { const g = Math.min(1, w0 / 3.2); y += Math.abs(Math.sin(clock * 1.6)) * 0.05 + g * g * 13; x += g * 1.5; z -= g * 3; rz = Math.sin(clock * 1.3) * 0.05 + nudge; ry = -yaw - 0.3; q.o.visible = g < 1; }
        const c = Math.cos(yaw), n = Math.sin(yaw); q.o.position.set(j.p.x + x * c + z * n, j.p.y + y, j.p.z - x * n + z * c); q.o.rotation.set(rx, j.kind === '迷子' ? ry : yaw + ry, rz); q.o.scale.setScalar(Math.max(0.001, q.size * (q.k ?? 1)));
      }
      if (j.arch?.visible) { const u = Math.min(1, j.grow / 1.1), g = u < 1 ? ease(u) * (1 + 0.16 * Math.sin(u * Math.PI)) : 1; j.arch.position.set(j.p.x + 0.9, j.p.y - 0.1, j.p.z - 1.17); j.arch.rotation.y = Math.PI / 2 + yaw; j.arch.scale.set(Math.max(0.01, g), Math.max(0.01, g), 1); }
      j.extra?.forEach((l, i) => { const on = (j.done || j.wait > 0) === (i === 1); l.material.color.set(on && (i === 1 || clock % 0.9 < 0.6) ? l.userData.on : '#59636a'); const c = Math.cos(yaw), n = Math.sin(yaw); l.position.set(j.p.x + l.userData.x * c - 1.14 * n, j.p.y + 3.98, j.p.z - l.userData.x * n - 1.14 * c); });
    }
  }

  /* --- 運転。アクセルは押している間だけ効き、坂では重さで引かれる --- */
  const slopeAt = (s) => (rise(xAt(s + 0.3), way()) - rise(xAt(s - 0.3), way())) / 0.6; // いま走っている道の傾き
  let brake = false; // 出来事で止まったあと。アクセルを押すまで、動き出さない
  const gauge = (k, s) => Math.floor((s - k) / 1.5);
  function drive(dt) {
    const held = new Set(press.values()), left = goal - pos, old = pos; lastPress = held.has('アクセル') ? 0 : lastPress + dt;
    throttle = phase === 'stop' ? 0 : Math.max(0, Math.min(1, 1 - (lastPress - 0.25) / 0.35)); // 離すと、すぐに力が抜ける
    if (phase === 'ride' && left < 7) { phase = 'stop'; t = 0; press.clear(); toot(); }
    if (phase === 'stop') { const top = Math.sqrt(2 * 1.3 * Math.max(0, left)) + 0.1; v += Math.max(-4 * dt, Math.min(2 * dt, Math.min(Math.max(v, 1.1), top) - v)); } // 駅には必ず着く
    else {
      let pull = 0; for (let i = 0; i <= cars.length; i++) pull += slopeAt(pos - i); pull /= cars.length + 1; // 列車全体の重さで決まる
      const nose = Math.abs(slopeAt(pos)); if (held.has('アクセル')) brake = false; if (!throttle) pull *= ease(Math.min(1, Math.max(0, (Math.abs(pull) / TUNING.level - 0.7) * 2))); pull *= TUNING.gravity; // 平らに見える所では、手を離しても転がらない
      const drag = 0.25 + 0.2 * Math.abs(v) + 0.045 * v * v + (held.has('ブレーキ') ? TUNING.brake : 0);
      const f = throttle * TUNING.power * Math.max(0, 1 - v / 7) - pull;
      if (Math.abs(v) < 0.03 && (Math.abs(f) <= drag || (!throttle && (brake || nose < TUNING.level)))) v = 0; /* 機関車の足元が平らなら、うしろが坂でも止まったまま */ else { const go = v || f, b = v + (f - Math.sign(go) * drag) * dt; v = v !== 0 && Math.sign(b) !== Math.sign(v) && Math.abs(f) <= drag ? 0 : b; }
    }
    const j = plan.find((q) => !q.done); if (phase === 'ride' && j) { const g = j.stop - pos; if (g < 0.02) { if (!j.met) meet(j); v = 0; } else v = Math.min(v, Math.sqrt(6 * g) + 0.05); pos = Math.min(pos + v * dt, j.stop); } else pos += v * dt; jams(dt); // 出来事の手前で、ひとりでに止まる
    if (pos < start) { pos = start; if (v < 0) v = 0; } pos = Math.min(goal, pos);
    // 音: 蒸気はアクセルの力で、ガタンゴトンは車輪がレールの継ぎ目を越えたとき
    const x = xAt(pos), dark = inTunnel(x), speed = Math.abs(v);
    if (Math.floor(pos / 0.5) !== Math.floor(old / 0.5) && (throttle > 0.05 || phase === 'stop')) { sound.chuff(Math.max(0.2, throttle), chuffN++ % 4 === 0, dark); puff(0.7 + throttle * 0.6); }
    [0, 0.17, 0.62, 0.79].forEach((k, i) => { if (gauge(k, pos) !== gauge(k, old)) sound.joint(i % 2 === 0, speed); });
    if (way() && here % 3 < 2 && !cheered && phase !== 'enter' && phase === 'ride' && x - here * LEG > C.cheer[here % 3]) { cheered = true; tooted = 0; cars.flatMap((c) => c.riders).slice(0, 2).forEach((q, i) => sound.voice(q.kind, i)); } // 見どころで、乗っている人が喜ぶ
    if (goal - pos < 0.004) { const w = way(); v = throttle = 0; here++; setRail(here, w); pos = HALT; goal = railLength() + HALT; turned = 9; sound.steam(); arrive(); }
  }

  /* --- 街の暮らし。対向列車は、くじらの前や出発の直前には来ない --- */
  function town(dt) {
    if (phase === 'over' || inShed) return; const x = xAt(pos), w = plan.find((j) => j.kind === C.call.kind && !j.done), riding = phase === 'ride' || phase === 'stop' || phase === 'title' || phase === 'enter'; ways[here] = riding ? way() : 1;
    life.update(dt, clock, cam.look.x, { x, way: way(), ways: { ...ways, [here + 1]: 1 }, riding, hold: inShed || phase === 'leave' || phase === 'enter' || (w && w.s - pos < 24), still: inShed || phase === 'board' || phase === 'build' || (phase === 'ready' || phase === 'built'), v: riding ? v : 0, say }, camera);
    const tail = xAt(pos - cars.length - 1); let ring = false; for (const g of world.gates) { const q = near(g.x, x), mine = riding && way() === 0 && x > q - 12 && tail < q + 0.8; g.shut = mine || life.trainNear(q, 0); g.down = Math.max(0, Math.min(1, g.down + (g.shut ? 1.4 : -1.4) * dt)); ring ||= mine && phase !== 'title'; } // 踏切
    if (ring && clock >= bellAt) { sound.bell(); bellAt = clock + 0.45; }
  }
  function say(what) { if (phase === 'title' || inShed) return; if (what === 'plane') { sound.plane(); return; } if (phase !== 'ride' && phase !== 'stop' && phase !== 'gate') return; if (what === 'horn') sound.meet(); else { sound.pass(); tooted = Math.min(tooted, 0); cars.flatMap((c) => c.riders).slice(0, 2).forEach((q, i) => sound.voice(q.kind, i)); } } // すれ違うと、乗っている人が手を振る
  const ease = (u) => u * u * (3 - 2 * u), TILT = new THREE.Quaternion(), EU = new THREE.Euler(), ONE = new THREE.Quaternion();
  /* --- 画質。描画が遅い端末では、自動で軽くする --- */
  const QUALITY = [[2, true], [1.5, true], [1, true], [1, false], [0.6, false]]; let level = 0, lastFrame = 0, slow = [];
  function tune() {
    if (TUNING.fixQuality) return;
    const now = performance.now(), gap = now - lastFrame; lastFrame = now; if (gap > 1000) return; slow.push(gap); if (slow.length < 12) return;
    const avg = slow.reduce((a, b) => a + b) / slow.length; if (avg < 60 && slow.length < 60) return; slow = [];
    if (avg > 27 && level < QUALITY.length - 1) { level = Math.min(QUALITY.length - 1, level + (avg > 60 ? 2 : 1)); gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[level][0])); gl.setSize(KIT.w, KIT.h, false); if (sun.castShadow !== QUALITY[level][1]) sun.castShadow = QUALITY[level][1]; }
  }

  function update(dt) {
    turned += dt; if (picked && turned > 0.6) { if (last()) leave(); else depart(); } if (phase === 'gate' && pos < HALT) pos = Math.min(HALT, pos + dt * 7); // つなぎ終えたら、分かれ道の手前まで進む
    t += dt; clock += dt; shock += dt; tooted += dt; if (clock - kept > 1) save();
    if (hornAt > -9 && ![...press.values()].includes('汽笛') && clock - hornAt > 0.75) { sound.hornOff(); hornAt = -9; }
    if (hornAt > -9) { tooted = Math.min(tooted, 0.45); if (clock - hornAt > 3) { sound.hornOff(); hornAt = -9; } if (Math.floor(clock / 0.07) !== Math.floor((clock - dt) / 0.07)) puff(1.3); }
    for (const p of puffs) { p.t += dt; p.p.y += dt * (0.9 - p.t * 0.35); p.p.x += dt * p.w * 0.4; p.p.z += dt * p.w * 0.3; }
    while (puffs.length && puffs[0].t > 1.5) puffs.shift();
    for (const c of tray) { if (!c) continue; c.born += dt; if (c === loose) continue; const p = L.slots[c.slot], k = Math.min(1, dt * 14); c.x += (p.x - c.x) * k; c.y += (p.y - c.y) * k; } // 離すと元の場所へ戻る
    flying(dt); stroll(dt); for (const c of cars) c.squash += dt;
    flash += dt; veil = Math.max(0, Math.min(1, veil + Math.sign(veilTo - veil) * dt / 0.55)); town(dt); sound.music(phase === 'title' ? 0 : tone, moving(), !['dark', 'party', 'over', 'quiz', 'right'].includes(phase)); if (phase === 'quiz') { think(dt); return; } if (phase === 'right') { if (t > 2.4) veilTo = 1; if (veil >= 1) restart(); return; } if (phase === 'title') { parade(dt); return; } if (['leave', 'park', 'parked', 'dark', 'party'].includes(phase)) { homing(dt); return; }
    if (scene === 'end') return;
    if (phase === 'course') { choosing(); return; } if (phase === 'enter') { enter(dt); return; } if (phase === 'board') { boarding(dt); return; } if (phase === 'alight') { alight(dt); return; }
    if (undoId !== null && phase === 'ready' && yard && cars.length && t > 0.12) undo(); // 押し続けると、続けて外れる
    if (phase === 'off') { if (from.car && t > 0.2) pos = from.pos - ease(Math.min(1, (t - 0.2) / 0.3)); if (t >= (from.car ? 0.5 : 0.3)) { if (from.car) freeCar(from.car); else { loco.remove(from.part); from.part.geometry.dispose(); loco.parts.pop(); design.pop(); step--; } undone(); } }
    else if (phase === 'snap') { if (t >= TUNING.snapTime) clank(); }
    else if (phase === 'clank') {
      if (t < (from.build ? 0.55 : TUNING.clankTime)) return;
      if (!from.build) { phase = 'go'; t = 0; from.pos = pos; from.n = 0; } else { offer(); if (phase === 'built') toot(); }
    } else if (phase === 'go') {
      const u = Math.min(1, t / TUNING.goTime); pos = from.pos + ease(u);
      if (Math.floor(u * 3) >= from.n && from.n < 3) { sound.chuff(0.6, from.n === 0, false); puff(1); from.n++; }
      if (u >= 1) { pos = from.pos + 1; phase = 'ready'; t = 0; if (full()) { tray.forEach(drop); tray = []; setGhost(null); } else { fill(hole); KIT.sound(660, 0.08, 'sine', 1.3); } save(); }
    } else if (moving()) drive(dt);
  }

  /* --- 絵 --- */
  function render(dt) {
    const jolt = (i) => { const q = shock - i * 0.035; return q > 0 && q < 0.3 ? Math.sin((q / 0.3) * Math.PI) * 0.09 : 0; }, N = cars.length; // つないだ衝撃が、後ろから前へ伝わる
    const shake = (s) => (moving() || phase === 'park' || phase === 'title' ? Math.abs(Math.sin(s * 4.2)) * 0.006 * Math.min(3, Math.abs(v)) : 0);
    seat(loco, pos + jolt(N), shake(pos)); loco.spin(pos / 0.135); if (!yard && phase === 'clank') loco.position.y += Math.sin(Math.min(1, t / 0.3) * Math.PI) * 0.06; loco.updateMatrixWorld();
    cars.forEach((c, i) => seat(c.obj, pos - i - 1 + jolt(N - 1 - i), shake(pos - i)));
    if (phase === 'off') { const u = Math.min(1, t / 0.3), k = Math.max(0.001, 1 - u * u); if (from.car) { from.car.obj.position.copy(from.p).add(V3(-u * 0.9, u * 0.9, u * 0.5)); from.car.obj.scale.setScalar(k); } else { from.part.position.y = u * 0.8; from.part.scale.setScalar(k); } } // 浮き上がって消える
    cars.forEach((c, i) => {
      const q = c.squash, w = q < 0.5 ? Math.sin((q / 0.5) * Math.PI * 3) * (1 - q * 2) : 0; c.obj.scale.set(1 + w * 0.05, 1 - w * 0.14, 1 + w * 0.05); // 乗ると、車両が沈んで弾む
      c.riders.forEach((r, k) => { if (r.o.parent === c.obj) { const wild = phase === 'party' ? 2.2 : 1, cheer = tooted < 0.9 ? Math.abs(Math.sin((tooted / 0.9) * Math.PI * 3 + k)) * 0.07 * wild : 0; r.o.position.y = r.seat[1] + cheer + Math.sin(clock * 5 + k * 2 + i) * 0.008; r.o.rotation.z = Math.sin(clock * 3 * wild + k * 1.7 + i) * 0.09 * wild; } });
    });
    world.signs.forEach((two, k) => two.forEach((q, r) => { // 選んだ道の看板は、大きくなって弾む
      q.m.position.x = near(k * LEG + q.x - k * LEG, cam.look.x); const mine = k === here % 3 && (atGate() || early()), on = k === here % 3 && early() && r === way(), b = on && turned < 0.6 ? Math.sin((turned / 0.6) * Math.PI) * 0.35 : 0, to = on ? 1.6 : mine ? 1.25 : 1.3; q.s = (q.s ?? 1) + (to - (q.s ?? 1)) * Math.min(1, dt * 10); q.m.scale.setScalar(q.s + b); q.m.visible = k !== here % 3 || (r === 1 && !atGate()); /* 手前の看板は、道中の出来事を隠すので出さない */ q.m.rotation.y = on ? Math.sin(clock * 2) * 0.25 : 0; }));
    arrows.forEach((a, i) => { a.visible = early(); if (!a.visible) return; const u = (clock * 0.55 + i / arrows.length) % 1; seat(a, FORK - 2.6 + u * 13.5); a.position.y += 0.42; a.scale.setScalar(Math.sin(u * Math.PI) ** 0.6 * (turned < 0.5 ? 1.35 : 1)); }); // 選んだ線路の上を、矢印が流れる
    placeJams(); sky(dt); view(dt); world.update(cam.look.x, dt, clock, tooted, fresh); fresh = false; cardsDraw(dt);
    sun.target.position.copy(cam.look); sun.position.copy(cam.look).add(V3(7, 15, 9)); sun.target.updateMatrixWorld();
    for (const g of queue) g?.list.forEach((m, k) => { // 待つ人は、いつも正面を向く
      const on = g === held || g.rush || g.demo, hop = on ? 0 : Math.abs(Math.sin(clock * 3.2 + g.slot * 1.3 + k * 0.9)) * 5, shake = g.no < 0.5 ? Math.sin(g.no * 38) * (1 - g.no * 2) * 7 : 0;
      float(m.o, m.x + shake, m.y - hop - (on ? 26 : 0), DEEP); EU.set(0.12, Math.sin(clock * 1.3 + k) * 0.16, on ? Math.sin(clock * 11 + k * 1.4) * 0.22 : Math.sin(clock * 2 + k) * 0.05); m.o.quaternion.copy(camera.quaternion).multiply(TILT.setFromEuler(EU)); m.o.scale.setScalar(PX * perPx(DEEP) * (on ? 1.12 : 1));
    });
    for (const h of hops) { const u = Math.min(1, h.t / TUNING.hopTime), e = u * u * (3 - 2 * u), p = V3(...h.r.seat); h.c.obj.updateMatrixWorld(); h.c.obj.localToWorld(p); h.r.o.position.lerpVectors(h.p, p, e); h.r.o.position.y += Math.sin(u * Math.PI) * 0.75; h.r.o.quaternion.slerpQuaternions(h.q, h.c.obj.quaternion, u); h.r.o.scale.setScalar(h.s + (0.8 - h.s) * e); h.r.o.rotateZ(Math.sin(u * Math.PI) * 0.5); }
    for (const p of out) { const u = Math.min(1, p.t / TUNING.hopTime); p.o.position.lerpVectors(p.p, p.q, u); p.o.position.y += p.down ? Math.abs(Math.sin(clock * 5 + p.r)) * 0.13 * Math.max(0.35, 1 - (p.t - 0.4) / 5) : Math.sin(u * Math.PI) * 0.6; p.o.scale.setScalar(p.s + (1.02 - p.s) * u); p.o.rotation.set(0, 0.3 + Math.sin(clock * 2 + p.r) * 0.3, p.down ? Math.sin(clock * 6 + p.r) * 0.1 : 0); }
    // 選ぶ物は、カメラの前に浮かべて少し回す
    const choose = phase === 'board' || (phase === 'ready' || phase === 'build' || phase === 'snap' || phase === 'clank' || phase === 'go' || phase === 'off') && scene === 'play' && tray.some(Boolean), w = perPx(DEEP), idle = (phase === 'ready' || phase === 'build') && !grab && KIT.idle > TUNING.hintAfter;
    stands(dt); panel.visible = choose && phase !== 'board'; if (panel.visible) { float(panel, L.panel.x, L.panel.y, DEEP + 0.4); panel.quaternion.copy(camera.quaternion); panel.scale.setScalar(perPx(DEEP + 0.4)); }
    const dest = choose || phase === 'snap' ? aim() : null, show = KIT.idle - TUNING.hintAfter, pick = Math.floor(show / 2.4) % 3; if (phase !== 'board') demo = null;
    for (const c of tray) {
      if (!c) continue; const held = c === loose;
      if (held && phase === 'snap') { // 目的の場所へ、まっすぐ吸いつく
        const u = Math.min(1, t / TUNING.snapTime) ** 2, base = from.build ? loco : null; let q = ONE; const p = c.c.clone(); if (base) { p.applyMatrix4(loco.matrixWorld); q = loco.quaternion; } else { seat(O, joint()); O.updateMatrixWorld(); p.applyMatrix4(O.matrixWorld); q = O.quaternion; }
        c.obj.position.lerpVectors(from.p, p, u); c.obj.quaternion.slerpQuaternions(from.q, q, u); c.obj.scale.setScalar(from.s + (1 - from.s) * u); continue;
      }
      let x = c.x, y = c.y; if (idle && c.slot === pick && dest) { const u = ease(Math.min(1, (show % 2.4) / 1.5)) * 0.85; x += (dest.x - x) * u; y += (dest.y - y) * u; demo = { c, x, y }; } // 触られないときは、自分で動いて見せる
      float(c.obj, x, y, DEEP); EU.set(0.42, -0.62 + Math.sin(clock * 1.4 + c.slot * 2) * 0.22, 0); TILT.setFromEuler(EU); c.obj.quaternion.copy(camera.quaternion).multiply(TILT);
      c.obj.scale.setScalar(c.fit * w * Math.min(1, c.born / 0.2) * (held ? 1.22 : 1));
    }
    if (ghost) { const on = !!grab; ghost.visible = phase === 'ready' || phase === 'build'; ghostMat.opacity = (on ? 0.62 : 0.4) + Math.sin(clock * (on ? 9 : 4)) * 0.16; if (ghost.userData.where === 'joint') { seat(ghost, joint()); ghost.position.y += 0.01; } else { ghost.position.copy(loco.position); ghost.quaternion.copy(loco.quaternion); } }
    for (let i = 0; i < PUFFS; i++) { const p = puffs[i]; if (p) { const u = p.t / 1.5; O.position.copy(p.p); O.quaternion.identity(); O.scale.setScalar(p.big * (0.16 + 0.62 * Math.sqrt(u)) * Math.min(1, (1 - u) * 2.2)); } else O.scale.setScalar(0); O.updateMatrix(); smoke.setMatrixAt(i, O.matrix); } smoke.instanceMatrix.needsUpdate = true;
    badges(dt); gl.render(world3, camera); if (shoot) { shoot = false; if (!inShed) { hemi.color.set('#fff4e2'); hemi.intensity = course ? 1.5 : 2.5; sun.color.set('#ffe6bd'); sun.intensity = course ? 1.5 : 2; gl.render(world3, camera); } takePhoto(); sky(0); gl.render(world3, camera); } // 外でとる写真は、フラッシュで明るく
  }
  /* お客さんの場所と、荷物の場所。2枚の台を絵に描いて、待つ人のうしろに浮かべる */
  const plat = [0, 1].map(() => { const c = document.createElement('canvas'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, depthWrite: false })); m.visible = false; world3.add(m); return { c, map, m, key: '' }; });
  const MARGIN = 14; // 台の絵の、まわりの余白（光るふちを描く分）
  function stands(dt) {
    plat.forEach((p, i) => {
      const z = zone[i]; p.m.visible = phase === 'board' && !!z && exists(z.type); if (!p.m.visible) return; const q = L.zones[i], list = cars.filter((c) => takes(c) === z.type), all = list.reduce((n, c) => n + SEATS[c.kind].length, 0), on = list.reduce((n, c) => n + c.riders.length, 0), other = zone[1 - i], hot = !z.full && other.full, key = [q.w, q.h, all, on, z.full, hot].join();
      if (p.key !== key) { p.key = key; paint(p, i, q, on / all, z.full, hot); }
      const pop = z.full && z.at < 0.5 ? Math.sin((z.at / 0.5) * Math.PI) * 0.07 : 0, shake = z.no < 0.5 ? Math.sin(z.no * 38) * (1 - z.no * 2) * 9 : 0; z.s += ((hot && !held ? 1.015 + Math.sin(clock * 5) * 0.025 : z.full ? 0.95 : 1) - z.s) * Math.min(1, dt * 12);
      float(p.m, q.x + shake, q.y - 6, DEEP + 0.4); p.m.quaternion.copy(camera.quaternion); const k = perPx(DEEP + 0.4) * (z.s + pop); p.m.scale.set((q.w + MARGIN * 2) * k, (q.h + 12 + MARGIN * 2) * k, 1);
    });
  }
  function paint(p, i, q, rate, done, hot) {
    const k = 2, w = q.w, h = q.h + 12, c = p.c; if (c.width !== Math.round((w + MARGIN * 2) * k) || c.height !== Math.round((h + MARGIN * 2) * k)) { c.width = Math.round((w + MARGIN * 2) * k); c.height = Math.round((h + MARGIN * 2) * k); p.map.dispose(); }
    const g = c.getContext('2d'), col = ['#e39a12', '#2e86ab'][i], rr = (x, y, a, b, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, a, b, r); g.fill(); }; g.setTransform(k, 0, 0, k, MARGIN * k, MARGIN * k); g.clearRect(-MARGIN, -MARGIN, w + MARGIN * 2, h + MARGIN * 2);
    if (hot) { rr(-10, -10, w + 20, h + 20, 30, '#ffffff'); rr(-6, -6, w + 12, h + 12, 27, '#ffd21f'); } // 次はこちら
    rr(0, 0, w, h, 22, done ? '#b4becbe6' : ['#fff4dcf2', '#dff0f9f2'][i]); g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 22); g.clip();
    if (!done && i === 0) { g.fillStyle = '#d9cdb6'; g.fillRect(0, h - 30, w, 30); g.fillStyle = '#ffd34d'; g.fillRect(0, h - 30, w, 6); } // 駅のホーム
    if (!done && i === 1) { g.fillStyle = '#7a5230'; g.fillRect(0, h - 30, w, 30); g.fillStyle = '#c08a50'; g.fillRect(0, h - 30, w, 9); g.fillStyle = '#9a6a3a'; for (let x = 10; x < w; x += 46) g.fillRect(x, h - 21, 16, 21); g.fillStyle = '#c08a50'; g.fillRect(0, h - 7, w, 7); } // 荷物の木の台
    g.restore(); const bx = 50, bw = w - bx - 16; rr(bx, 9, bw, 13, 6.5, '#0000002e'); if (rate > 0) rr(bx, 9, Math.max(13, bw * rate), 13, 6.5, done ? '#3a9d5d' : col); // 席のうまり具合
    g.fillStyle = '#fff'; g.beginPath(); g.arc(27, 27, 23, 0, 7); g.fill(); g.fillStyle = done ? '#8492a3' : col; g.beginPath(); g.arc(27, 27, 20, 0, 7); g.fill(); g.save(); g.translate(27, 27); g.scale(21, 21); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.12; g.lineJoin = g.lineCap = 'round'; (i ? ICON.box : ICON.board)(g); g.restore();
    if (done) { const r = Math.min(27, w * 0.13), z = Math.min(30, w * 0.135), y = h * 0.6, x0 = w / 2 - (r * 2 + 10 + z * 4.1) / 2; g.fillStyle = '#3a9d5d'; g.beginPath(); g.arc(x0 + r, y, r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = r * 0.26; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x0 + r * 0.55, y + r * 0.05); g.lineTo(x0 + r * 0.9, y + r * 0.42); g.lineTo(x0 + r * 1.5, y - r * 0.4); g.stroke(); g.fillStyle = '#2c4a3a'; g.font = `800 ${z}px ${ROUND}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('いっぱい', x0 + r * 2 + 10, y + 1); }
    p.map.needsUpdate = true;
  }
  const mix = (hex, f) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * f)).join(',')})`; };
  function button(p, r, color, down, icon) { // 丸いボタン。押している間は沈む
    const g = KIT.g, d = down ? 0 : r * 0.14; KIT.circle(p.x, p.y + r * 0.1, r, mix(color, 0.6)); KIT.circle(p.x, p.y + r * 0.1 - d, r, '#fff'); KIT.circle(p.x, p.y + r * 0.1 - d, r * 0.87, down ? mix(color, 0.85) : color);
    g.save(); g.translate(p.x, p.y + r * 0.1 - d); g.scale(r, r); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.12; g.lineJoin = g.lineCap = 'round'; icon(g); g.restore();
  }
  const tri = (g, x, s) => { g.beginPath(); g.moveTo(x - s * 0.5, -s * 0.75); g.lineTo(x + s * 0.7, 0); g.lineTo(x - s * 0.5, s * 0.75); g.closePath(); g.fill(); g.stroke(); };
  function bubble(j) { // 何をすればよいかを、ボタンと同じ絵で見せる
    const g = KIT.g, p = jamSpot(j), r = L.S * 0.23, whale = j.kind === C.call.kind, bob = Math.sin(clock * 5) * 3, e = whale ? -1 : 1, x = Math.min(KIT.w - r - 8, p.x + L.S * (whale ? -0.5 : 0.42)), y = Math.max(r + 6, p.y - L.S * (whale ? 0.3 : 0.42)) + bob; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - e * r * 0.75, y + r * 0.45); g.lineTo(x - e * r * 1.05, y + r * 1.25); g.lineTo(x - e * r * 0.1, y + r * 0.9); g.fill(); KIT.circle(x, y, r, '#fff');
    const c = byHorn(j) ? '#e39a12' : '#2f6fb0', u = (clock % 1.3) / 1.3, move = j.kind === '木' ? [Math.sin(u * Math.PI) * 0.16, Math.sin(u * Math.PI) * 0.28] : byHorn(j) ? [0, 0] : [0, Math.abs(Math.sin(clock * 5)) * -0.22]; g.save(); g.translate(x, y); g.scale(r * 1.05, r * 1.05); g.translate(move[0] - (byHorn(j) ? 0 : 0.14), move[1]); g.fillStyle = g.strokeStyle = c; g.lineWidth = 0.12; g.lineJoin = g.lineCap = 'round'; (byHorn(j) ? ICON.horn : ICON.hand)(g); g.restore();
  }
  const go = (strong) => button(L.go, L.S * (strong ? 0.42 + Math.sin(clock * 6) * 0.03 : 0.39), '#3a9d5d', false, ICON.next); // 「次へ」。色・絵・場所を、どの場面でも変えない
  const ICON = {
    night: (g) => { g.beginPath(); g.arc(-0.02, 0, 0.44, 0.55, 5.0); g.arc(0.2, -0.12, 0.34, 4.3, 1.15, true); g.closePath(); g.fill(); for (const [x, y, r] of [[0.34, -0.3, 0.07], [0.42, 0.08, 0.05]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }, // 月。明かりを消す
    box: (g) => { g.beginPath(); g.roundRect(-0.4, -0.28, 0.8, 0.66, 0.06); g.fill(); g.save(); g.strokeStyle = '#2e86ab'; g.lineWidth = 0.1; g.beginPath(); g.moveTo(0, -0.28); g.lineTo(0, 0.38); g.stroke(); g.restore(); g.beginPath(); g.moveTo(0, -0.3); g.lineTo(-0.2, -0.5); g.moveTo(0, -0.3); g.lineTo(0.2, -0.5); g.stroke(); },
    play: (g) => tri(g, 0.02, 0.5), fast: (g) => { tri(g, -0.26, 0.36); tri(g, 0.24, 0.36); },
    undo: (g) => { g.lineWidth = 0.15; g.beginPath(); g.arc(0.02, 0.06, 0.34, -2.5, 2.2); g.stroke(); g.beginPath(); g.moveTo(-0.56, -0.02); g.lineTo(-0.42, -0.42); g.lineTo(-0.08, -0.16); g.closePath(); g.fill(); }, // 戻る矢印
    erase: (g, back) => { g.beginPath(); for (const [x, y] of [[-0.95, 0], [-0.4, -0.55], [0.85, -0.55], [0.85, 0.55], [-0.4, 0.55]]) g.lineTo(x, y); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = back; g.lineWidth = 0.17; g.beginPath(); g.moveTo(0, -0.24); g.lineTo(0.48, 0.24); g.moveTo(0.48, -0.24); g.lineTo(0, 0.24); g.stroke(); }, // 1文字けす
    station: (g) => { g.beginPath(); for (const [x, y] of [[0, -0.52], [0.56, -0.02], [0.38, -0.02], [0.38, 0.44], [0.12, 0.44], [0.12, 0.12], [-0.12, 0.12], [-0.12, 0.44], [-0.38, 0.44], [-0.38, -0.02], [-0.56, -0.02]]) g.lineTo(x, y); g.closePath(); g.fill(); }, // 家
    pause: (g) => { for (const x of [-0.2, 0.2]) { g.beginPath(); g.roundRect(x - 0.11, -0.38, 0.22, 0.76, 0.06); g.fill(); } },
    horn: (g) => { g.beginPath(); g.moveTo(-0.5, -0.12); g.lineTo(-0.28, -0.12); g.lineTo(0.04, -0.36); g.lineTo(0.04, 0.36); g.lineTo(-0.28, 0.12); g.lineTo(-0.5, 0.12); g.closePath(); g.fill(); g.stroke(); for (const r of [0.24, 0.46]) { g.beginPath(); g.arc(0.08, 0, r, -0.7, 0.7); g.stroke(); } },
    board: (g) => { for (const [x, y, r] of [[0, -0.3, 0.17]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.beginPath(); g.moveTo(-0.24, 0.42); g.lineTo(-0.13, -0.04); g.lineTo(0.13, -0.04); g.lineTo(0.24, 0.42); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-0.14, 0.02); g.lineTo(-0.42, -0.24); g.moveTo(0.14, 0.02); g.lineTo(0.42, -0.24); g.stroke(); }, // 手を上げた人
    next: (g) => { g.lineWidth = 0.1; g.beginPath(); for (const [x, y] of [[-0.5, -0.17], [0.02, -0.17], [0.02, -0.46], [0.54, 0], [0.02, 0.46], [0.02, 0.17], [-0.5, 0.17]]) g.lineTo(x, y); g.closePath(); g.fill(); g.stroke(); }, // 次へ。どの場面でも、この矢印だけを使う
    engine: (g) => { g.save(); g.translate(0.1, 0.02); g.beginPath(); g.roundRect(-0.36, -0.42, 0.3, 0.56, 0.04); g.fill(); g.beginPath(); g.roundRect(-0.1, -0.14, 0.52, 0.3, 0.1); g.fill(); g.fillRect(0.2, -0.38, 0.13, 0.26); for (const x of [-0.2, 0.04, 0.28]) { g.beginPath(); g.arc(x, 0.29, 0.1, 0, 7); g.fill(); } g.restore(); g.lineWidth = 0.08; for (const [y, a] of [[-0.24, -0.62], [-0.02, -0.68], [0.2, -0.6]]) { g.beginPath(); g.moveTo(a, y); g.lineTo(a + 0.24, y); g.stroke(); } }, // 走る機関車
    hand: (g) => { g.beginPath(); g.roundRect(-0.13, -0.5, 0.2, 0.66, 0.1); g.fill(); for (const [x, y] of [[0.05, -0.1], [0.19, -0.05], [0.33, 0.02]]) { g.beginPath(); g.roundRect(x - 0.05, y, 0.17, 0.34, 0.08); g.fill(); } g.beginPath(); g.roundRect(-0.13, 0.05, 0.58, 0.42, 0.16); g.fill(); g.save(); g.translate(-0.12, 0.22); g.rotate(-0.7); g.beginPath(); g.roundRect(-0.1, -0.24, 0.17, 0.4, 0.08); g.fill(); g.restore(); },
    swap: (g) => { g.save(); g.translate(-0.2, 0); g.scale(0.82, 0.82); ICON.board(g); g.restore(); g.beginPath(); g.moveTo(0.4, -0.34); g.lineTo(0.4, 0.3); g.moveTo(0.24, 0.14); g.lineTo(0.4, 0.34); g.lineTo(0.56, 0.14); g.stroke(); }, // 人と、下向きの矢印
    cars: (g) => { for (const x of [-0.31, 0.31]) { g.beginPath(); g.roundRect(x - 0.25, -0.26, 0.5, 0.36, 0.06); g.fill(); for (const o of [-0.13, 0.13]) { g.beginPath(); g.arc(x + o, 0.23, 0.09, 0, 7); g.fill(); } } g.lineWidth = 0.08; g.beginPath(); g.moveTo(-0.1, 0.02); g.lineTo(0.1, 0.02); g.stroke(); }, // 連なった車両
    wrench: (g) => { g.save(); g.rotate(-0.78); g.beginPath(); g.roundRect(-0.1, -0.12, 0.2, 0.68, 0.09); g.fill(); g.lineWidth = 0.17; g.beginPath(); g.arc(0, -0.3, 0.19, -0.95, 4.1); g.stroke(); g.restore(); }, // スパナ
  };
  function draw() {
    const now = performance.now(), dt = Math.min(0.05, (now - (draw.last || now)) / 1000); draw.last = now; if (phase === 'over') { goodbyeScreen(); return; } if (phase === 'quiz' || phase === 'right') { quizScreen(); curtain(); return; } tune(); render(dt); ui(); if (phase === 'party') revelry(); curtain(); }
  function curtain() { // 場面が変わる所の幕と、写真の光
    const g = KIT.g; if (flash < 0.35) { g.fillStyle = `rgba(255,255,255,${(1 - flash / 0.35) * 0.9})`; g.fillRect(0, 0, KIT.w, KIT.h); }
    if (veil <= 0) return; const p = project(V3(0, 0.6, 0).add(loco.position)), far = Math.hypot(KIT.w, KIT.h), r = far * (1 - veil) ** 1.6; g.fillStyle = '#10182f'; g.beginPath(); g.rect(0, 0, KIT.w, KIT.h); g.arc(Math.max(0, Math.min(KIT.w, p.x)), Math.max(0, Math.min(KIT.h, p.y)), Math.max(0, r), 0, Math.PI * 2, true); g.fill();
  }
  function goodbyeScreen() { // おしまい。月と星だけの、静かな画面。少しあとに、すみへ「もう いっかい」を控えめに出す
    const g = KIT.g, W = KIT.w, H = KIT.h, u = ease(Math.min(1, t / 2.5)); g.fillStyle = '#10182f'; g.fillRect(0, 0, W, H); g.globalAlpha = u; for (let i = 0; i < 26; i++) KIT.circle(mess(i) * W, mess(i + 50) * H, 1.3 + (i % 3) * 0.6, i % 4 ? '#8fa3dc' : '#ffe9a8');
    KIT.circle(W / 2, H * 0.3, H * 0.1, '#ffe08a'); KIT.circle(W / 2 + H * 0.045, H * 0.275, H * 0.088, '#10182f'); g.fillStyle = '#f4f1e6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(H * 0.14)}px ${ROUND}`; g.fillText('おしまい', W / 2, H * 0.58); g.fillStyle = '#9fb0e0'; g.font = `700 ${Math.round(H * 0.058)}px ${ROUND}`; g.fillText('またね', W / 2, H * 0.74); g.globalAlpha = 1;
    const b = againBox(), k = Math.min(1, Math.max(0, (t - TUNING.again) / 1.5)); if (k) { const cx = b.x + b.w / 2, cy = b.y + b.h * 0.66; g.globalAlpha = k * 0.85; g.strokeStyle = '#6f82b8'; g.lineWidth = 2; g.beginPath(); g.roundRect(cx - 74, cy - 32, 148, 64, 32); g.stroke(); g.fillStyle = '#a9b8e6'; g.font = `700 19px ${ROUND}`; g.fillText('もう いっかい', cx, cy + 1); g.globalAlpha = 1; }
  }
  function quizScreen() { // 足し算。上に問題、下に数字のボタン
    const g = KIT.g, W = KIT.w, H = KIT.h, q = quiz, ks = phase === 'quiz' ? keys() : [], top = H - 2 * Math.max(126, Math.min(140, H * 0.34)), cy = top * 0.35, z = Math.min(62, top * 0.52), ans = String(q.a + q.b), sh = q.shake < 0.45 ? Math.sin(q.shake * 50) * 9 * (1 - q.shake / 0.45) : 0, bw = z * 0.86; g.fillStyle = '#10182f'; g.fillRect(0, 0, W, H); // 数える丸とまちがえないよう、星は出さない
    g.textAlign = 'center'; g.textBaseline = 'middle'; const put = (c, x, col = '#fff8e6', s = z) => { g.font = `800 ${s}px ${ROUND}`; g.fillStyle = col; g.fillText(c, x, cy + 2); }, u = z * 1.35, x0 = W / 2 - u * 2.15; put(String(q.a), x0, '#ffd166'); put('＋', x0 + u, '#fff8e6', z * 0.7); put(String(q.b), x0 + u * 2, '#7fd1ff'); put('＝', x0 + u * 3, '#fff8e6', z * 0.7);
    for (let i = 0; i < ans.length; i++) { const x = x0 + u * 3.7 + i * (bw + 6) + sh; g.fillStyle = phase === 'right' ? '#3ecf8e' : '#fff8e6'; g.beginPath(); g.roundRect(x, cy - z * 0.52, bw, z * 1.04, 10); g.fill(); if (q.got[i]) { g.font = `800 ${z * 0.82}px ${ROUND}`; g.fillStyle = phase === 'right' ? '#fff' : '#2b3357'; g.fillText(q.got[i], x + bw / 2, cy + 2); } else if (phase === 'quiz' && i === q.got.length && Math.sin(clock * 5) > -0.3) { g.fillStyle = '#9fb0e0'; g.fillRect(x + bw * 0.25, cy + z * 0.3, bw * 0.5, 5); } } // 次に入る所に、しるし
    const y2 = top * 0.83; g.font = `700 ${Math.min(18, top * 0.15)}px ${ROUND}`; g.fillStyle = '#c9d4f5';
    for (let i = 0; i < TUNING.tries; i++) { const x = 26 + i * 24, y = 24; g.globalAlpha = i < TUNING.tries - q.wrong ? 1 : 0.25; KIT.circle(x, y, 9, '#ffe08a'); KIT.circle(x + 4, y - 2.5, 7.6, '#10182f'); g.globalAlpha = 1; } g.fillStyle = '#c9d4f5'; // のこりの回数。まちがえると、月が1つ暗くなる
    const say = q.bye > 0 ? 'また こんど やってみよう' : q.judge > 0 ? '' : phase === 'quiz' && typed() ? 'これで いいかな？' : q.wrong ? 'おしい！ まるを かぞえてみよう' : 'こたえの すうじを おしてね';
    if (q.wrong && !(q.bye > 0)) { const d = Math.min(18, top * 0.15); [[q.a, x0, '#ffd166'], [q.b, x0 + u * 2, '#7fd1ff']].forEach(([n, x, c]) => { for (let i = 0; i < n; i++) KIT.circle(x + ((i % 5) - 2) * d, y2 - d * 0.45 + Math.floor(i / 5) * d, d * 0.42, c); }); if (phase !== 'right') { g.fillStyle = '#c9d4f5'; g.fillText(say, x0 + u * 2 + d * 3 + 148, y2); } }
    else if (phase !== 'right') g.fillText(say, W / 2, y2);
    for (const k of ks) {
      const on = q.hit === k.id && q.hitT < 0.16, cx = k.x + k.w / 2, y = k.y + 6 + (on ? 4 : 0), w = k.w - 12, h = k.h - 16, del = k.id === 'けす', ok = k.id === 'こたえあわせ', [face, edge, ink] = del ? ['#c3cee6', '#7f8db3', '#33406b'] : ok ? ['#3ecf8e', '#21895a', '#ffffff'] : ['#ffd98a', '#c98a1b', '#4a3413'], big = del && typed(); g.globalAlpha = del && !q.got ? 0.4 : 1;
      if (!on) { g.fillStyle = edge; g.beginPath(); g.roundRect(cx - w / 2, y + 6, w, h, 20); g.fill(); } g.fillStyle = face; g.beginPath(); g.roundRect(cx - w / 2, y, w, h, 20); g.fill();
      if (!del && !ok) { g.fillStyle = ink; g.font = `800 ${h * 0.56}px ${ROUND}`; g.fillText(k.id, cx, y + h * 0.53); }
      else { const e = Math.min(w * 0.3, 40), cy2 = y + h * 0.4; g.save(); g.translate(cx, cy2); g.scale(e, e); g.fillStyle = g.strokeStyle = ink; g.lineWidth = 0.2; g.lineJoin = g.lineCap = 'round'; if (ok) { g.beginPath(); g.arc(0, 0, 0.62, 0, 7); g.stroke(); } else { ICON.erase(g, face); } g.restore(); g.fillStyle = ink; g.font = `800 ${Math.min(26, w * (ok ? 0.13 : 0.2))}px ${ROUND}`; g.fillText(k.id, cx, cy2 + e + (big || ok ? 20 : 14)); }
      g.globalAlpha = 1;
    }
    if (phase === 'right') { const k = ease(Math.min(1, t / 0.5)); g.strokeStyle = '#ff6b6b'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i <= 60 * k; i++) { const a = -Math.PI / 2 + (i / 60) * Math.PI * 4, R = H * (0.06 + 0.1 * i / 60); g.lineTo(W / 2 + Math.cos(a) * R, H * 0.56 + Math.sin(a) * R); } g.stroke(); pops('せいかい！', W / 2, H * 0.85, H * 0.15, 3, (i) => Math.min(1, Math.max(0, (t - 0.3 - i * 0.06) / 0.2))); } // はなまる
  }
  const mess = (i) => { const q = Math.sin(i * 127.1 + 11.7) * 43758.5453; return q - Math.floor(q); };
  const ROUND = '"Hiragino Maru Gothic ProN", "Rounded Mplus 1c", "Kosugi Maru", sans-serif';
  // ふちどりのある、はねる文字。wide=1文字ごとの幅
  function pops(text, x, y, size, wobble, grow = () => 1) { const g = KIT.g, w = [...text].map((c) => size * (c === 'ー' ? 1.25 : c === '！' ? 0.7 : c === ' ' ? 0.4 : 0.98)), all = w.reduce((a, b) => a + b, 0); let at = x - all / 2; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = `900 ${size}px ${ROUND}`; [...text].forEach((c, i) => { const k = grow(i), cx = at + w[i] / 2; at += w[i]; if (k <= 0) return; g.save(); g.translate(cx, y + Math.sin(clock * 4 - i * 0.55) * wobble); g.rotate(Math.sin(clock * 3 + i) * 0.05); g.scale(k * (c === 'ー' ? 1.3 : 1), k); g.strokeStyle = '#5a3a22'; g.lineWidth = size * 0.3; g.strokeText(c, 0, size * 0.05); g.strokeStyle = '#fff'; g.lineWidth = size * 0.19; g.strokeText(c, 0, 0); g.fillStyle = ['#e4572e', '#f39a12', '#3a9d5d', '#2e86ab', '#8e5ea2', '#d1495b'][i % 6]; g.fillText(c, 0, 0); g.restore(); }); }
  function revelry() { // おいわい: 花火、写真、風船、紙ふぶき、おめでとうの文字。最後に全体が暗くなる
    const g = KIT.g, W = KIT.w, H = KIT.h, dot = (x, y, r, c, a) => { g.globalAlpha = a; KIT.circle(x, y, r, c); }, rise1 = Math.min(1, t / 0.8);
    g.fillStyle = `rgba(10,14,40,${0.5 * rise1})`; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H * 0.55); g.rotate(clock * 0.18); for (let i = 0; i < 14; i++) { g.rotate((Math.PI * 2) / 14); g.fillStyle = `rgba(255,214,102,${(0.13 + 0.05 * Math.sin(clock * 3 + i)) * rise1})`; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, -W * 0.1); g.lineTo(W, W * 0.1); g.fill(); } g.restore(); // 写真のうしろで、光の帯が回る
    for (const q of show.shells) { const u = ease(q.t / 0.55); for (let i = 0; i < 5; i++) dot(q.x + Math.sin(i + clock * 20) * 1.5, H + (q.to - H) * u + i * 11, 4 - i * 0.6, '#ffe9a8', 1 - i * 0.19); }
    const spark = (front) => { for (const q of show.stars) { if (!!q.front !== front) continue; const a = Math.min(1, (q.life - q.t) * 1.6); for (const k of [0.16, 0.1, 0.05]) dot(q.x - q.vx * k, q.y - q.vy * k, 5.5 - k * 16, q.c, a * (0.5 - k * 2)); dot(q.x, q.y, 6.5, q.c, a); dot(q.x, q.y, 2.8, '#fff', a * 0.85); } g.globalAlpha = 1; }; spark(false); card(); spark(true);
    for (const b of show.balloons) { const { x, y } = where(b); if (y > H + 60) continue; g.strokeStyle = '#ffffffaa'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + b.r * 1.15); g.quadraticCurveTo(x + 8 * Math.sin(clock * 3 + b.p), y + b.r * 1.9, x, y + b.r * 2.6); g.stroke(); g.fillStyle = b.c; g.beginPath(); g.ellipse(x, y, b.r, b.r * 1.17, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 5, y + b.r * 1.27); g.lineTo(x + 5, y + b.r * 1.27); g.lineTo(x, y + b.r * 1.1); g.fill(); dot(x - b.r * 0.35, y - b.r * 0.42, b.r * 0.2, '#fff', 0.65); g.globalAlpha = 1; }
    for (const q of show.bits) { // 割れた風船: 光って広がる輪、とびちるゴムの切れはし、落ちるひも
      const u = Math.min(1, q.t / 0.22), a = Math.min(1, Math.max(0, 1.6 - q.t / 0.47)); if (q.t < 0.22) { g.globalAlpha = (1 - u) * 0.9; KIT.circle(q.x, q.y, q.r * (0.9 + u * 0.7), '#fffbe0'); g.globalAlpha = 1 - u * u; g.strokeStyle = '#fff'; g.lineWidth = 9 * (1 - u) + 2; g.beginPath(); g.arc(q.x, q.y, q.r * (0.9 + u * 1.1), 0, 7); g.stroke(); g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = '#ffe14d'; g.beginPath(); for (let i = 0; i < 8; i++) { const w = q.a + i * 0.785; g.moveTo(q.x + Math.cos(w) * q.r * (1.25 + u), q.y + Math.sin(w) * q.r * (1.25 + u)); g.lineTo(q.x + Math.cos(w) * q.r * (1.9 + u), q.y + Math.sin(w) * q.r * (1.9 + u)); } g.stroke(); }
      g.globalAlpha = a; g.fillStyle = q.c; for (let i = 0; i < 9; i++) { const w = q.a + i * 0.7, far = q.r * (0.5 + 2.3 * (1 - Math.exp(-q.t * 7)) * (0.7 + (i % 3) * 0.22)), x = q.x + Math.cos(w) * far, y = q.y + Math.sin(w) * far + 420 * q.t * q.t, z = q.r * (0.46 + (i % 3) * 0.13); g.save(); g.translate(x, y); g.rotate(w + q.t * 9); g.beginPath(); g.moveTo(-z, 0); g.quadraticCurveTo(0, -z * 0.9, z, 0); g.quadraticCurveTo(0, z * 0.15, -z, 0); g.fill(); g.strokeStyle = '#ffffffcc'; g.lineWidth = 1.5; g.stroke(); g.restore(); }
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); const y = q.y + q.r + 300 * q.t * q.t; g.moveTo(q.x, y); g.quadraticCurveTo(q.x + 9, y + q.r * 0.7, q.x - 3, y + q.r * 1.4); g.stroke(); g.globalAlpha = 1;
    }
    for (const q of show.paper) { g.save(); g.translate(q.x, q.y); g.rotate(q.p + clock * 2); g.scale(1, Math.abs(Math.sin(clock * 5 + q.p)) + 0.15); g.fillStyle = q.c; g.fillRect(-q.w / 2, -q.w / 3, q.w, q.w * 0.66); g.restore(); }
    pops('おめでとう！', W / 2, H * 0.125, Math.min(H * 0.17, W * 0.095), 5, (i) => { const u = Math.min(1, Math.max(0, (t - 0.25 - i * 0.12) / 0.25)); return u < 1 ? u * 1.25 : 1; });
    const d = gloom(); if (d) { g.fillStyle = `rgba(16,24,47,${d})`; g.fillRect(0, 0, W, H); }
  }
  function frame() { const top = KIT.h * 0.23, tall = Math.min(KIT.h - top - 16, 400), wide = Math.min(KIT.w - 40, tall / 0.74), pad = 12, strip = Math.min(64, tall * 0.2), head = 30; return { top, wide, tall, pad, strip, head, ph: tall - strip - head - pad * 2.4, pw: wide - pad * 2 }; }
  function card() { // きょうのれっしゃ: 写真、乗せた数、通った道、助けた物
    const g = KIT.g, u = ease(Math.min(1, t / 0.7)), { top: y0, wide, tall, pad, strip, head, ph, pw } = frame(), x = (KIT.w - wide) / 2, y = y0 + (1 - u) * KIT.h;
    g.save(); g.translate(x + wide / 2, y + tall / 2); g.rotate((1 - u) * 0.12 - 0.012); g.translate(-wide / 2, -tall / 2); g.fillStyle = '#0006'; g.beginPath(); g.roundRect(5, 8, wide, tall, 18); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(0, 0, wide, tall, 18); g.fill();
    g.fillStyle = '#5a4634'; g.font = `800 21px ${ROUND}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('きょうの れっしゃ', pad + 4, pad * 0.6 + head / 2);
    const top = head + pad * 0.7, s = album.photo, ar = pw / ph; let sw = s.width, sh = s.height, sx = 0, sy = 0; if (sw / sh > ar) { const w = sh * ar; sx = (sw - w) / 2; sw = w; } else { const h = sw / ar; sy = (sh - h) / 2; sh = h; } const fitAll = s.width / s.height > ar; g.save(); g.beginPath(); g.roundRect(pad, top, pw, ph, 10); g.clip(); g.fillStyle = '#1b2747'; g.fillRect(pad, top, pw, ph); if (fitAll) { const h = pw * s.height / s.width; g.drawImage(s, pad, top + (ph - h) / 2, pw, h); } else g.drawImage(s, sx, sy, sw, sh, pad, top, pw, ph); g.restore();
    const tiles = [...album.seen, ...album.met], q = Math.min(strip, (pw - 92) / Math.max(1, tiles.length) - 5), ty = top + ph + pad * 0.7 + strip / 2; for (const [n, icon, c, dy] of [[album.person, ICON.board, '#e39a12', -strip * 0.25], [album.cargo, ICON.box, '#2e86ab', strip * 0.25]]) { const r = strip * 0.22; KIT.circle(pad + 16, ty + dy, r, c); g.save(); g.translate(pad + 16, ty + dy); g.scale(r, r); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.12; g.lineJoin = g.lineCap = 'round'; icon(g); g.restore(); g.fillStyle = '#5a4634'; g.font = `800 ${Math.round(strip * 0.36)}px sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(String(n), pad + 36, ty + dy + 1); }
    tiles.forEach((m, i) => { const pop = Math.min(1, Math.max(0, (t - 0.9 - i * 0.16) / 0.22)), z = q * (pop < 1 ? pop * 1.15 : 1), cx = pad + 92 + (i + 0.5) * (q + 5) - 2; if (z <= 0) return; g.save(); g.beginPath(); g.roundRect(cx - z / 2, ty - z / 2, z, z, z * 0.2); g.clip(); g.drawImage(m, cx - z / 2, ty - z / 2, z, z); g.restore(); g.strokeStyle = i < album.seen.length ? '#3a9d5d' : '#e39a12'; g.lineWidth = 3; g.beginPath(); g.roundRect(cx - z / 2, ty - z / 2, z, z, z * 0.2); g.stroke(); }); g.restore();
  }
  function ui() {
    const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 }), S = L.S, idle = KIT.idle > TUNING.hintAfter;
    if (phase === 'park') { const held = new Set(press.values()), c = pedals(); button(c[1], S * 0.38, '#e39a12', held.has('汽笛'), ICON.horn); button(c[2], S * (held.has('アクセル') || v > 0.6 ? 0.41 : 0.41 + Math.sin(clock * 7) * 0.03), '#2f6fb0', held.has('アクセル'), ICON.engine); return; }
    if (phase === 'parked') { if (canDim()) { const c = mid(bulb()); button(c, S * (0.4 + Math.sin(clock * 5) * 0.03), '#4a5a9a', false, ICON.night); } return; }
    if (phase === 'title') { // 題名と、大きな「はじめる」
      const W = KIT.w, H = KIT.h, g = KIT.g, z = Math.min(H * 0.2, W * 0.1); pops('きょうの れっしゃ', W / 2, H * 0.17, z, 4, (i) => { const u = Math.min(1, Math.max(0, (t - 0.1 - i * 0.06) / 0.2)); return u < 1 ? u * 1.2 : 1; }); if (veilTo) return;
      const b = mid(startBox()), k = 1 + Math.sin(clock * 4) * 0.035, w = S * 1.42 * k, h = S * 0.8 * k; const pill = (dy, c, q) => { g.fillStyle = c; g.beginPath(); g.roundRect(b.x - w / 2 + q, b.y - h / 2 + q + dy, w - q * 2, h - q * 2, h / 2); g.fill(); }; pill(7, '#235e38', 0); pill(0, '#fff', 0); pill(0, '#3a9d5d', 6);
      g.save(); g.translate(b.x, b.y - h * 0.12); g.scale(h * 0.4, h * 0.4); g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round'; ICON.next(g); g.restore(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(h * 0.21)}px ${ROUND}`; g.fillText('はじめる', b.x, b.y + h * 0.27); return;
    }
    if (phase === 'course') { // 題と、札の名前。札の角にも、同じ緑の矢印
      const G = KIT.g; pops('どこへ いく？', KIT.w / 2, cardBox(0).y * 0.5, Math.min(44, cardBox(0).y * 0.58, KIT.w * 0.06), 2); cards.forEach((_, k) => { if (chosen >= 0 && chosen !== k) return; const b = cardBox(k), e = ease(Math.min(1, t / 0.35)), z = Math.min(27, b.w * 0.082); G.globalAlpha = e; G.textAlign = 'center'; G.textBaseline = 'middle'; G.lineJoin = 'round'; G.font = `800 ${z}px ${ROUND}`; G.strokeStyle = '#fff'; G.lineWidth = z * 0.3; const ty = b.y + b.h - z * 1.15, tx = b.x + b.w / 2 - (b.w < 330 ? 18 : 0); G.strokeText(COURSES[k].name, tx, ty); G.fillStyle = '#3a4a6e'; G.fillText(COURSES[k].name, tx, ty); G.globalAlpha = 1; button({ x: b.x + b.w - 26, y: b.y + b.h - 28 }, S * (0.2 + (idle ? Math.abs(Math.sin(clock * 5 + k)) * 0.03 : 0)), '#3a9d5d', false, ICON.next); });
      if (chosen < 0) button(L.undo2, S * 0.32, '#2e86ab', false, ICON.cars); return;
    }
    if (['leave', 'dark', 'party', 'over', 'quiz', 'right', 'enter'].includes(phase)) return;
    if (atGate()) {
      if (picked) return; for (const e of ends()) { const c = mid(e); button(c, S * 0.34, e.id === '乗せる' ? '#e39a12' : '#2e86ab', false, e.id !== '乗せる' ? ICON.cars : arrived() ? ICON.swap : ICON.board); }
      badgeSpot().slice(0, last() ? 1 : 2).forEach((p, r) => button({ x: p.x + S * 0.31, y: p.y + S * 0.31 }, S * (0.17 + (idle ? Math.abs(Math.sin(clock * 5 + r)) * 0.03 : 0)), '#3a9d5d', false, ICON.next)); return; // 札の角にも、同じ緑の矢印
    }
    if (phase === 'ride') {
      const held = new Set(press.values()), c = pedals(), j = waiting(), G = KIT.g, call = !j && !held.has('アクセル') && (v < -0.05 || (idle && v < 0.1)) ? 1 + Math.sin(clock * 9) * 0.08 : 1, honk = j && byHorn(j) && j.wait <= 0;
      if (j) G.globalAlpha = 0.28; button(c[0], S * 0.38, '#d64933', held.has('ブレーキ'), ICON.pause); button(c[2], S * 0.41 * call, '#2f6fb0', held.has('アクセル'), ICON.engine); G.globalAlpha = 1; // 出来事の間は、使わないボタンを薄くする
      button(c[1], S * (honk ? 0.43 + Math.sin(clock * 8) * 0.045 : 0.38), '#e39a12', held.has('汽笛'), ICON.horn); button(c[3], S * 0.29, '#8264a8', false, ICON.station);
      if (j && j.wait <= 0) bubble(j); return;
    }
    if (phase === 'board') {
      const done = packed(); if (held) for (const c of open(held.type)) { const p = spot(c), r = 26 + Math.sin(clock * 8) * 4; KIT.g.globalAlpha = 0.85; KIT.g.strokeStyle = '#fff'; KIT.g.lineWidth = 5; KIT.g.beginPath(); KIT.g.arc(p.x, p.y, r, 0, 7); KIT.g.stroke(); KIT.g.globalAlpha = 1; } // 乗れる車両に輪が出る
      if (!held && !done && zone.some((z) => z.full)) for (const c of TYPES.flatMap(open).slice(0, 3)) { const p = spot(c), y = p.y - 46 - Math.abs(Math.sin(clock * 5)) * 12, G = KIT.g; G.fillStyle = '#ffd21f'; G.strokeStyle = '#fff'; G.lineWidth = 6; G.lineJoin = 'round'; G.beginPath(); G.moveTo(p.x - 15, y - 16); G.lineTo(p.x + 15, y - 16); G.lineTo(p.x, y + 6); G.closePath(); G.stroke(); G.fill(); } // 片方が満席のとき、まだ乗れる車両を矢印でさす
      button(L.undo, S * (0.32 + (beg > 0 ? Math.abs(Math.sin(clock * 9)) * 0.07 : 0)), '#2e86ab', false, ICON.cars); go(done || aboard() > 0 && idle); return;
    }
    if (moving() || phase === 'alight') return;
    if (yard || (step > 0 && phase !== 'off') || (phase === 'off' && step > 1)) button(L.undo, S * 0.32, yard && !cars.length ? '#8264a8' : '#e07a2f', undoId !== null, yard && !cars.length ? ICON.wrench : ICON.undo);
    if (phase === 'built') go(true);
    if (yard && cars.length) go(full() || cars.length > 1 && idle);
  }
  document.addEventListener('visibilitychange', () => { press.clear(); undoId = null; pull = null; if (document.hidden) { save(); sound.hornOff(); hornAt = -9; } else if (phase === 'over' && Date.now() - closed > REST) location.reload(); slow = []; }); // 離れている間に指が離れても、押しっぱなしにしない。おしまいのまま1時間以上たって開いたら、スタート画面から

  return {
    layout() { measure(); if (!opened) { opened = true; pos = joint() + 1; view(0, true); kept2 = recall(); if (kept2?.mode === 'over') { closed = kept2.closed; kept2 = null; phase = 'over'; scene = 'end'; t = 0; KIT.over = KIT.wake = true; } else title(); view(0, true); } /* おしまいから1時間以内なら、おしまいのまま */ else for (const c of tray) if (c && c !== loose) Object.assign(c, L.slots[c.slot]); },
    down(x, y, id) {
      if (phase === 'park') { const hit = targets().find((q) => inside(q, x, y)); if (!hit) return false; press.set(id, hit.id); KIT.react(x, y, hit.id === '汽笛' ? '#ffd166' : '#9cc8f0', 8); if (hit.id === '汽笛') toot(); else lastPress = 0; return true; }
      if (phase === 'parked') { if (!canDim() || !inside(bulb(), x, y)) return false; KIT.react(x, y, '#cfdcff', 14); goodnight(); return true; }
      if (phase === 'title') { if (veilTo || !inside(startBox(), x, y)) return false; KIT.react(x, y, '#ffe08a', 18); KIT.sound(523, 0.3, 'triangle', 1.5); veilTo = 1; return true; }
      if (phase === 'enter') return false; if (phase === 'course') { if (chosen >= 0 || t < 0.4) return false; if (inside(box('', L.undo2), x, y)) { KIT.react(x, y, '#9fd0ea', 12); KIT.sound(523, 0.2); toYard(); return true; } const k = COURSES.findIndex((_, i) => inside(cardBox(i), x, y)); if (k < 0) return false; pick1(k); return true; }
      if (phase === 'party') { if (t < TUNING.party + TUNING.fade * 0.6 && popAt(x, y)) return true; if (t < TUNING.party) { if (show.lit >= TUNING.flash) { burst(x, y, false); KIT.feedback++; sound.boom(false); } else { KIT.react(x, y, any(HUES), 10); KIT.sound(any([523, 587, 659, 784]), 0.12, 'triangle', 1.2); } } return true; } // 風船は割れる。ほかの所には、小さな花火。続けてたたいたときは、粒だけ
      if (phase === 'over') { if (offerOn() && inside(againBox(), x, y)) ask(); return true; } if (phase === 'quiz') { const k = keys().find((q) => inside(q, x, y)); if (k) press1(k.id, x, y); return true; }
      if (['leave', 'dark', 'right'].includes(phase)) return phase === 'right';
      if (atGate()) {
        if (picked) return false; if (scene === 'end' && t < 1) return false; // 着いた直後の連打で始まらないように
        const to = roads().findIndex((k) => inside(k, x, y)); if (to >= 0) { choose(to); return true; } // 行き先の絵をたたくと、そのまま出発
        const hit = ends().find((r) => inside(r, x, y)); if (!hit) return false;
        scene = 'play'; KIT.react(x, y, '#ffd166', 12); KIT.sound(523, 0.2); if (hit.id === 'つなぎ直す') toYard(); else if (arrived()) getOff(); else toBoard();
        return true;
      }
      if (phase === 'ride') {
        const j = waiting(); if (j && inside(box('', jamSpot(j)), x, y)) { // 通せんぼしている物に触る
          if (byHorn(j)) { press.set(id, '汽笛'); toot(); } else if (j.kind === '木') { pull = { id, x, y, j }; j.bump = 0; j.taps = (j.taps ?? 0) + 1; sound.knock(0); if (j.taps >= 3) { pull = null; help(j); } } else help(j); KIT.react(x, y, '#ffe08a', 10); return true;
        }
        const hit = controls().find((r) => inside(r, x, y)); if (!hit) return false;
        if (hit.id === '駅へ戻る') { KIT.react(x, y, '#9fd0ea', 12); sound.steam(); life.clear(); toYard(); return true; }
        press.set(id, hit.id); KIT.react(x, y, { 汽笛: '#ffd166', アクセル: '#9cc8f0', ブレーキ: '#ff9d8a' }[hit.id], 8);
        if (hit.id === '汽笛') toot(); if (hit.id === 'アクセル') lastPress = 0; if (hit.id === 'ブレーキ') { if (Math.abs(v) > 0.5) sound.squeal(Math.abs(v)); else sound.steam(); }
        return true;
      }
      if (phase === 'board') {
        if (inside(box('', L.undo), x, y)) { KIT.react(x, y, '#9fd0ea', 12); KIT.sound(523, 0.2); toYard(); return true; }
        if (inside(box('', L.go), x, y)) { KIT.react(x, y, '#3a9d5d', 14); KIT.sound(523, 0.2); toGate(); return true; }
        if (held) return false; const far = (g) => Math.min(...g.list.map((m) => Math.hypot(m.x - x, m.y - y))), goal = box('', aim());
        let g = queue.filter((q) => q?.list.length && !q.rush && inside(zoneBox(q.slot), x, y, 4)).sort((p, q) => far(p) - far(q))[0];
        const shut = zone.findIndex((z, i) => z.full && inside(zoneBox(i), x, y)); if (shut >= 0) { zone[shut].no = 0; KIT.sound(300, 0.14, 'sine', 0.85); KIT.react(x, y, '#b9c6d8', 8); KIT.idle = TUNING.hintAfter; return true; } // 満席の所をたたくと、首を振って、空いている方がお手本を見せる
        if (demo && (far(demo.c) < L.S * 0.7 || (!g && inside(goal, x, y)))) g = demo.c; // お手本で動いている列も、その場でつかめる
        if (!g) { if (inside(goal, x, y)) KIT.idle = TUNING.hintAfter; return false; }
        held = g; g.demo = false; g.id = id; g.x = x; g.y = y; g.sx = x; g.sy = y; t = 0; KIT.react(x, y, '#ffe08a', 10); sound.voice(g.list[0].kind); return true;
      }
      if (canUndo() && inside(box('', L.undo), x, y)) { KIT.react(x, y, '#ffb27a', 10); if (yard && cars.length) undoId = id; undo(); return true; }
      if (phase === 'built' && inside(box('', L.go), x, y)) { KIT.react(x, y, '#3a9d5d', 14); KIT.sound(523, 0.2); toYard(); return true; }
      if ((phase !== 'ready' && phase !== 'build') || grab) return false;
      if (canGo() && inside(box('', L.go), x, y)) { KIT.react(x, y, '#3a9d5d', 14); KIT.sound(523, 0.2); if (morn) toCourse(); else toBoard(); return true; }
      if (full()) return false;
      const far = (p) => Math.hypot(p.x - x, p.y - y), goal = box('', aim());
      let c = tray.filter((k) => k && inside(box('', L.slots[k.slot]), x, y, 10)).sort((p, q) => far(p) - far(q))[0];
      if (demo && far(demo) < (c ? far(c) : L.S * 0.7)) { c = demo.c; c.x = demo.x; c.y = demo.y; } // お手本で動いている物は、その場でつかめる
      else if (demo && !c && inside(goal, x, y)) { c = demo.c; c.x = x; c.y = y; } // お手本の行き先をたたいたら、そこに付く
      if (!c) { if (inside(goal, x, y)) KIT.idle = TUNING.hintAfter; return false; } // 置く場所だけを触ったら、すぐお手本を見せる
      loose = c; grab = { id, dx: c.x - x, dy: c.y - y }; KIT.react(x, y, c.color, 8); KIT.sound(440, 0.1, 'triangle', 1.4); return true;
    },
    move(x, y, id) {
      if (press.size) KIT.idle = 0; if (pull?.id === id) { KIT.idle = 0; tug(pull.j, Math.hypot(x - pull.x, y - pull.y)); return; } if (held?.id === id) { KIT.idle = 0; held.x = x; held.y = y; return; } if (!grab || grab.id !== id) return;
      KIT.idle = 0; loose.x = x + grab.dx; loose.y = y + grab.dy; const d = aim();
      if (Math.hypot(loose.x - d.x, loose.y - d.y) < 95 * TUNING.magnet) couple(); // 近づくだけで吸いつく
    },
    up(x, y, id) {
      press.delete(id); if (pull?.id === id) pull = null; if (undoId === id) undoId = null;
      if (held?.id === id) { const g = held; held = null; if (!g.list.length) return; if (g.y < L.low + 10 && Math.hypot(g.x - g.sx, g.y - g.sy) > 40) { if (open(g.type).length) g.rush = true; else refuse(g); } return; } // 景色の上で離せば、残りも近くの車両へ乗る
      if (!grab || grab.id !== id) return; grab = null;
      const o = L.slots[loose.slot], top = Math.min(...L.slots.map((p) => p.y)) - L.S / 2;
      if (loose.y < top + 10 && Math.hypot(loose.x - o.x, loose.y - o.y) > 40) couple(); else loose = null; // 景色の上で離せば、どこでもつながる
    },
    update, draw, targets,
    hint() {
      const tap = (p) => ({ type: 'tap', x: p.x, y: p.y }); if (phase === 'enter') return null; if (phase === 'course') { if (!targets().length) return null; const q = cardBox(TUNING.hintCourse ?? 1); return tap({ x: q.x + q.w / 2, y: q.y + q.h / 2 }); } if (phase === 'park') return tap(pedals()[2]); if (phase === 'parked' || phase === 'title') { const q = targets()[0]; return q ? tap({ x: q.x + q.w / 2, y: q.y + q.h / 2 }) : null; } if (['leave', 'dark', 'party', 'over', 'quiz', 'right'].includes(phase)) return null; if (atGate()) { if (!targets().length) return null; const q = roads()[last() ? 0 : (turns + 1) % 2]; return tap({ x: q.x + L.S / 2, y: q.y + L.S / 2 }); }
      if (phase === 'ride') { const j = waiting(); if (!j) return tap(pedals()[2]); if (j.wait > 0) return null; if (byHorn(j)) return tap(pedals()[1]); const p = jamSpot(j); return j.kind === '木' ? { type: 'drag', from: p, to: { x: p.x - 20, y: p.y + 110 } } : tap(p); } if (phase === 'board') { if (!targets().length) return null; const g = waiters().find((q) => open(q.type).length); if (!g || boarded >= 5) return tap(L.go); const d = aim(); return { type: 'drag', from: { x: L.zones[g.slot].cx, y: L.zones[g.slot].y }, to: { x: d.x, y: d.y } }; } if (!targets().length) return null; if (phase === 'built' || full() || cars.length >= 2) return tap(L.go);
      const d = aim(), c = tray[(step + cars.length) % 3]; return { type: 'drag', from: { x: c.x, y: c.y }, to: { x: d.x, y: d.y } };
    },
    state: () => ({ course, morn, day: here - dawn, tone, inShed, album: album && { person: album.person, cargo: album.cargo, seen: album.seen.length, met: album.met.length }, jam: waiting()?.kind ?? null, solved, plan: plan.map((j) => j.kind).join(','), way: way(), scene, phase, yard, demo: demo && { x: demo.x, y: demo.y }, step, round: phase === 'title' ? 0 : step + cars.length + boarded, /* スタート画面の見本の列車は、進み具合に数えない */ cars: cars.length, boarded, aboard: cars.reduce((n, c) => n + c.riders.length, 0), out: out.length, speed: v, throttle, here, x: xAt(pos), left: goal - pos, level, feedback: KIT.feedback, paused: KIT.paused, replays: KIT.log.replays }),
  };
})();
