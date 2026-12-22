// A tiny modelling kit: build shapes from coloured primitives and merge them,
// so a whole map is a handful of draw calls. No asset files anywhere.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const cache = new Map();
const geo = (key, make) => {
  let g = cache.get(key);
  if (!g) { g = make(); if (g.index) g = g.toNonIndexed(); cache.set(key, g); }
  return g;
};
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), n3 = new THREE.Matrix3(), c = new THREE.Color();

export class Kit {
  constructor() { this.solid = { p: [], n: [], c: [] }; this.glow = { p: [], n: [], c: [] }; this.at(0, 0, 0); }
  /** Set the origin for the parts that follow. */
  at(x, y, z, ry = 0, sc = 1) { this.base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sc, sc, sc)); return this; }
  add(g, x, y, z, sx, sy, sz, colour, o = {}) {
    e.set(o.rx || 0, o.ry || 0, o.rz || 0);
    m4.compose(v.set(x, y, z), q.setFromEuler(e), s.set(sx, sy, sz)).premultiply(this.base);
    n3.getNormalMatrix(m4);
    c.set(colour);
    const out = o.glow ? this.glow : this.solid, k = o.glow || 1, P = g.attributes.position, N = g.attributes.normal;
    const top = o.top != null ? new THREE.Color(o.top) : null;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m4); out.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); out.n.push(v.x, v.y, v.z);
      const cc = top && v.y > 0.7 ? top : c;
      out.c.push(cc.r * k, cc.g * k, cc.b * k);
    }
    return this;
  }
  box(w, h, d, x, y, z, col, o) { return this.add(geo('b', () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, w, h, d, col, o); }
  /** Rounded box. Radius is relative to size, so scale is baked per shape. */
  rbox(w, h, d, x, y, z, col, o = {}) {
    const r = Math.min(o.r ?? 0.06, w / 2, h / 2, d / 2);
    return this.add(geo(`r${w.toFixed(2)},${h.toFixed(2)},${d.toFixed(2)},${r.toFixed(3)}`, () => new RoundedBoxGeometry(w, h, d, 2, r)), x, y, z, 1, 1, 1, col, o);
  }
  cyl(rt, rb, h, x, y, z, col, o = {}) { const k = rb ? rt / rb : 0; return this.add(geo(`c${k.toFixed(2)},${o.seg || 12}`, () => new THREE.CylinderGeometry(k, 1, 1, o.seg || 12)), x, y, z, rb, h, rb, col, o); }
  sph(r, x, y, z, col, o = {}) { return this.add(geo(`s${o.seg || 12}`, () => new THREE.SphereGeometry(1, o.seg || 12, Math.max(6, (o.seg || 12) * 0.7 | 0))), x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), col, o); }
  ico(r, x, y, z, col, o = {}) { return this.add(geo('i', () => new THREE.IcosahedronGeometry(1, 0)), x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), col, o); }
  tor(r, t, x, y, z, col, o = {}) { return this.add(geo(`t${(t / r).toFixed(2)}`, () => new THREE.TorusGeometry(1, t / r, 6, 20)), x, y, z, r, r, r, col, o); }
  static geometry(b) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    return g;
  }
  group(solidMat, glowMat, shadow = true) {
    const g = new THREE.Group();
    if (this.solid.p.length) { const m = new THREE.Mesh(Kit.geometry(this.solid), solidMat); m.castShadow = m.receiveShadow = shadow; g.add(m); }
    if (this.glow.p.length) g.add(new THREE.Mesh(Kit.geometry(this.glow), glowMat));
    return g;
  }
}
