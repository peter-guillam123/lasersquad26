// Sculpting for characters: smooth lofted surfaces, painted per face and weighted to a
// skeleton, so a body is one continuous mesh that bends instead of a stack of blocks.
import * as THREE from 'three';
import { fogged } from './stage.js';

const lerp = (a, b, t) => a + (b - a) * t;
const cat = (a, b, c, d, t) => { const u = t * t, v = u * t; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * u + (3 * b - a - 3 * c + d) * v); };
const sp = (v, n) => Math.sign(v) * Math.abs(v) ** (2 / n);
const wmix = (a, b, t) => { const o = {}; for (const k in a) o[k] = (o[k] || 0) + a[k] * (1 - t); for (const k in b) o[k] = (o[k] || 0) + b[k] * t; return o; };
const asW = (w) => (typeof w === 'string' ? { [w]: 1 } : w);

export class Sculpt {
  constructor(bones) { this.ix = {}; bones?.forEach((b, i) => { this.ix[b] = i; }); this.p = []; this.n = []; this.c = []; this.x = []; this.si = []; this.sw = []; this.w0 = bones?.[0]; }
  /**
   * A grid of points. P(i, j) gives a position, W(i, j) bone weights, C(i, j) the paint of a face:
   * a colour, [colour, sheen, glow], or null for a hole.
   */
  grid(nu, nv, P, W, C, { wrap = false, flip = false } = {}) {
    const pts = [], nm = [], N = nu + 1, a = new THREE.Vector3(), b = new THREE.Vector3(), f = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pts.push(new THREE.Vector3(...P(i, j))); nm.push(new THREE.Vector3()); }
    const face = (p, q, r) => { a.subVectors(pts[q], pts[p]); b.subVectors(pts[r], pts[p]); f.crossVectors(a, b); nm[p].add(f); nm[q].add(f); nm[r].add(f); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * N + i; face(k, k + 1, k + N); face(k + 1, k + N + 1, k + N); }
    if (wrap) for (let j = 0; j <= nv; j++) { const s = j * N, e = s + nu; nm[s].add(nm[e]); nm[e].copy(nm[s]); }
    for (const v of nm) { v.normalize(); if (flip) v.negate(); }
    const col = new THREE.Color();
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      let c = C(i + 0.5, j + 0.5); if (c == null) continue; if (!Array.isArray(c)) c = [c]; col.set(c[0]); const g = c[2] || 0, m = g || 1, k = j * N + i;
      const t = flip ? [k, k + N, k + 1, k + 1, k + N, k + N + 1] : [k, k + 1, k + N, k + 1, k + N + 1, k + N];
      for (const q of t) {
        const v = pts[q], n = nm[q]; this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(col.r * m, col.g * m, col.b * m); this.x.push(c[1] || 0, g ? 1 : 0);
        if (this.w0) { const e = Object.entries(asW(W(q % N, (q / N) | 0))).sort((x, y) => y[1] - x[1]).slice(0, 4), s = e.reduce((x, y) => x + y[1], 0) || 1; for (let z = 0; z < 4; z++) { this.si.push(e[z] ? this.ix[e[z][0]] : 0); this.sw.push(e[z] ? e[z][1] / s : 0); } }
      }
    }
    return this;
  }
  /**
   * Skin a shape over a run of rings: [x, y, z, radiusU, radiusV, weights?].
   * axis 'y' stacks upwards (angle 0 faces forward), 'z' runs forward (angle 0 faces up), 'c' follows the curve.
   */
  loft(rings, o = {}) {
    const { seg = 14, sub = 2, n = 2, axis = 'y', cap = [0.6, 0.6], col = 0xffffff, up = [0, 1, 0], from = -Math.PI, to = Math.PI } = o;
    let R = rings.map((r) => ({ p: r.slice(0, 3), a: r[3], b: r[4] ?? r[3], w: asW(r[5] ?? o.w ?? this.w0 ?? '-') }));
    if (sub > 1 && R.length > 2) { const S = []; for (let i = 0; i < R.length - 1; i++) { const q = [R[Math.max(0, i - 1)], R[i], R[i + 1], R[Math.min(R.length - 1, i + 2)]]; for (let k = 0; k < sub; k++) { const t = k / sub, g = (h) => cat(h(q[0]), h(q[1]), h(q[2]), h(q[3]), t); S.push({ p: [0, 1, 2].map((d) => g((z) => z.p[d])), a: Math.max(0.0005, g((z) => z.a)), b: Math.max(0.0005, g((z) => z.b)), w: wmix(q[1].w, q[2].w, t) }); } } S.push(R[R.length - 1]); R = S; }
    const V3 = (a) => new THREE.Vector3(...a), dirs = R.map((_, i) => V3(R[Math.min(R.length - 1, i + 1)].p).sub(V3(R[Math.max(0, i - 1)].p)).normalize());
    // Close the ends with a dome.
    const dome = (r, d, h, s) => [0.35, 0.7, 0.92, 1].map((k) => { const m = Math.sqrt(1 - k * k), l = Math.min(r.a, r.b) * h * k * s; return { p: [r.p[0] + d.x * l, r.p[1] + d.y * l, r.p[2] + d.z * l], a: Math.max(0.0004, r.a * m), b: Math.max(0.0004, r.b * m), w: r.w, d }; });
    const t0 = cap[0] == null ? [] : dome(R[0], dirs[0], cap[0], -1).reverse(), t1 = cap[1] == null ? [] : dome(R[R.length - 1], dirs[R.length - 1], cap[1], 1), A = t0.length, B = A + R.length - 1;
    const all = [...t0, ...R.map((r, i) => ({ ...r, d: dirs[i] })), ...t1], U = new THREE.Vector3(1, 0, 0), upv = V3(up);
    const frame = all.map((r) => { if (axis === 'y') return [U, new THREE.Vector3(0, 0, 1)]; if (axis === 'z') return [U, new THREE.Vector3(0, 1, 0)]; const s = new THREE.Vector3().crossVectors(upv, r.d).normalize(); return [s, new THREE.Vector3().crossVectors(r.d, s).normalize()]; });
    const pt = (i, j) => { const r = all[j], th = from + ((to - from) * i) / seg, x = sp(Math.sin(th), n) * r.a, y = sp(Math.cos(th), n) * r.b, [u, v] = frame[j]; const q = [r.p[0] + u.x * x + v.x * y, r.p[1] + u.y * x + v.y * y, r.p[2] + u.z * x + v.z * y]; return o.warp ? o.warp(q, th, (j - A) / (B - A)) : q; };
    const jm = Math.round((A + B) / 2), q0 = V3(pt(0, jm)), q1 = V3(pt(1, jm)), q2 = V3(pt(0, Math.min(all.length - 1, jm + 1))), out = q0.clone().sub(V3(all[jm].p));
    const flip = new THREE.Vector3().crossVectors(q1.sub(q0), q2.sub(q0)).dot(out) < 0;
    const paint = typeof col === 'function' ? (i, j) => { const th = from + ((to - from) * i) / seg, k = Math.max(0, Math.min(1, (j - A) / (B - A))), c = pt(Math.floor(i), Math.floor(j)), d = pt(Math.ceil(i), Math.ceil(j)); return col(th, k, (c[1] + d[1]) / 2, (c[0] + d[0]) / 2, (c[2] + d[2]) / 2); } : () => col;
    // Remember the surface, so panels can be cut to fit it.
    this.on = (th, y, lift = 0) => { let j = 0; while (j < all.length - 2 && all[j + 1].p[1] < y) j++; const a0 = all[j].p[1], a1 = all[j + 1].p[1], k = Math.max(0, Math.min(1, (y - a0) / (a1 - a0 || 1))), i = ((th - from) / (to - from)) * seg, a = pt(i, j), b = pt(i, j + 1), q = [0, 1, 2].map((d) => lerp(a[d], b[d], k)), cx = lerp(all[j].p[0], all[j + 1].p[0], k), cz = lerp(all[j].p[2], all[j + 1].p[2], k), l = Math.hypot(q[0] - cx, q[2] - cz) || 1; return [q[0] + ((q[0] - cx) / l) * lift, q[1], q[2] + ((q[2] - cz) / l) * lift]; };
    if (o.ghost) return this;
    const wt = o.weigh ? (i, j) => o.weigh(from + ((to - from) * i) / seg, Math.max(0, Math.min(1, (j - A) / (B - A))), all[j].w) : (i, j) => all[j].w;
    return this.grid(seg, all.length - 1, pt, wt, paint, { wrap: to - from > 6.28, flip: o.inside ? !flip : flip });
  }
  /** A smooth-edged panel laid on the last loft. path(u, v) gives [angle, height], u from -1 to 1 and v from 0 to 1. */
  panel(on, path, col, w, { nu = 14, nv = 10, lift = 0.004 } = {}) { const P = (i, j) => { const [t, y] = path((i / nu) * 2 - 1, j / nv); return on(t, y, lift); }; return this.grid(nu, nv, P, typeof w === 'function' ? (i, j) => w(P(i, j)[1]) : () => w, typeof col === 'function' ? (i, j) => col((i / nu) * 2 - 1, j / nv) : () => col); }
  /** A ball, squashed to taste. */
  ball(x, y, z, rx, ry, rz, col, w, o = {}) { const N = o.rings || 7, R = []; for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + (Math.PI * i) / N; R.push([x, y + Math.sin(a) * ry, z, Math.max(0.0004, Math.cos(a) * rx), Math.max(0.0004, Math.cos(a) * rz)]); } return this.loft(R, { seg: o.seg || 12, sub: 1, cap: [null, null], col, w, ...o }); }
  /** A tapering lock, feather or strap along a curve. rad: [width, thickness] at each point. */
  lock(pts, rad, col, w, o = {}) { return this.loft(pts.map((p, i) => [...p, rad[i][0], rad[i][1], Array.isArray(w) ? w[i] : w]), { axis: 'c', seg: 8, sub: 2, cap: [0.5, 0.5], col, ...o }); }
  /** A block with soft edges. */
  slab(x, y, z, w, h, d, col, b, o = {}) { const e = Math.min(w, h, d) * 0.22; return this.loft([[x, y - h / 2, z, w / 2 - e, d / 2 - e], [x, y - h / 2 + e, z, w / 2, d / 2], [x, y + h / 2 - e, z, w / 2, d / 2], [x, y + h / 2, z, w / 2 - e, d / 2 - e]], { seg: 16, sub: 1, n: 7, cap: [0.02, 0.02], col, w: b, ...o }); }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aX', this.x, 2);
    if (this.w0) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); f('skinWeight', this.sw, 4); }
    return g;
  }
}

