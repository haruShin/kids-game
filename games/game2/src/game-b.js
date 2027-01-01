/* ========== GAME 試作b: 分かれ道のレバーで、走る道を選ぶ。組み立て・連結・運転は game1 と同じ ========== */
const GAME = (() => {
  const LAST = STEPS.length, FOV = 42;
  // phase: gate=道を選んで出発を待つ / build=部品を選ぶ / built=機関車の完成。貨車へ進むボタンを待つ / off=取り外す / ready=車両を選ぶ。出発もできる / snap=吸いつく / clank=衝撃が伝わる / go=1両ぶん進む / ride=運転 / stop=駅に着く
  let scene = 'play', phase = 'build', yard = false, undoId = null, kept = 0, t = 0, // yard=車両をつなぐ場面
    clock = 0, step = 0, here = 0, L = null;
  let cars = [], tray = [], loose = null, grab = null, demo = null, from = null, // demo=お手本で動いている物と、いまの位置
    hole = 0, shock = 9, bags = {}, design = [];
  let pos = 0, v = 0, goal = 0, start = 0, throttle = 0, lastPress = 9, tooted = 9, hornAt = -9, bellAt = 0, chuffN = 0;
  const press = new Map(); // 押している指 → ボタン

  /* --- 3Dの用意 --- */
  const gl = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.NoToneMapping;
  const world3 = new THREE.Scene(); world3.background = new THREE.Color('#bfe6f7'); world3.fog = new THREE.Fog('#cdebf7', 26, 62);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 90);
  world3.add(new THREE.HemisphereLight('#e6f4ff', '#93a36c', 1.75));
  const sun = new THREE.DirectionalLight('#fff0cf', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 }); world3.add(sun, sun.target);
  const world = createWorld(world3), sound = createAudio(KIT.ctx, TUNING.volume);
  let loco = makeLoco(); world3.add(loco);
  // 煙: 丸い玉を使い回す
  const PUFFS = 70, smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 9, 7), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#9aa3a8' }), PUFFS), puffs = []; smoke.frustumCulled = false; world3.add(smoke);
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }); let ghost = null; // つなぐ場所の目印
  const panel = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#fffaf0', transparent: true, opacity: 0.62, fog: false, depthWrite: false })); world3.add(panel);
  const arrows = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(arrowShape(), new THREE.MeshBasicMaterial({ color: '#ffd21f', side: THREE.DoubleSide })); m.visible = false; world3.add(m); return m; });
  function arrowShape() { const s = new THREE.Shape(); [[-0.5, -0.5], [-0.05, -0.5], [0.45, 0], [-0.05, 0.5], [-0.5, 0.5], [0, 0]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); }
  const O = new THREE.Object3D(), V3 = (x, y, z) => new THREE.Vector3(x, y, z), X = V3(), Y = V3(), Z = V3(), MX = new THREE.Matrix4();

  // 線路の上に置く。前後の車輪が線路に乗るので、坂では傾く
  function seat(obj, s, bob = 0) {
    const a = pointAt(s + 0.24), b = pointAt(s - 0.24); X.subVectors(a, b).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X);
    obj.quaternion.setFromRotationMatrix(MX.makeBasis(X, Y, Z)); obj.position.addVectors(a, b).multiplyScalar(0.5); obj.position.y += bob;
  }
  const joint = () => JOINT; // つなぐ場所
  const full = () => cars.length >= TUNING.rounds, canGo = () => phase === 'ready' && cars.length > 0, atGate = () => scene === 'end' || phase === 'gate', moving = () => phase === 'ride' || phase === 'stop';

  /* --- 画面の割りつけ --- */
  function measure() { // いつも横長。右の列にボタン、下に選ぶ物、残りが景色
    const w = KIT.w, h = KIT.h, S = KIT.minTarget, side = Math.min(1, (w - S * 4) / (KIT.pad.l + KIT.pad.r)), tall = Math.min(1, (h - S * 2) / (KIT.pad.t + KIT.pad.b));
    const l = KIT.pad.l * side, mr = KIT.pad.r * side, top = KIT.pad.t * tall, yb = h - KIT.pad.b * tall - S / 2, xr = w - mr - S / 2, room = xr - S / 2 - l, g = Math.min(S * 1.25, room / 3);
    const slots = [-1, 0, 1].map((k) => ({ x: l + room / 2 + k * g, y: yb })), go = { x: xr, y: yb }, undo = { x: xr, y: yb - S }, low = yb - S / 2;
    const area = (x0, x1, y0, y1) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 });
    L = { slots, go, undo, S, l, top, yb, xr, low, pick: area(l, xr - S / 2, 14, low - 10), ride: area(l + 6, w - mr - 6, 16, low + 6), end: area(l + 6, w - mr - 6, 16, low - 6) };
    const xs = slots.map((p) => p.x), ys = slots.map((p) => p.y), x0 = Math.min(...xs) - S / 2 + 4, x1 = Math.max(...xs) + S / 2 - 4, y0 = Math.min(...ys) - S / 2 + 4, y1 = Math.max(...ys) + S / 2 - 2, r = 22;
    const s = new THREE.Shape(), a = (x1 - x0) / 2, b = (y1 - y0) / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    panel.geometry.dispose(); panel.geometry = new THREE.ShapeGeometry(s); L.panel = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[level][0])); gl.setSize(w, h, false); camera.aspect = w / h; view(0, true);
  }

  /* --- カメラ。場面ごとの「ねらい」へ、なめらかに移る --- */
  const cam = { mode: '', look: V3(), off: V3(), x: 0, y: 0, dLook: V3(), dOff: V3(), dx: 0, dy: 0 };
  const steepNear = (x) => { const y = rise(x); return y <= 0 ? 0 : Math.min(1, y / 0.9) ** 2 * (3 - 2 * Math.min(1, y / 0.9)); }; // 坂では低く横から見て、傾きを見せる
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
  function span(from, to, high) { const n = Math.max(2, Math.ceil((to - from) / 1.5)), pts = []; for (let i = 0; i <= n; i++) { const p = pointAt(from + ((to - from) * i) / n); pts.push(p.clone(), p.clone().add(V3(0, high, 0))); } return pts; }
  const smoothBell = (d) => { const u = Math.min(1, Math.max(0, 1 - Math.abs(d)) * 1.6); return u * u * (3 - 2 * u); }; // 近づくほど1に近い
  const SIGHT = [null, { x: WHEEL.x, pts: [[-3.6, 4, WHEEL.z], [3.6, 4, WHEEL.z], [0, 7.9, WHEEL.z]] }, { x: WHALE.x, pts: [[-4.5, 1, WHALE.z], [4.5, 1, WHALE.z], [0, 3.4, WHALE.z]] }];
  function wish() {
    const N = cars.length, long = Math.min(1, N / 8), tail = pos - N - 0.6;
    if (atGate()) { const o = here * LEG + 13, pts = [...span(Math.min(tail, HALT - N - 0.6), HALT + 1, 1.3), V3(o, 3.4, -4.6), V3(o, 0.2, -4.6), V3(o + 1, 3, 3.6), V3(o + 1, 0, 3.6)]; return fit('gate', pts, -0.85 + 0.35 * long, 0.5, 0.62 + 0.15 * long, L.end, 6); } // 列車と、2本に分かれる所が両方見える
    if (moving()) {
      const see = way() && SIGHT[here % 3]; // 見どころに近づくと、全体が入るまで引く
      if (see) { const x = xAt(pos), c = near(see.x, x), w = smoothBell((x - N / 2 - c) / 15); if (w > 0) { const a = span(tail, pos + 2.6, 1.5), m = V3(x - N / 2, 1, bend(x - N / 2, 1)); see.pts.forEach(([dx, y, z]) => a.push(V3(c + dx, y, z).sub(m).multiplyScalar(w).add(m))); return fit('ride', a, -0.7 * (1 - long * 0.5) * (1 - w * 0.6), 0.46 - 0.16 * w, 0.6 + 0.3 * Math.max(w, long), L.ride, 9.5); } }
      const x = xAt(pos), k = Math.max(steepNear(x - 3), steepNear(x), steepNear(x + 4)); return fit('ride', span(tail, pos + 2.6, 1.5), (-0.7 + 0.32 * k) * (1 - long * 0.5), 0.46 - 0.12 * k, 0.6 + 0.3 * Math.max(k, long), L.ride, 9.5); }
    const j = joint(); if (!yard) return fit('build', span(j + 0.35, j + 1.7, 1.3), 0.5, 0.42, 1, L.pick, 3.6);
    return fit('ready', span(j - 0.6, pos + 0.7, 1.35), -0.62 + 0.3 * long, 0.5, 0.75, L.pick, 5);
  }
  function view(dt, now) {
    const [mode, look, off, R] = wish();
    if (now) { cam.dLook.set(0, 0, 0); cam.dOff.set(0, 0, 0); cam.dx = cam.dy = 0; } else if (mode !== cam.mode || Math.abs(cars.length - cam.n) > 0) { cam.dLook.subVectors(cam.look, look); cam.dOff.subVectors(cam.off, off); cam.dx = cam.x - R.x; cam.dy = cam.y - R.y; if (cam.dLook.length() > 40) cam.dLook.set(0, 0, 0); }
    cam.mode = mode; cam.n = cars.length; const k = Math.exp(-dt * 3); cam.dLook.multiplyScalar(k); cam.dOff.multiplyScalar(k); cam.dx *= k; cam.dy *= k;
    cam.look.addVectors(look, cam.dLook); cam.off.addVectors(off, cam.dOff); cam.x = R.x + cam.dx; cam.y = R.y + cam.dy;
    camera.position.addVectors(cam.look, cam.off); camera.lookAt(cam.look); camera.setViewOffset(KIT.w, KIT.h, KIT.w / 2 - cam.x, KIT.h / 2 - cam.y, KIT.w, KIT.h); camera.updateMatrixWorld();
  }
  const steady = () => cam.dLook.length() < 0.1 && cam.dOff.length() < 0.15 && Math.hypot(cam.dx, cam.dy) < 2;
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
    const shown = tray.filter(Boolean), n = shown.filter((c) => COACH.includes(c.kind)).length, set = n === 0 ? COACH : n === shown.length && n > 1 ? LOADED : Math.random() < 0.5 ? COACH : LOADED; // 客車と貨車が、いつも両方ある
    const id = set === COACH ? 'c' : 'f', free = (k) => !shown.some((c) => c.kind === k); if (!bags[id]?.some(free)) bags[id] = set.map((k) => ({ k, o: Math.random() })).sort((a, b) => a.o - b.o).map((b) => b.k);
    const kind = bags[id].splice(bags[id].findIndex(free), 1)[0], colors = COLORS.filter((k) => !shown.some((c) => c.color === k)), color = colors[Math.floor(Math.random() * colors.length)];
    tray[i] = wrap(makeCar(kind, color), i, { kind, color });
  }
  function setGhost(mesh, where) { if (ghost) { world3.remove(ghost); ghost.geometry.dispose(); ghost = null; } if (!mesh) return; ghost = new THREE.Mesh(mesh.geometry.clone(), ghostMat); ghost.userData.c = partCenter(mesh); ghost.userData.where = where; world3.add(ghost); }
  const clear = () => { tray.forEach(drop); tray = []; loose = null; grab = null; setGhost(null); };
  function offer() { // いまの段階で選べる3つを並べる
    clear(); t = 0;
    if (yard) { phase = 'ready'; if (full()) return; for (let i = 0; i < TUNING.choices; i++) fill(i); setGhost(makeCar('石炭', '#ffffff'), 'joint'); }
    else if (step < LAST) { phase = 'build'; for (let i = 0; i < 3; i++) tray.push(wrap(makePart(step, i, design[0]), i, { kind: i, color: ['#33a07a', '#e4572e', '#2e86ab'][i] })); setGhost(tray[1].mesh, 'loco'); }
    else phase = 'built';
    save();
  }
  const addPart = (kind) => { const m = makePart(step, kind, design[0]); loco.add(m); loco.parts.push(m); design.push(kind); step++; };
  const addCar = (kind, color, mesh = makeCar(kind, color)) => { const o = new THREE.Group(); mesh.position.set(0, 0, 0); o.add(mesh); world3.add(o); cars.push({ obj: o, mesh, kind, color }); };
  const freeCar = (c) => { world3.remove(c.obj); c.mesh.geometry.dispose(); };
  const calm = () => { v = throttle = 0; press.clear(); scene = 'play'; };
  function toYard() { setRail(here, way()); yard = true; calm(); pos = joint() + 1 + cars.length; offer(); } // 列車はそのまま、つなぐ場面へ
  function rebuild() { cars.forEach(freeCar); cars = []; yard = false; calm(); pos = joint() + 1; loco.parts.forEach((m) => { loco.remove(m); m.geometry.dispose(); }); loco.parts = []; design = []; step = 0; offer(); }
  // 最後に付けた物を1つ取り外す。車両がなければ、機関車の画面へ戻る
  const canUndo = () => (phase === 'ready' || phase === 'build' || phase === 'built') && !grab && (yard || step > 0);
  function undo() {
    if (yard && !cars.length) { yard = false; offer(); return; }
    phase = 'off'; t = 0; sound.steam(); KIT.sound(420, 0.22, 'triangle', 0.6);
    if (yard) { const c = cars.pop(); from = { car: c, p: c.obj.position.clone(), pos }; } else from = { part: loco.parts[loco.parts.length - 1] };
  }
  function undone() { if (from.car) { pos = from.pos - 1; if (tray.some(Boolean)) { phase = 'ready'; t = 0; save(); } else offer(); } else offer(); }

  /* --- 試作では、開き直すと最初から始まる（続きを覚えない） --- */
  const save = () => { kept = clock; };
  function begin() { setRail(0, 0); for (let i = 0; i < LAST; i++) addPart(Math.floor(Math.random() * 3)); [[any(COACH), 0], [any(LOADED), 1], [any(COACH), 2]].forEach(([k, i]) => addCar(k, COLORS[i])); yard = true; pos = HALT; toGate(); } // 道を選ぶ所から始める
  const any = (a) => a[Math.floor(Math.random() * a.length)];

  /* --- 分かれ道。出発の前にも、分かれ道に着くまで走りながらでも、レバーで切りかえられる --- */
  let turned = 9, turns = 0; // レバーを倒してからの秒数
  const LOCK = FORK - 1.2, canTurn = () => atGate() || (phase === 'ride' && pos < LOCK);
  function toGate() { clear(); calm(); yard = true; phase = 'gate'; t = 0; }
  function turn(to) {
    const same = to === way(); setRail(here, to); goal = railLength() + HALT; turned = 0; if (same) { KIT.sound(520, 0.1, 'triangle', 1.2); return; }
    turns++; sound.clank(); KIT.sound(to ? 660 : 494, 0.35, 'triangle', 1.02); shock = 0; if (navigator.vibrate) navigator.vibrate(30); const q = badgeSpot()[to]; if (atGate()) { KIT.react(q.x, q.y, '#fff3b0', 18); KIT.react(q.x, q.y, to ? '#8fd0f5' : '#ffb27a', 10); }
  }
  // 行き先の札: 2つの道の先に浮かぶ。選んだほうが大きい
  const disc = (c) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: c, fog: false, depthWrite: false, transparent: true })); m.visible = false; world3.add(m); return m; }, plates = [0, 1].map((r) => ({ rim: disc(r ? '#2f7fc4' : '#d9642c'), face: disc('#fffaf0'), s: 1 })); plates.forEach((p) => { p.rim.renderOrder = 1; p.face.renderOrder = 2; });
  const badgeSpot = () => { const q = [0, 1].map(signSpot), m = Math.max(L.l + 170, Math.min(KIT.w - 130, (q[0].x + q[1].x) / 2)), y = Math.max(58, Math.min(L.low - 62, (q[0].y + q[1].y) / 2)); return [{ x: Math.max(q[0].x, m + 62), y: y + 8 }, { x: Math.min(q[1].x, m - 62), y }]; };
  function badges(dt) {
    world.signs.flat().forEach((q) => { q.badge.visible = false; }); const on = atGate(), at = on && badgeSpot();
    plates.forEach((p, r) => {
      p.rim.visible = p.face.visible = on; if (!on) return; const mine = r === way(), q = signOf(r).badge, w = perPx(DEEP), pop = mine && turned < 0.5 ? Math.sin((turned / 0.5) * Math.PI) * 0.22 : 0; p.s += ((mine ? 1 : 0.74) - p.s) * Math.min(1, dt * 12); const R = 54 * (p.s + pop);
      if (q.parent !== world3) world3.add(q); q.visible = true; float(p.rim, at[r].x, at[r].y, DEEP + 0.32); float(p.face, at[r].x, at[r].y, DEEP + 0.31); float(q, at[r].x, at[r].y, DEEP); p.rim.scale.setScalar(R * perPx(DEEP + 0.32)); p.face.scale.setScalar(R * 0.88 * perPx(DEEP + 0.31)); for (const m of [p.rim, p.face]) m.quaternion.copy(camera.quaternion);
      EU.set(0.2, mine ? Math.sin(clock * 2.2) * 0.4 : 0.2, 0); q.quaternion.copy(camera.quaternion).multiply(TILT.setFromEuler(EU)); q.scale.setScalar((R * 1.3 * w) / signOf(r).big);
    });
  }
  const signOf = (r) => world.signs[here % 3][r], signSpot = (r) => { const q = signOf(r); return project(V3(Math.floor(here / 3) * LEG * 3 + q.x, q.m.position.y + 2, q.z)); };

  /* --- 触れるもの --- */
  const box = (id, p, w = L.S, h = L.S) => ({ id, x: p.x - w / 2, y: p.y - h / 2, w, h });
  const inside = (r, x, y, m = 0) => x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m;
  const pedals = () => [{ x: L.l + L.S / 2, y: L.yb }, { x: L.l + L.S * 1.5, y: L.yb }, { x: L.xr, y: L.yb }, { x: L.l + L.S / 2, y: Math.min(L.top + L.S / 2, L.yb - L.S) }];
  const controls = () => ['ブレーキ', '汽笛', 'アクセル', '駅へ戻る'].map((id, i) => box(id, pedals()[i]));
  const ends = () => ['つなぎ直す', 'レバー', '出発'].map((id, i) => box(id, { x: KIT.w / 2 + (i - 1) * L.S * 1.15, y: L.yb }));
  const levers = () => box('レバー', L.undo); // 走っている間のレバー
  const goalPoint = () => pointAt(joint()).add(yard ? V3(0, 0.4, 0) : V3(1, 0.55, 0));
  const aim = () => { const p = project(goalPoint()), h = L.S / 2; return { x: Math.max(L.l + h, Math.min(L.xr - L.S, p.x)), y: Math.max(h, Math.min(L.low - h, p.y)) }; }; // 運ぶ先。画面からはみ出さない
  const settled = (c) => c && Math.hypot(c.x - L.slots[c.slot].x, c.y - L.slots[c.slot].y) < 2;
  function targets() {
    if (atGate()) return ends();
    if (phase === 'ride') return canTurn() ? [...controls(), levers()] : controls();
    if ((phase !== 'ready' && phase !== 'build' && phase !== 'built') || grab || !steady() || !tray.every(settled)) return [];
    const list = !tray.length ? [] : [...tray.map((c, i) => box((phase === 'build' ? '部品' : '車両') + (i + 1), c)), box('つなぐ場所', aim())];
    if (canUndo()) list.push(box('取り外す', L.undo));
    if (phase === 'built') list.push(box('貨車へ', L.go));
    if (canGo()) list.push(box('道を選ぶ', L.go));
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
  function toot() { tooted = 0; hornAt = clock; sound.hornOn(); }
  function depart() { start = pos; goal = railLength() + HALT; tray.forEach(drop); tray = []; phase = 'ride'; t = 0; v = 0; throttle = 0; lastPress = 9; press.clear(); setGhost(null); world.gates.forEach((g) => { g.down = g.go = 0; }); toot(); save(); }

  /* --- 運転。アクセルは押している間だけ効き、坂では重さで引かれる --- */
  const slopeAt = (s) => (rise(xAt(s + 0.3)) - rise(xAt(s - 0.3))) / 0.6;
  const gauge = (k, s) => Math.floor((s - k) / 1.5);
  function drive(dt) {
    const held = new Set(press.values()), left = goal - pos, old = pos; lastPress = held.has('アクセル') ? 0 : lastPress + dt;
    throttle = phase === 'stop' ? 0 : Math.max(0, Math.min(1, 1 - (lastPress - 0.25) / 0.35)); // 離すと、すぐに力が抜ける
    if (phase === 'ride' && left < 7) { phase = 'stop'; t = 0; press.clear(); toot(); }
    if (phase === 'stop') { const top = Math.sqrt(2 * 1.3 * Math.max(0, left)) + 0.1; v += Math.max(-4 * dt, Math.min(2 * dt, Math.min(Math.max(v, 1.1), top) - v)); } // 駅には必ず着く
    else {
      let pull = 0; for (let i = 0; i <= cars.length; i++) pull += slopeAt(pos - i); pull = (TUNING.gravity * pull) / (cars.length + 1); // 列車全体の重さで決まる
      const drag = 0.25 + 0.2 * Math.abs(v) + 0.045 * v * v + (held.has('ブレーキ') ? TUNING.brake : 0);
      const f = throttle * TUNING.power * Math.max(0, 1 - v / 7) - pull;
      if (Math.abs(v) < 0.03 && Math.abs(f) <= drag) v = 0; else { const go = v || f, b = v + (f - Math.sign(go) * drag) * dt; v = v !== 0 && Math.sign(b) !== Math.sign(v) && Math.abs(f) <= drag ? 0 : b; }
    }
    pos += v * dt; if (pos < start) { pos = start; if (v < 0) v = 0; } pos = Math.min(goal, pos);
    // 音: 蒸気はアクセルの力で、ガタンゴトンは車輪がレールの継ぎ目を越えたとき
    const x = xAt(pos), dark = inTunnel(x), speed = Math.abs(v);
    if (Math.floor(pos / 0.5) !== Math.floor(old / 0.5) && (throttle > 0.05 || phase === 'stop')) { sound.chuff(Math.max(0.2, throttle), chuffN++ % 4 === 0, dark); puff(0.7 + throttle * 0.6); }
    [0, 0.17, 0.62, 0.79].forEach((k, i) => { if (gauge(k, pos) !== gauge(k, old)) sound.joint(i % 2 === 0, speed); });
    // 踏切: 近づくと閉まり、最後の車両が抜けると開く
    const tail = xAt(pos - cars.length - 1); let ring = false;
    for (const g of world.gates) { const r = near(g.x, x), shut = way() === 0 && x > r - 8 && tail < r + 0.8; g.down = Math.max(0, Math.min(1, g.down + (shut ? 1.4 : -1.4) * dt)); if (tail > r + 0.8 && g.down === 0) g.go += dt; ring ||= shut; }
    if (ring && clock >= bellAt) { sound.bell(); bellAt = clock + 0.45; }
    if (goal - pos < 0.004) { const w = way(); v = throttle = 0; here++; setRail(here, w); pos = HALT; goal = railLength() + HALT; turned = 9; scene = 'end'; phase = 'gate'; t = 0; tooted = 0; KIT.log.finished++; save(); sound.steam(); KIT.sound(523, 0.7, 'sine', 1.01); }
  }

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
    turned += dt; if (phase === 'gate' && pos < HALT) pos = Math.min(HALT, pos + dt * 7); // つなぎ終えたら、分かれ道の手前まで進む
    t += dt; clock += dt; shock += dt; tooted += dt;
    if (hornAt > -9 && ![...press.values()].includes('汽笛') && clock - hornAt > 0.75) { sound.hornOff(); hornAt = -9; }
    if (hornAt > -9) { tooted = Math.min(tooted, 0.45); if (clock - hornAt > 3) { sound.hornOff(); hornAt = -9; } if (Math.floor(clock / 0.07) !== Math.floor((clock - dt) / 0.07)) puff(1.3); }
    for (const p of puffs) { p.t += dt; p.p.y += dt * (0.9 - p.t * 0.35); p.p.x += dt * p.w * 0.4; p.p.z += dt * p.w * 0.3; }
    while (puffs.length && puffs[0].t > 1.5) puffs.shift();
    for (const c of tray) { if (!c) continue; c.born += dt; if (c === loose) continue; const p = L.slots[c.slot], k = Math.min(1, dt * 14); c.x += (p.x - c.x) * k; c.y += (p.y - c.y) * k; } // 離すと元の場所へ戻る
    if (scene === 'end') return;
    if (moving() && clock - kept > 0.5) save();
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
    const shake = (s) => (moving() ? Math.abs(Math.sin(s * 4.2)) * 0.006 * Math.min(3, Math.abs(v)) : 0);
    seat(loco, pos + jolt(N), shake(pos)); loco.spin(pos / 0.135); if (!yard && phase === 'clank') loco.position.y += Math.sin(Math.min(1, t / 0.3) * Math.PI) * 0.06; loco.updateMatrixWorld();
    cars.forEach((c, i) => seat(c.obj, pos - i - 1 + jolt(N - 1 - i), shake(pos - i)));
    if (phase === 'off') { const u = Math.min(1, t / 0.3), k = Math.max(0.001, 1 - u * u); if (from.car) { from.car.obj.position.copy(from.p).add(V3(-u * 0.9, u * 0.9, u * 0.5)); from.car.obj.scale.setScalar(k); } else { from.part.position.y = u * 0.8; from.part.scale.setScalar(k); } } // 浮き上がって消える
    world.signs.forEach((two, k) => two.forEach((q, r) => { // 選んだ道の看板は、大きくなって弾む
      q.m.position.x = near(k * LEG + q.x - k * LEG, cam.look.x); const mine = k === here % 3 && canTurn() && !(phase === 'ready'), on = mine && r === way(), b = on && turned < 0.6 ? Math.sin((turned / 0.6) * Math.PI) * 0.35 : 0, to = on ? 1.6 : mine ? 1.25 : 1.3; q.s = (q.s ?? 1) + (to - (q.s ?? 1)) * Math.min(1, dt * 10); q.m.scale.setScalar(q.s + b); q.m.visible = !(mine && atGate()); q.m.rotation.y = on ? Math.sin(clock * 2) * 0.25 : 0; }));
    arrows.forEach((a, i) => { a.visible = canTurn() && phase !== 'ready' && moving() === (phase === 'ride'); if (!a.visible) return; const u = (clock * 0.55 + i / arrows.length) % 1; seat(a, FORK - 2.6 + u * 13.5); a.position.y += 0.42; a.scale.setScalar(Math.sin(u * Math.PI) ** 0.6 * (turned < 0.5 ? 1.35 : 1)); }); // 選んだ線路の上を、矢印が流れる
    view(dt); world.update(cam.look.x, dt, clock, tooted, !world3.userData.ready); world3.userData.ready = true;
    sun.target.position.copy(cam.look); sun.position.copy(cam.look).add(V3(7, 15, 9)); sun.target.updateMatrixWorld();
    // 選ぶ物は、カメラの前に浮かべて少し回す
    const choose = (phase === 'ready' || phase === 'build' || phase === 'snap' || phase === 'clank' || phase === 'go' || phase === 'off') && scene === 'play' && tray.some(Boolean), w = perPx(DEEP), idle = (phase === 'ready' || phase === 'build') && !grab && KIT.idle > TUNING.hintAfter;
    panel.visible = choose; if (choose) { float(panel, L.panel.x, L.panel.y, DEEP + 0.4); panel.quaternion.copy(camera.quaternion); panel.scale.setScalar(perPx(DEEP + 0.4)); }
    const dest = choose || phase === 'snap' ? aim() : null, show = KIT.idle - TUNING.hintAfter, pick = Math.floor(show / 2.4) % 3; demo = null;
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
    badges(dt); gl.render(world3, camera);
  }
  const mix = (hex, f) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * f)).join(',')})`; };
  function button(p, r, color, down, icon) { // 丸いボタン。押している間は沈む
    const g = KIT.g, d = down ? 0 : r * 0.14; KIT.circle(p.x, p.y + r * 0.1, r, mix(color, 0.6)); KIT.circle(p.x, p.y + r * 0.1 - d, r, '#fff'); KIT.circle(p.x, p.y + r * 0.1 - d, r * 0.87, down ? mix(color, 0.85) : color);
    g.save(); g.translate(p.x, p.y + r * 0.1 - d); g.scale(r, r); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 0.12; g.lineJoin = g.lineCap = 'round'; icon(g); g.restore();
  }
  const tri = (g, x, s) => { g.beginPath(); g.moveTo(x - s * 0.5, -s * 0.75); g.lineTo(x + s * 0.7, 0); g.lineTo(x - s * 0.5, s * 0.75); g.closePath(); g.fill(); g.stroke(); };
  const ICON = {
    play: (g) => tri(g, 0.02, 0.5), fast: (g) => { tri(g, -0.26, 0.36); tri(g, 0.24, 0.36); },
    undo: (g) => { g.lineWidth = 0.15; g.beginPath(); g.arc(0.02, 0.06, 0.34, -2.5, 2.2); g.stroke(); g.beginPath(); g.moveTo(-0.56, -0.02); g.lineTo(-0.42, -0.42); g.lineTo(-0.08, -0.16); g.closePath(); g.fill(); }, // 戻る矢印
    fork: (g) => { g.lineWidth = 0.15; g.beginPath(); g.moveTo(-0.5, 0.05); g.lineTo(-0.15, 0.05); g.lineTo(0.3, -0.34); g.moveTo(-0.15, 0.05); g.lineTo(0.3, 0.36); g.stroke(); for (const [y, r] of [[-0.36, -0.7], [0.38, 0.65]]) { g.save(); g.translate(0.36, y); g.rotate(r); g.beginPath(); g.moveTo(-0.08, -0.17); g.lineTo(0.2, 0); g.lineTo(-0.08, 0.17); g.closePath(); g.fill(); g.restore(); } }, // 分かれ道
    station: (g) => { g.beginPath(); for (const [x, y] of [[0, -0.52], [0.56, -0.02], [0.38, -0.02], [0.38, 0.44], [0.12, 0.44], [0.12, 0.12], [-0.12, 0.12], [-0.12, 0.44], [-0.38, 0.44], [-0.38, -0.02], [-0.56, -0.02]]) g.lineTo(x, y); g.closePath(); g.fill(); }, // 家
    pause: (g) => { for (const x of [-0.2, 0.2]) { g.beginPath(); g.roundRect(x - 0.11, -0.38, 0.22, 0.76, 0.06); g.fill(); } },
    lever: (g) => { const a = (way() ? -1 : 1) * 0.62 * Math.min(1, turned / 0.12) * (turned < 0.35 ? 1 + Math.sin(turned * 30) * 0.15 : 1); g.beginPath(); g.roundRect(-0.42, 0.28, 0.84, 0.2, 0.08); g.fill(); g.save(); g.translate(0, 0.3); g.rotate(a); g.lineWidth = 0.16; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -0.62); g.stroke(); g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(0, -0.66, 0.2, 0, 7); g.fill(); g.lineWidth = 0.07; g.stroke(); g.restore(); }, // 倒れるレバー
    horn: (g) => { g.beginPath(); g.moveTo(-0.5, -0.12); g.lineTo(-0.28, -0.12); g.lineTo(0.04, -0.36); g.lineTo(0.04, 0.36); g.lineTo(-0.28, 0.12); g.lineTo(-0.5, 0.12); g.closePath(); g.fill(); g.stroke(); for (const r of [0.24, 0.46]) { g.beginPath(); g.arc(0.08, 0, r, -0.7, 0.7); g.stroke(); } },
    cars: (g) => { for (const x of [-0.31, 0.31]) { g.beginPath(); g.roundRect(x - 0.25, -0.26, 0.5, 0.36, 0.06); g.fill(); for (const o of [-0.13, 0.13]) { g.beginPath(); g.arc(x + o, 0.23, 0.09, 0, 7); g.fill(); } } g.lineWidth = 0.08; g.beginPath(); g.moveTo(-0.1, 0.02); g.lineTo(0.1, 0.02); g.stroke(); }, // 連なった車両
    wrench: (g) => { g.save(); g.rotate(-0.78); g.beginPath(); g.roundRect(-0.1, -0.12, 0.2, 0.68, 0.09); g.fill(); g.lineWidth = 0.17; g.beginPath(); g.arc(0, -0.3, 0.19, -0.95, 4.1); g.stroke(); g.restore(); }, // スパナ
  };
  function draw() {
    const now = performance.now(), dt = Math.min(0.05, (now - (draw.last || now)) / 1000); draw.last = now; tune(); render(dt);
    const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 }), S = L.S, idle = KIT.idle > TUNING.hintAfter;
    if (atGate()) { const [b, a, c] = ends().map(mid), call = idle ? Math.abs(Math.sin(clock * 5)) * 0.05 : 0; button(a, S * (0.44 + call), way() ? '#2f7fc4' : '#d9642c', turned < 0.15, ICON.lever); button(b, S * 0.34, '#2e86ab', false, ICON.cars); button(c, S * 0.4, '#3a9d5d', false, ICON.play); return; }
    if (phase === 'ride') { const held = new Set(press.values()), c = pedals(), call = !held.has('アクセル') && (v < -0.05 || (idle && v < 0.1)) ? 1 + Math.sin(clock * 9) * 0.08 : 1; button(c[0], S * 0.38, '#d64933', held.has('ブレーキ'), ICON.pause); button(c[1], S * 0.38, '#e39a12', held.has('汽笛'), ICON.horn); button(c[2], S * 0.4 * call, '#3a9d5d', held.has('アクセル'), ICON.fast); button(c[3], S * 0.31, '#2e86ab', false, ICON.station); if (canTurn()) button(L.undo, S * 0.38, way() ? '#2f7fc4' : '#d9642c', turned < 0.15, ICON.lever); return; }
    if (moving()) return;
    if (yard || (step > 0 && phase !== 'off') || (phase === 'off' && step > 1)) button(L.undo, S * 0.32, yard && !cars.length ? '#8264a8' : '#e07a2f', undoId !== null, yard && !cars.length ? ICON.wrench : ICON.undo);
    if (phase === 'built') button(L.go, S * (0.42 + Math.sin(clock * 6) * 0.03), '#3a9d5d', false, ICON.cars);
    if (yard && cars.length) button(L.go, S * (full() ? 0.44 + Math.sin(clock * 6) * 0.03 : 0.37), '#d9642c', false, ICON.fork);
  }
  document.addEventListener('visibilitychange', () => { press.clear(); undoId = null; if (document.hidden) { save(); sound.hornOff(); hornAt = -9; } slow = []; }); // 離れている間に指が離れても、押しっぱなしにしない

  return {
    layout() { measure(); if (!pos) { pos = joint() + 1; view(0, true); begin(); view(0, true); } else for (const c of tray) if (c && c !== loose) Object.assign(c, L.slots[c.slot]); },
    down(x, y, id) {
      if (atGate()) {
        const hit = ends().find((r) => inside(r, x, y)); if (!hit) { const near2 = badgeSpot().map((q) => Math.hypot(q.x - x, q.y - y)), r = near2[0] < near2[1] ? 0 : 1; if (near2[r] > L.S * 0.6) return false; turn(r); return true; } // 行き先の札をたたいても、その道になる
        if (hit.id === 'レバー') { KIT.react(x, y, '#ffd21f', 12); turn(way() ? 0 : 1); return true; }
        if (scene === 'end' && t < 1) return false; // 着いた直後の連打で始まらないように
        if (scene === 'end') KIT.log.replays++; scene = 'play'; KIT.react(x, y, '#ffd166', 12); KIT.sound(523, 0.2);
        if (hit.id === '出発') depart(); else toYard();
        return true;
      }
      if (phase === 'ride' && canTurn() && inside(levers(), x, y)) { KIT.react(x, y, '#ffd21f', 12); turn(way() ? 0 : 1); return true; }
      if (phase === 'ride') {
        const hit = controls().find((r) => inside(r, x, y)); if (!hit) return false;
        if (hit.id === '駅へ戻る') { KIT.react(x, y, '#9fd0ea', 12); sound.steam(); toYard(); return true; }
        press.set(id, hit.id); KIT.react(x, y, { 汽笛: '#ffd166', アクセル: '#8fe0a8', ブレーキ: '#ff9d8a' }[hit.id], 8);
        if (hit.id === '汽笛') toot(); if (hit.id === 'アクセル') lastPress = 0; if (hit.id === 'ブレーキ') { if (Math.abs(v) > 0.5) sound.squeal(Math.abs(v)); else sound.steam(); }
        return true;
      }
      if (canUndo() && inside(box('', L.undo), x, y)) { KIT.react(x, y, '#ffb27a', 10); if (yard && cars.length) undoId = id; undo(); return true; }
      if (phase === 'built' && inside(box('', L.go), x, y)) { KIT.react(x, y, '#3a9d5d', 14); KIT.sound(523, 0.2); toYard(); return true; }
      if ((phase !== 'ready' && phase !== 'build') || grab) return false;
      if (canGo() && inside(box('', L.go), x, y)) { KIT.react(x, y, '#ffb27a', 14); KIT.sound(523, 0.2); toGate(); return true; }
      if (full()) return false;
      const far = (p) => Math.hypot(p.x - x, p.y - y), goal = box('', aim());
      let c = tray.filter((k) => k && inside(box('', L.slots[k.slot]), x, y, 10)).sort((p, q) => far(p) - far(q))[0];
      if (demo && far(demo) < (c ? far(c) : L.S * 0.7)) { c = demo.c; c.x = demo.x; c.y = demo.y; } // お手本で動いている物は、その場でつかめる
      else if (demo && !c && inside(goal, x, y)) { c = demo.c; c.x = x; c.y = y; } // お手本の行き先をたたいたら、そこに付く
      if (!c) { if (inside(goal, x, y)) KIT.idle = TUNING.hintAfter; return false; } // 置く場所だけを触ったら、すぐお手本を見せる
      loose = c; grab = { id, dx: c.x - x, dy: c.y - y }; KIT.react(x, y, c.color, 8); KIT.sound(440, 0.1, 'triangle', 1.4); return true;
    },
    move(x, y, id) {
      if (press.size) KIT.idle = 0; if (!grab || grab.id !== id) return;
      KIT.idle = 0; loose.x = x + grab.dx; loose.y = y + grab.dy; const d = aim();
      if (Math.hypot(loose.x - d.x, loose.y - d.y) < 95 * TUNING.magnet) couple(); // 近づくだけで吸いつく
    },
    up(x, y, id) {
      press.delete(id); if (undoId === id) undoId = null; if (!grab || grab.id !== id) return; grab = null;
      const o = L.slots[loose.slot], top = Math.min(...L.slots.map((p) => p.y)) - L.S / 2;
      if (loose.y < top + 10 && Math.hypot(loose.x - o.x, loose.y - o.y) > 40) couple(); else loose = null; // 景色の上で離せば、どこでもつながる
    },
    update, draw, targets,
    hint() {
      const tap = (p) => ({ type: 'tap', x: p.x, y: p.y }); if (atGate()) { const q = ends()[scene === 'end' || !turns ? 1 : 2]; return tap({ x: q.x + L.S / 2, y: q.y + L.S / 2 }); }
      if (phase === 'ride') return tap(pedals()[2]); if (!targets().length) return null; if (phase === 'built' || full() || cars.length >= 4) return tap(L.go);
      const d = aim(), c = tray[(step + cars.length) % 3]; return { type: 'drag', from: { x: c.x, y: c.y }, to: { x: d.x, y: d.y } };
    },
    state: () => ({ way: way(), scene, phase, yard, demo: demo && { x: demo.x, y: demo.y }, step, round: step + cars.length, cars: cars.length, speed: v, throttle, here, x: xAt(pos), left: goal - pos, level, feedback: KIT.feedback, paused: KIT.paused, replays: KIT.log.replays }),
  };
})();
