// 小さな立体を集めて、色つきの1つの形にまとめる道具。まとめるほど描画が軽くなる
import * as THREE from 'three';

const flat = (g) => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
const even = (g) => (g.index ? g.toNonIndexed() : g);
const prism = (() => { // 三角屋根。形の中心が原点、棟はx方向
  const v = [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0], [-0.5, 1, 0], [0.5, 0, -0.5], [-0.5, 0, -0.5]], f = [[0, 1, 2], [0, 2, 3], [4, 5, 3], [4, 3, 2], [1, 4, 2], [5, 0, 3], [5, 4, 1], [5, 1, 0]];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap((i) => [v[i][0], v[i][1] - 0.5, v[i][2]]), 3)); g.computeVertexNormals(); return g;
})();
const SHAPE = {
  box: even(new THREE.BoxGeometry(1, 1, 1)), prism,
  tube: even(new THREE.CylinderGeometry(0.5, 0.5, 1, 16)), post: even(new THREE.CylinderGeometry(0.5, 0.5, 1, 7)),
  cone: flat(new THREE.ConeGeometry(0.5, 1, 8)), flare: even(new THREE.CylinderGeometry(0.5, 0.28, 1, 14)),
  rock: flat(new THREE.IcosahedronGeometry(0.5, 1)), ball: even(new THREE.SphereGeometry(0.5, 14, 10)),
  half: even(new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1, false, 0, Math.PI)),
};
const ROUGH = { rock: flat(new THREE.IcosahedronGeometry(0.5, 0)), ball: even(new THREE.SphereGeometry(0.5, 7, 5)), tube: even(new THREE.CylinderGeometry(0.5, 0.5, 1, 8)), post: even(new THREE.CylinderGeometry(0.5, 0.5, 1, 5)) }; // 小さくて細かく見えない物用
const M = new THREE.Matrix4(), N = new THREE.Matrix3(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), C = new THREE.Color();
export const material = new THREE.MeshLambertMaterial({ vertexColors: true });
export const GLOW = { value: 0 }; // 夜に、明るい黄色で塗った所（窓・ランプ）だけが光る強さ
material.onBeforeCompile = (s) => { s.uniforms.uGlow = GLOW; s.fragmentShader = 'uniform float uGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * uGlow * step(0.95, vColor.r) * step(0.75, vColor.g) * step(vColor.b, 0.5);'); };

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.fine = 0; } // fineより小さい丸い物は、粗い形で済ませる
  // 中心(x,y,z)、大きさ(w,h,d)、向き(ry,rx,rz)
  put(shape, color, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
    const g = (Math.max(w, d) < this.fine * (shape === 'rock' ? 0.55 : 1) && ROUGH[shape]) || SHAPE[shape], a = g.attributes.position, b = g.attributes.normal;
    M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), S.set(w, h, d)); N.getNormalMatrix(M); C.set(color);
    for (let i = 0; i < a.count; i++) {
      V.fromBufferAttribute(a, i).applyMatrix4(M); this.p.push(V.x, V.y, V.z);
      V.fromBufferAttribute(b, i).applyMatrix3(N).normalize(); this.n.push(V.x, V.y, V.z); this.c.push(C.r, C.g, C.b);
    }
    return this;
  }
  box(c, x, y, z, w, h, d, ...r) { return this.put('box', c, x, y, z, w, h, d, ...r); }
  stand(c, x, y, z, w, h, d, ry) { return this.put('box', c, x, y + h / 2, z, w, h, d, ry); } // 足元の高さで置く
  tubeX(c, x, y, z, len, dia, shape = 'tube') { return this.put(shape, c, x, y, z, dia, len, dia, 0, 0, Math.PI / 2); }
  roof(c, x, y, z, len, h, w) { return this.put('half', c, x, y, z, h, len, w, 0, 0, Math.PI / 2); } // かまぼこ形の屋根。hは丸い形の直径なので、見える高さは半分
  tubeZ(c, x, y, z, len, dia) { return this.put('tube', c, x, y, z, dia, len, dia, 0, Math.PI / 2, 0); }
  // 面を1枚。頂点は [x,y,z] を4つ、反時計回り
  quad(color, a, b, c, d) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    V.set(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]).normalize(); C.set(color);
    for (const q of [a, b, c, a, c, d]) { this.p.push(...q); this.n.push(V.x, V.y, V.z); this.c.push(C.r, C.g, C.b); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
  mesh() { const m = new THREE.Mesh(this.build(), material); m.castShadow = m.receiveShadow = true; return m; }
}
