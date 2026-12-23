// People and machines, posed and animated entirely in code: one skinned mesh each, hands that
// stay on the gun, feet that plant, and cloth that lags behind.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { mats, damp } from './stage.js';
import { inkMat, lineMat, softCopy } from './sculpt.js';
import { BONES, BUILD, PARENT, rest, bodyGeometry, houndParts, sentryParts } from './bodies.js';

const INK = 0x1a1d28, WHITE = 0xeef1f5, STEEL = 0x5b6373, DARK = 0x2a2e3a, PERP_L = 0xd9a24a, VISOR = 0xff5a2c;

/** Guns are modelled along +z (forward), grip at the origin. Returns the distance to the muzzle. */
function gun(k, id) {
  const X = { rx: Math.PI / 2 }, R = (r, l, z, y, c, o = {}) => k.cyl(r, r, l, o.x || 0, y, z, c, X);
  const grip = (c = INK) => k.rbox(0.034, 0.1, 0.045, 0, -0.045, -0.005, c, { r: 0.012, rx: 0.3 }), stock = (c, l = 0.17) => k.rbox(0.036, 0.055, l, 0, 0.012, -0.06 - l / 2, c, { r: 0.014 }).rbox(0.038, 0.095, 0.03, 0, -0.004, -0.06 - l, INK, { r: 0.012 }), mag = (z, h, c = INK) => k.rbox(0.032, h, 0.055, 0, -0.03 - h / 2, z, c, { r: 0.01, rx: -0.14 });
  switch (id) {
    case 'carbine': grip(); stock(STEEL); mag(0.11, 0.11); k.rbox(0.046, 0.07, 0.24, 0, 0.025, 0.07, STEEL, { r: 0.016 }).rbox(0.05, 0.05, 0.16, 0, 0.022, 0.26, INK, { r: 0.016 }).box(0.052, 0.012, 0.13, 0, 0.034, 0.07, 0xf2b632).rbox(0.026, 0.03, 0.09, 0, 0.078, 0.06, INK, { r: 0.008 }).box(0.018, 0.018, 0.01, 0, 0.08, 0.108, 0x7fe8ff, { glow: 2 }); R(0.014, 0.16, 0.41, 0.028, STEEL); R(0.02, 0.05, 0.48, 0.028, INK); return 0.52;
    case 'smg': grip(); mag(0.045, 0.15, STEEL); k.rbox(0.052, 0.075, 0.22, 0, 0.026, 0.06, 0xc79a3c, { r: 0.018 }).rbox(0.036, 0.04, 0.09, 0, -0.022, 0.15, INK, { r: 0.012 }).box(0.02, 0.018, 0.12, 0, 0.073, 0.05, INK).box(0.02, 0.02, 0.16, 0, 0.03, -0.12, STEEL); R(0.018, 0.1, 0.21, 0.03, INK); return 0.28;
    case 'rifle': grip(); stock(0x5b4a8a, 0.22); mag(0.08, 0.06); k.rbox(0.044, 0.062, 0.3, 0, 0.022, 0.09, 0x5b4a8a, { r: 0.016 }).rbox(0.038, 0.04, 0.2, 0, 0.012, 0.33, INK, { r: 0.014 }); R(0.012, 0.46, 0.58, 0.028, STEEL); R(0.019, 0.08, 0.82, 0.028, INK); R(0.021, 0.2, 0.09, 0.09, INK); R(0.028, 0.05, 0.2, 0.09, INK); k.sph(0.021, 0, 0.09, 0.224, 0xd6b8ff, { glow: 2, sz: 0.4 }); return 0.86;
    case 'scatter': grip(0x7a4a28); stock(0x7a4a28, 0.15); k.rbox(0.056, 0.07, 0.16, 0, 0.022, 0.04, STEEL, { r: 0.018 }).rbox(0.06, 0.05, 0.16, 0, 0.0, 0.25, 0x7a4a28, { r: 0.02 }); for (const x of [0.021, -0.021]) { R(0.021, 0.36, 0.28, 0.036, STEEL, { x }); R(0.025, 0.03, 0.45, 0.036, INK, { x }); } return 0.48;
    case 'pistol': grip(); k.rbox(0.036, 0.045, 0.16, 0, 0.03, 0.05, STEEL, { r: 0.012 }).box(0.038, 0.01, 0.1, 0, 0.034, 0.05, 0x39d6c0); R(0.021, 0.17, 0.21, 0.032, INK); return 0.31;
    case 'kettle': grip(); stock(0x55663a, 0.13); R(0.048, 0.36, 0.2, 0.035, 0x6b7d45); R(0.055, 0.03, 0.37, 0.035, INK); k.cyl(0.07, 0.07, 0.08, 0, 0.01, 0.06, STEEL, { rz: Math.PI / 2 }).rbox(0.03, 0.09, 0.04, 0, -0.05, 0.26, INK, { r: 0.012 }); return 0.4;
    case 'hymnal': grip(); stock(WHITE, 0.14); k.rbox(0.075, 0.095, 0.3, 0, 0.026, 0.08, WHITE, { r: 0.03 }).cyl(0.036, 0.022, 0.17, 0, 0.03, 0.3, STEEL, X).box(0.08, 0.016, 0.22, 0, 0.05, 0.08, 0xff5fb0, { glow: 2.4 }).sph(0.026, 0, 0.03, 0.39, 0xff5fb0, { glow: 3 }); return 0.42;
    case 'cradle': grip(); k.rbox(0.055, 0.07, 0.24, 0, 0.026, 0.05, 0x3c4b80, { r: 0.022 }); R(0.012, 0.2, 0.25, 0.03, INK); k.tor(0.066, 0.012, 0, 0.03, 0.21, 0x86a8ff, { glow: 2.4 }).tor(0.052, 0.011, 0, 0.03, 0.27, 0x86a8ff, { glow: 2.4 }).tor(0.038, 0.01, 0, 0.03, 0.33, 0x86a8ff, { glow: 2.4 }); return 0.36;
    case 'service': grip(); stock(DARK, 0.15); mag(0.1, 0.09); k.rbox(0.052, 0.078, 0.26, 0, 0.024, 0.08, DARK, { r: 0.012 }).box(0.055, 0.016, 0.1, 0, 0.034, 0.1, VISOR, { glow: 1.6 }).rbox(0.05, 0.05, 0.12, 0, 0.018, 0.27, INK, { r: 0.012 }).box(0.054, 0.02, 0.03, 0, 0.022, 0.215, PERP_L); R(0.018, 0.12, 0.38, 0.026, STEEL); return 0.45;
    case 'sidearm': grip(); k.rbox(0.04, 0.055, 0.19, 0, 0.03, 0.06, DARK, { r: 0.012 }).box(0.042, 0.012, 0.06, 0, 0.034, 0.05, PERP_L); R(0.014, 0.04, 0.17, 0.034, INK); return 0.2;
    case 'longrifle': grip(); stock(0x4a1220, 0.22); k.rbox(0.042, 0.06, 0.28, 0, 0.022, 0.08, 0x4a1220, { r: 0.014 }).box(0.045, 0.012, 0.2, 0, 0.0, 0.1, PERP_L); R(0.012, 0.52, 0.48, 0.028, INK); R(0.022, 0.05, 0.75, 0.028, PERP_L); R(0.02, 0.18, 0.08, 0.086, INK); k.sph(0.02, 0, 0.086, 0.174, 0xff2a48, { glow: 3, sz: 0.4 }); return 0.78;
    case 'rotary': k.rbox(0.13, 0.14, 0.26, 0, 0.01, 0.04, DARK, { r: 0.03 }).box(0.135, 0.02, 0.27, 0, 0.05, 0.04, PERP_L).cyl(0.085, 0.085, 0.16, -0.1, -0.02, 0.02, 0x86202f, { rz: Math.PI / 2 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; R(0.018, 0.42, 0.36, 0.01 + Math.sin(a) * 0.045, STEEL, { x: Math.cos(a) * 0.045 }); } R(0.075, 0.03, 0.27, 0.01, PERP_L); R(0.075, 0.03, 0.5, 0.01, INK); return 0.6;
    case 'gavel': R(0.02, 0.86, 0.14, 0, 0x3a2016); for (const z of [-0.26, 0.02, 0.3]) R(0.027, 0.025, z, 0, PERP_L); k.cyl(0.085, 0.085, 0.3, 0, 0, 0.52, 0x7a1a28, { seg: 18 }).cyl(0.096, 0.096, 0.05, 0, 0.13, 0.52, PERP_L, { seg: 18 }).cyl(0.096, 0.096, 0.05, 0, -0.13, 0.52, PERP_L, { seg: 18 }).cyl(0.088, 0.088, 0.03, 0, 0, 0.52, 0xffd24a, { glow: 1.8, seg: 18 }); return 0.56;
    default: return 0.2;
  }
}
// Where the left hand goes on each gun, and which guns only need one.
const FORE = { carbine: 0.3, smg: 0.2, rifle: 0.36, scatter: 0.3, kettle: 0.3, hymnal: 0.24, cradle: 0.2, service: 0.28, longrifle: 0.34, rotary: 0.12, gavel: 0.3 };
const V = (x, y, z) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const _d = V(0, 0, 0), _p = V(0, 0, 0), _e = V(0, 0, 0), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _t = V(0, 0, 0), _m = new THREE.Matrix4();

/** Two-bone reach: upper at S, lengths a and b, end at T, bending towards pole. Everything in the parent's space. */
function reach(upper, lower, S, T, pole, a, b) {
  _d.subVectors(T, S); let d = _d.length(); const D = Math.min(d, (a + b) * 0.999); _d.multiplyScalar(1 / (d || 1));
  const c = clamp((a * a + D * D - b * b) / (2 * a * D || 1), -1, 1); _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  _e.copy(_d).multiplyScalar(a * c).addScaledVector(_p, a * Math.sqrt(1 - c * c));
  _t.copy(_d).multiplyScalar(D).sub(_e).normalize(); _e.normalize();
  upper.quaternion.setFromUnitVectors(DOWN, _e); _q.setFromUnitVectors(DOWN, _t); lower.quaternion.copy(_r.copy(upper.quaternion).invert()).multiply(_q);
}

// How each person stands when nobody is shooting: lean, head tilt, foot spread, and the pose they strike for a portrait.
// g: gun grip [x, y, z, yaw, pitch] from the waist. h: left hand, or null to hold the gun.
const POSE = {
  gold: { lean: 0, hip: 0.02, tilt: 0.05, chin: -0.05, hero: { g: [-0.25, 0.2, 0.16, 0.25, -1.15], h: [0.27, 0.0, 0.02], out: [0.9, 0, -0.3], twist: -0.2 } },
  secret: { lean: 0.12, hip: -0.015, tilt: -0.08, chin: 0.1, low: 0.03, hero: { g: [-0.12, 0.23, 0.2, 0.3, -1.25], h: [-0.06, 0.13, 0.21], out: [0.7, -0.6, 0.1], twist: 0.4 } },
  joy: { lean: 0.03, hip: 0.025, tilt: 0.07, chin: -0.03, hero: { g: [-0.32, 0.27, 0.1, 0.2, -2.2], h: [0.33, 0.02, 0.05], out: [0.9, 0, -0.3], twist: 0.12 } },
  sorrow: { lean: -0.02, hip: 0, tilt: -0.03, chin: 0.06, hero: { g: [-0.2, -0.06, 0.17, 0.2, -1.42], h: [-0.1, 0.13, 0.2], out: [0.9, -0.5, 0.1], twist: 0.22 } },
  silver: { lean: 0.05, hip: -0.02, tilt: 0.1, chin: -0.06, hero: { g: [-0.24, -0.08, 0.14, 0.1, 0.75], h: [0.17, 0.42, 0.17], out: [0.8, -0.5, 0.2], twist: 0.25 } },
  vale: { lean: 0.03, hip: 0.01, tilt: 0.06, chin: 0 }, guard: { lean: 0.02, hip: 0, tilt: 0, chin: 0.04 }, warden: { lean: 0.08, hip: 0, tilt: 0, chin: 0.1, low: 0.03 }, longcoat: { lean: -0.04, hip: 0, tilt: 0.09, chin: 0.05 }, ox: { lean: 0.1, hip: 0, tilt: 0, chin: 0 }, registrar: { lean: -0.03, hip: 0, tilt: 0, chin: 0.06 },
};

export class Figure {
  constructor(u) {
    this.kind = u.kind; this.id = u.id;
    this.u = { uFlash: { value: 0 }, uGhost: { value: 0 } };
    this.mat = inkMat(this.u); this.line = lineMat(this.u, BUILD[u.kind] && u.side !== 'E' ? 0x070814 : 0x14060a);
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.t = Math.random() * 9; this.walk = 0; this.walkT = 0; this.aim = 0; this.aimT = 0; this.recoil = 0; this.fall = 0; this.fallT = 0; this.crouch = 0; this.crouchT = 0; this.lunge = 0; this.yaw = this.yawT = yawOf(u.dir); this.flinch = 0; this.cast = 0; this.hero = 0; this.heroT = 0; this.phase = 0;
    this.sw = { x: 0, z: 0, vx: 0, vz: 0, y: 0, vy: 0 }; this.last = null;
    this.sk = new THREE.Group(); this.body.add(this.sk);
    if (u.kind === 'hound') this.hound(); else if (u.kind === 'turret') this.turret(); else this.person(u);
    this.root.position.set(u.x, 0, u.y); this.body.rotation.y = this.yaw;
  }
  /** A rigid part with its outline. */
  part(parent, g, x, y, z) { const o = new THREE.Group(), m = new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; o.add(m, new THREE.Mesh(g, this.line)); o.position.set(x, y, z); parent.add(o); return o; }
  kit(parent, k) {
    const o = new THREE.Group(); if (k.solid.p.length) { const g = Kit.geometry(k.solid); const m = new THREE.Mesh(g, this.gunMat ||= inkMat(this.u)); m.castShadow = true; o.add(m, new THREE.Mesh(softCopy(g), this.gunLine ||= lineMat(this.u, 0x070710))); }
    if (k.glow.p.length) o.add(new THREE.Mesh(Kit.geometry(k.glow), mats.glow)); parent.add(o); return o;
  }
  person(u) {
    const B = this.B = BUILD[u.kind], R = this.R = rest(u.kind), j = this.j = {}, list = BONES.map((n) => { const b = new THREE.Bone(); b.name = n; j[n] = b; return b; });
    for (const n of BONES) { const p = PARENT[n], r = R[n], q = p ? R[p] : [0, 0, 0]; j[n].position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); (p ? j[p] : this.sk).add(j[n]); }
    j.torso = j.spine; this.sk.scale.setScalar(B.s); this.sk.updateMatrixWorld(true);
    const g = bodyGeometry(u.kind), m = new THREE.SkinnedMesh(g, this.mat), l = new THREE.SkinnedMesh(g, this.line), sk = new THREE.Skeleton(list, BONES.map((n) => new THREE.Matrix4().makeTranslation(-R[n][0], -R[n][1], -R[n][2])));
    for (const q of [m, l]) { q.bind(sk, new THREE.Matrix4()); q.frustumCulled = false; }
    m.castShadow = m.receiveShadow = true; this.sk.add(m, l); this.skin = [m, l];
    this.S = { L: V(B.sh, R.armL[1] - R.spine[1], 0), R: V(-B.sh, R.armL[1] - R.spine[1], 0) }; this.la = R.armL[1] - R.foreL[1]; this.lf = 0.222; this.thigh = R.legL[1] - R.shinL[1]; this.shin = R.shinL[1] - R.footL[1];
    this.arm(u.w.id);
    if (u.kind === 'warden') this.vaultDoor();
    this.h = (1.56 + B.dy + (u.kind === 'longcoat' ? 0.2 : 0)) * B.s;
  }
  /** The shieldbearer carries the door off a vault. */
  vaultDoor() {
    const k = new Kit(), W = 0x86202f, D = 0x4a1220;
    k.rbox(0.66, 0.96, 0.07, 0, 0, 0, W, { r: 0.05 }).rbox(0.54, 0.84, 0.04, 0, 0, 0.035, D, { r: 0.03 }).box(0.4, 0.07, 0.03, 0, 0.33, 0.05, 0x120a0c).box(0.34, 0.03, 0.03, 0, 0.33, 0.06, VISOR, { glow: 2.4 }).tor(0.14, 0.022, 0, -0.04, 0.085, PERP_L).cyl(0.05, 0.05, 0.05, 0, -0.04, 0.08, PERP_L, { rx: Math.PI / 2 });
    for (let i = 0; i < 3; i++) k.box(0.27, 0.022, 0.022, 0, -0.04, 0.085, PERP_L, { rz: (i * Math.PI) / 3 }); for (const x of [-1, 1]) for (const y of [-1, 0, 1]) k.sph(0.022, 0.285 * x, 0.4 * y, 0.04, PERP_L);
    this.shield = this.kit(this.j.spine, k);
  }
  arm(id) {
    if (this.gun) this.gun.removeFromParent(); if (!this.j) return; this.weapon = id;
    const k = new Kit(); this.muzzle = gun(k, id); this.gun = this.kit(this.j.spine, k); this.gun.scale.setScalar(this.kind === 'ox' ? 1.25 : this.kind === 'registrar' ? 1.35 : 1.15); this.gun.visible = id !== 'none'; this.fore = this.kind === 'warden' ? 0 : (FORE[id] || 0) * this.gun.scale.x;
  }
  hound() {
    const P = houndParts(), g = (p) => (this.kgeo ||= {})[p] || (this.kgeo[p] = P[p].geometry()), q = this.q = {};
    q.body = this.part(this.sk, g('body'), 0, 0.46, 0); q.head = this.part(q.body, g('head'), 0, 0.1, 0.34); q.jaw = this.part(q.head, g('jaw'), 0, -0.03, 0.05); q.tail = this.part(q.body, g('tail'), 0, 0.05, -0.38);
    q.legs = [[0.095, 0.17], [-0.095, 0.17], [0.09, -0.25], [-0.09, -0.25]].map(([x, z]) => { const a = this.part(q.body, g('th'), x, -0.05, z), b = this.part(a, g('sh'), 0, -0.17, -0.03); return { a, b, back: z < 0 }; });
    this.h = 0.82; this.muzzle = 0.3;
  }
  turret() { const P = sentryParts(); this.part(this.root, P.base.geometry(), 0, 0, 0); this.tq = this.part(this.sk, P.top.geometry(), 0, 0.64, 0); this.h = 0.98; this.muzzle = 0.55; }
  face(dir) { this.yawT = yawOf(dir); }
  facePoint(x, z) { this.yawT = Math.atan2(x - this.root.position.x, z - this.root.position.z); }
  muzzlePos() {
    if (this.gun && this.root.visible) { this.root.updateMatrixWorld(true); return this.gun.localToWorld(V(0, 0.03, this.muzzle)); }
    const p = this.root.position, a = this.body.rotation.y, r = 0.6; return V(p.x + Math.sin(a) * r, 0.6, p.z + Math.cos(a) * r);
  }
  /** Cloth and hair lag behind the body: a damped spring driven by how the figure moves and turns. */
  swing(dt) {
    const p = this.root.position, s = this.sw; if (!this.last) { this.last = { x: p.x, z: p.z, yaw: this.yaw }; return; } const h = Math.max(dt, 1e-3), dx = clamp((p.x - this.last.x) / h, -9, 9), dz = clamp((p.z - this.last.z) / h, -9, 9), c = Math.cos(this.yaw), n = Math.sin(this.yaw);
    let dy = this.yaw - this.last.yaw; dy = clamp(Math.atan2(Math.sin(dy), Math.cos(dy)) / h, -9, 9); this.last.x = p.x; this.last.z = p.z; this.last.yaw = this.yaw;
    const fwd = dx * n + dz * c, side = dx * c - dz * n, st = Math.min(dt, 0.033); for (const [k, v, T] of [['x', 'vx', clamp(fwd * 0.12, -0.5, 0.95)], ['z', 'vz', clamp(side * 0.1, -0.5, 0.5)], ['y', 'vy', clamp(dy * 0.07, -0.6, 0.6)]]) { s[v] += ((T - s[k]) * 90 - s[v] * 11) * st; s[k] += s[v] * st; }
  }
  tick(dt, t) {
    this.t += dt;
    let d = this.yawT - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * (1 - Math.exp(-14 * dt)); this.body.rotation.y = this.yaw;
    const S = (k, r) => { this[k] = damp(this[k], this[`${k}T`], r, dt); }; S('walk', 12); S('aim', 11); S('crouch', 9); S('fall', 7); S('hero', 6);
    this.recoil = Math.max(0, this.recoil - dt * 6); this.flinch = Math.max(0, this.flinch - dt * 4); this.lunge = Math.max(0, this.lunge - dt * 3.2); this.cast = Math.max(0, this.cast - dt * 2.4);
    this.u.uFlash.value = Math.max(0, this.u.uFlash.value - dt * 5); this.u.uGhost.value = damp(this.u.uGhost.value, this.cloak ? 1 : 0, 6, dt);
    if (!this.root.visible) { this.last = null; return; }
    this.phase += dt * 10.5; const L = Math.sin(Math.min(1, this.lunge) * Math.PI);
    if (this.tq) { const a = this.aim; this.tq.position.z = -this.recoil * 0.08; this.tq.rotation.x = this.fall * 0.7; this.tq.position.y = 0.64 - this.fall * 0.15; this.tq.rotation.y = !this.dead && a < 0.05 ? Math.sin(this.t * 0.8) * 0.25 : damp(this.tq.rotation.y, 0, 8, dt); return; }
    this.swing(dt); if (this.q) return this.lope(L); this.pose(L);
  }
  /** The hound: a proper gallop. */
  lope(L) {
    const q = this.q, w = this.walk, ph = this.phase * 1.35, F = this.fall, s = Math.sin(ph);
    q.legs.forEach((l, i) => { const o = l.back ? Math.PI * 0.8 : 0, k = Math.sin(ph + o + (i % 2) * 0.45); l.a.rotation.x = (l.back ? 0.35 : -0.12) + k * 0.85 * w - F * 0.6 * (l.back ? 1 : -1); l.b.rotation.x = (l.back ? -0.62 : 0.2) - Math.max(0, Math.cos(ph + o)) * 0.9 * w * (l.back ? -0.4 : -1) + F * 0.8; });
    q.body.position.y = 0.46 + Math.abs(s) * 0.07 * w - F * 0.32 + Math.sin(this.t * 3) * 0.004; q.body.rotation.x = s * 0.13 * w; q.head.rotation.x = -s * 0.12 * w - L * 0.45 + Math.sin(this.t * 1.7) * 0.05 + F * 0.4; q.head.rotation.y = (1 - w) * Math.sin(this.t * 0.7) * 0.35 * (1 - this.aim); q.jaw.rotation.x = 0.08 + L * 0.75 + F * 0.5 + Math.max(0, Math.sin(this.t * 5)) * 0.05; q.tail.rotation.set(this.sw.x * 0.5, Math.sin(this.t * 4) * 0.25 - this.sw.y, 0);
    this.sk.position.z = L * 0.5; this.sk.rotation.z = F * 1.35;
  }
  pose(L) {
    const { j, B, R } = this, P = POSE[this.kind], H = this.hero && P.hero ? this.hero : 0, h = P.hero, a = this.aim, w = this.walk, F = this.fall, c = this.crouch * (1 - w * 0.6) * (1 - F), ph = this.phase, s = Math.sin(ph), T = Math.sin(Math.min(1, this.cast) * Math.PI), br = Math.sin(this.t * 2), idle = (1 - w) * (1 - a), heavy = this.kind === 'ox' ? 1.7 : 1;
    // Weight and spine.
    const hipY = R.hips[1] - 0.012 - (P.low || 0) - c * 0.2 - a * (1 - c) * 0.035 - w * 0.03 + Math.abs(Math.cos(ph)) * 0.04 * w * heavy + br * 0.003;
    const hipX = (P.hip * (1 - w) + s * 0.018 * w * heavy) * (1 - F); j.hips.position.set(hipX, hipY, -c * 0.03); j.hips.rotation.set(0, s * -0.12 * w - 0.22 * a, -hipX * 1.6 + s * 0.04 * w);
    const twist = -0.28 * a + s * 0.2 * w + (h ? h.twist * H : 0) - L * 0.35 + T * 0.4;
    j.spine.rotation.set(P.lean + w * 0.2 + c * 0.26 + a * 0.1 + L * 0.42 - this.recoil * 0.13 - this.flinch * 0.32 + T * 0.12, twist, hipX * 2.2 + this.flinch * 0.1); j.spine.scale.set(1 + br * 0.006, 1, 1 + br * 0.012);
    j.head.rotation.set(P.chin - w * 0.12 - c * 0.2 - a * 0.06 + this.flinch * 0.3 + F * 0.2, -twist * 0.85 + 0.22 * a + idle * Math.sin(this.t * 0.55) * 0.28 * (1 - H), P.tilt * idle - a * 0.09);
    // Feet: planted when still, a stride when moving.
    const kneel = c, sp = B.stance, step = 0.27 * w;
    for (const [q, k, o] of [['L', 1, 0], ['R', -1, Math.PI]]) {
      const z = Math.sin(ph + o) * step, lift = Math.max(0, Math.cos(ph + o)) * 0.15 * w, still = 1 - w, front = q === 'L' ? 1 : -1;
      _t.set(mix(sp * k, 0.06 * k, w) + F * 0.09 * k, 0.085 + lift + F * (q === 'L' ? 0.02 : 0.1), z + still * front * (0.03 + a * 0.11 + kneel * 0.15) - kneel * 0.03 + F * (q === 'L' ? 0.04 : -0.05));
      const foot = _t.clone(); foot.sub(j.hips.position); foot.applyQuaternion(_q.copy(j.hips.quaternion).invert());
      const leg = j[`leg${q}`], shn = j[`shin${q}`], ft = j[`foot${q}`]; reach(leg, shn, leg.position, foot, _pole.set(0.2 * k, 0.05, 1), this.thigh, this.shin);
      _q.copy(j.hips.quaternion).multiply(leg.quaternion).multiply(shn.quaternion).invert(); _e2.set(lift * 2.6 + (z < 0 ? -z * 0.9 : 0) * 1, (0.18 + a * 0.1) * k * still, 0); ft.quaternion.copy(_q).multiply(_r.setFromEuler(_e2));
    }
    // The gun, then the hands on it.
    const two = this.fore > 0, sh = B.sh, A = two ? [-0.075 - sh * 0.12, 0.185, 0.17, 0.3, 0] : [-0.05, 0.215, 0.33, 0.28, 0], Cg = two ? [-0.1 - sh * 0.25, 0.015, 0.15 + B.ch[1] * 0.35, 0.85, 0.42] : [-sh - 0.035, -0.12, 0.1, 0.1, 0.85], g = [0, 1, 2, 3, 4].map((i) => mix(Cg[i], A[i], a));
    if (H) for (let i = 0; i < 5; i++) g[i] = mix(g[i], h.g[i], H * (1 - a));
    if (this.kind === 'ox') { g[0] = -0.24; g[1] = mix(-0.08, 0, a); g[2] = 0.3; g[3] = mix(0.35, 0.3, a); g[4] = mix(0.25, 0, a); }
    g[1] += idle * br * 0.004 + w * Math.abs(Math.cos(ph)) * 0.015; g[2] -= this.recoil * 0.075; g[4] -= this.recoil * 0.12 * a; if (!two) g[2] += -s * 0.14 * w * (1 - a); if (L) { g[2] += L * 0.26; g[1] += L * 0.14; g[4] = mix(g[4], -0.2, L); } if (F) { g[0] -= F * 0.16; g[4] = mix(g[4], 0.9, F); }
    this.gun.position.set(g[0], g[1], g[2]); this.gun.rotation.set(g[4], g[3], 0, 'YXZ'); this.gun.updateMatrix();
    const hr = V(0, -0.045, -0.015).applyMatrix4(this.gun.matrix); reach(j.armR, j.foreR, this.S.R, hr, _pole.set(-0.75, -0.75, -0.45), this.la, this.lf);
    const hl = two ? V(0.012, -0.03, this.fore / this.gun.scale.x).applyMatrix4(this.gun.matrix) : V(mix(sh + 0.05, 0.06, a * 0.6), mix(-0.17, 0.02, a) + 0.02, 0.05 + s * 0.17 * w + a * 0.12), pl = _pole.set(0.8, -0.8, -0.2);
    if (H && h.h) { hl.lerp(_t.set(...h.h), H * (1 - a)); pl.lerp(_v.set(...h.out), H); }
    if (this.shield) { hl.set(0.12, 0.09, 0.27); this.shield.position.set(mix(0.1, 0.17, a), -0.02 - c * 0.02, 0.36); this.shield.rotation.set(-P.lean - w * 0.2 - c * 0.2, 0.12 + 0.28 * a, 0); }
    if (T) { const u = Math.min(1, this.cast), k = u > 0.5 ? (1 - u) * 2 : 1; hl.lerp(_t.set(0.3 - k * 0.06, 0.5 - k * 0.05, mix(-0.16, 0.36, k)), Math.min(1, T * 1.6)); pl.set(1, -0.1, 0); }
    if (F) hl.lerp(_t.set(sh + 0.26, 0.2, 0.02), F);
    reach(j.armL, j.foreL, this.S.L, hl, pl, this.la, this.lf);
    // Cloth.
    const W = this.sw, wind = Math.sin(this.t * 1.7) * 0.03 + Math.sin(this.t * 2.9 + 1) * 0.02, bx = clamp(W.x, -0.25, 1) * (1 - F), legf = Math.abs(s) * 0.2 * w;
    j.tB.rotation.set(0.05 + bx * 0.75 + wind + c * 0.42, W.y * 0.4, W.z * 0.6); j.tB2.rotation.set(bx * 0.55 + wind * 1.6 + Math.sin(ph * 2) * 0.1 * w - c * 0.2, 0, W.z * 0.5 + W.y * 0.3);
    j.tL.rotation.set(bx * 0.3 - Math.max(0, s) * 0.3 * w - c * 0.5, 0, 0.03 + legf * 0.5 + W.z * 0.5 + c * 0.1); j.tR.rotation.set(bx * 0.3 - Math.max(0, -s) * 0.3 * w - c * 0.25, 0, -0.03 - legf * 0.5 + W.z * 0.5 - c * 0.1);
    j.cB.rotation.set(0.02 + bx * 0.5 + wind, W.y * 0.4, W.z * 0.5); j.cB2.rotation.set(bx * 0.5 + wind * 2, 0, W.z * 0.4 + W.y * 0.25);
    j.s1.rotation.set(-0.1 + bx * 0.35 + wind * 2.5 - j.spine.rotation.x * 0.7, W.y * 0.9 + Math.sin(this.t * 1.3) * 0.12, W.z * 0.4); j.s2.rotation.set(Math.sin(this.t * 2.6) * 0.16 + bx * 0.3, W.y * 0.8 + Math.sin(this.t * 2.1 + 1) * 0.2, 0);
    // Falling over.
    this.sk.position.set(0, F * 0.14, L * 0.3 - this.recoil * 0.04); this.sk.rotation.x = -F * 1.46 * (this.fallDir || 1); this.sk.rotation.z = F * 0.12; if (F > 0.02) this.sk.position.z += F * 0.55 * (this.fallDir || 1);
  }
}
const _pole = V(0, 0, 0), _v = V(0, 0, 0), _e2 = new THREE.Euler(); void _m;
export const yawOf = (d) => { const a = (d * Math.PI) / 4; return Math.atan2(Math.cos(a), Math.sin(a)); };
export { gun };