// --- ink and cel shading --------------------------------------------------------------------
const ramp = (() => { const N = 64, d = new Uint8Array(N), ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; for (let i = 0; i < N; i++) { const x = i / (N - 1); d[i] = 255 * (0.1 + 0.42 * ss(0.5, 0.54, x) + 0.48 * ss(0.68, 0.72, x)); } const t = new THREE.DataTexture(d, N, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export const inkMat = (extra) => fogged(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }), { extra, ink: true });
export function lineMat(extra, colour = 0x080812, k = 1) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { ...extra, uInk: { value: new THREE.Color(colour) }, uK: { value: k } },
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform float uK;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vec3 n = normalize(normalMatrix * objectNormal);
float w = clamp(-mv.z * .00115, .0045, .021) * uK; mv.xyz += n * w; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform vec3 uInk; uniform float uGhost, uFlash; void main(){ if (uGhost > .5) discard; gl_FragColor = vec4(mix(uInk, vec3(2.,1.5,1.2), uFlash), 1.0); }',
  });
}
/** Average normals of coincident points, so outlines of hard-edged parts have no gaps. */
export function softCopy(g) {
  const o = g.clone(), P = o.attributes.position, N = o.attributes.normal, m = new Map(), key = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i); let v = m.get(k); if (!v) m.set(k, v = new THREE.Vector3()); v.x += N.getX(i); v.y += N.getY(i); v.z += N.getZ(i); }
  for (let i = 0; i < P.count; i++) { const v = m.get(key(i)), l = v.length() || 1; N.setXYZ(i, v.x / l, v.y / l, v.z / l); } return o;
}
