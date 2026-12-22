// Articulated low-poly people and machines, animated entirely in code.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { fogged, mats, damp } from './stage.js';
import { CREW } from '../core/data.js';

const INK = 0x16181f, WHITE = 0xeef1f5, STEEL = 0x4a505c, DARK = 0x23262f;
const PERP = 0x7a1f2b, PERP_D = 0x3d141c, PERP_L = 0xd9a05a, VISOR = 0xff4a2a;

/** Guns are modelled along +z (forward), grip at the origin. */
function gun(k, id) {
  const g = (c, x = 0) => ({ glow: 2.2 });
  switch (id) {
    case 'carbine': k.rbox(0.07, 0.11, 0.42, 0, 0.02, 0.14, STEEL, { r: 0.02 }).box(0.04, 0.04, 0.22, 0, 0.04, 0.44, INK).box(0.05, 0.14, 0.07, 0, -0.09, 0.16, INK).box(0.075, 0.02, 0.2, 0, 0.03, 0.12, 0x7fe8ff, { glow: 1.6 }); return 0.56;
    case 'smg': k.rbox(0.08, 0.12, 0.28, 0, 0.02, 0.1, 0xb8903a, { r: 0.02 }).box(0.04, 0.04, 0.1, 0, 0.03, 0.28, INK).box(0.05, 0.18, 0.06, 0, -0.11, 0.08, INK); return 0.34;
    case 'rifle': k.rbox(0.07, 0.1, 0.5, 0, 0.02, 0.16, 0x5b4a78, { r: 0.02 }).cyl(0.02, 0.02, 0.55, 0, 0.04, 0.66, INK, { rx: Math.PI / 2 }).cyl(0.035, 0.035, 0.2, 0, 0.12, 0.14, INK, { rx: Math.PI / 2 }).sph(0.03, 0, 0.12, 0.25, 0xd6b8ff, { glow: 2 }); return 0.94;
    case 'scatter': k.rbox(0.09, 0.12, 0.34, 0, 0.02, 0.1, 0x6b4326, { r: 0.02 }).cyl(0.035, 0.035, 0.32, 0.035, 0.04, 0.38, STEEL, { rx: Math.PI / 2 }).cyl(0.035, 0.035, 0.32, -0.035, 0.04, 0.38, STEEL, { rx: Math.PI / 2 }); return 0.55;
    case 'pistol': k.rbox(0.055, 0.08, 0.18, 0, 0.03, 0.08, INK, { r: 0.015 }).cyl(0.03, 0.03, 0.2, 0, 0.035, 0.26, STEEL, { rx: Math.PI / 2 }).box(0.05, 0.12, 0.05, 0, -0.05, 0.02, INK); return 0.37;
    case 'kettle': k.cyl(0.075, 0.075, 0.42, 0, 0.04, 0.22, 0x5a6b3a, { rx: Math.PI / 2 }).cyl(0.11, 0.11, 0.12, 0, -0.02, 0.1, STEEL, { rz: Math.PI / 2 }).rbox(0.07, 0.1, 0.2, 0, 0, -0.04, INK, { r: 0.02 }); return 0.45;
    case 'hymnal': k.rbox(0.13, 0.15, 0.4, 0, 0.02, 0.1, WHITE, { r: 0.04 }).cyl(0.05, 0.03, 0.2, 0, 0.03, 0.4, STEEL, { rx: Math.PI / 2 }).box(0.14, 0.03, 0.3, 0, 0.05, 0.1, 0xff5fb0, { glow: 2.6 }).sph(0.035, 0, 0.03, 0.5, 0xff5fb0, { glow: 3 }); return 0.52;
    case 'cradle': k.rbox(0.09, 0.1, 0.3, 0, 0.02, 0.08, 0x33406b, { r: 0.03 }).tor(0.09, 0.018, 0, 0.03, 0.3, 0x86a8ff, { glow: 2.4 }).tor(0.065, 0.015, 0, 0.03, 0.38, 0x86a8ff, { glow: 2.4 }); return 0.42;
    case 'service': k.rbox(0.07, 0.11, 0.4, 0, 0.02, 0.14, DARK, { r: 0.02 }).box(0.04, 0.04, 0.2, 0, 0.03, 0.42, INK).box(0.074, 0.02, 0.1, 0, 0.03, 0.18, VISOR, { glow: 1.6 }); return 0.54;
    case 'sidearm': k.rbox(0.07, 0.09, 0.22, 0, 0.03, 0.09, DARK, { r: 0.02 }).box(0.05, 0.12, 0.05, 0, -0.05, 0.02, INK); return 0.24;
    case 'longrifle': k.rbox(0.06, 0.09, 0.46, 0, 0.02, 0.14, 0x2a2024, { r: 0.02 }).cyl(0.018, 0.018, 0.6, 0, 0.03, 0.66, INK, { rx: Math.PI / 2 }).cyl(0.03, 0.03, 0.18, 0, 0.1, 0.12, INK, { rx: Math.PI / 2 }).sph(0.026, 0, 0.1, 0.22, 0xff3355, { glow: 3 }); return 0.96;
    case 'rotary': k.rbox(0.16, 0.18, 0.3, 0, 0, 0.05, DARK, { r: 0.04 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; k.cyl(0.022, 0.022, 0.42, Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.4, STEEL, { rx: Math.PI / 2 }); } return 0.62;
    case 'gavel': k.cyl(0.03, 0.03, 0.7, 0, 0, 0.12, 0x2a1a10, { rx: Math.PI / 2 }).rbox(0.16, 0.16, 0.3, 0, 0, 0.5, PERP_L, { r: 0.04, ry: Math.PI / 2 }).box(0.32, 0.03, 0.17, 0, 0, 0.5, 0xffd24a, { glow: 2.4 }); return 0.56;
    default: return 0.2;
  }
}

const SPEC = {
  // scale, width, and a dress function that adds each person's silhouette
  gold: { s: 1, w: 1, dress(p, C) { p.torso.rbox(0.36, 0.1, 0.3, 0, 0.36, 0, C, { r: 0.05 }); p.torso.box(0.1, 0.26, 0.03, 0.1, 0.18, 0.15, C); p.head.cyl(0.155, 0.17, 0.09, 0, 0.2, 0, INK).box(0.26, 0.025, 0.16, 0, 0.165, 0.15, INK).box(0.08, 0.04, 0.02, 0, 0.2, 0.17, C, { glow: 1.5 }); } },
  secret: { s: 0.96, w: 0.86, dress(p, C) { p.head.sph(0.2, 0, 0.09, -0.03, INK, { sy: 1.08 }).box(0.2, 0.05, 0.03, 0, 0.08, 0.15, C, { glow: 2.4 }); p.torso.rbox(0.3, 0.34, 0.06, 0, 0.12, -0.15, INK, { r: 0.03 }); }, face: false },
  joy: { s: 1.05, w: 1.28, dress(p, C) { p.armL.rbox(0.2, 0.16, 0.22, 0, -0.02, 0, C, { r: 0.06 }); p.armR.rbox(0.2, 0.16, 0.22, 0, -0.02, 0, C, { r: 0.06 }); p.head.sph(0.175, 0, 0.13, -0.03, CREW.joy.hair).sph(0.09, 0, 0.26, -0.1, CREW.joy.hair); p.head.box(0.24, 0.07, 0.04, 0, 0.16, 0.13, 0xffc04a, { glow: 1.3 }); p.torso.box(0.38, 0.07, 0.26, 0, -0.06, 0, 0x8a5a2a); } },
  sorrow: { s: 1.07, w: 0.9, dress(p, C) { p.hips.rbox(0.34, 0.34, 0.26, 0, -0.12, -0.01, INK, { r: 0.05 }).box(0.02, 0.3, 0.02, 0.1, -0.12, 0.13, C); p.head.sph(0.165, 0, 0.12, -0.02, C, { sy: 0.85 }).cyl(0.165, 0.17, 0.06, 0, 0.1, 0, 0x6b5fc0); p.torso.rbox(0.36, 0.09, 0.28, 0, 0.36, 0, INK, { r: 0.04 }); } },
  silver: { s: 0.95, w: 0.95, dress(p, C) { p.head.sph(0.17, 0, 0.11, -0.03, CREW.silver.hair).box(0.25, 0.07, 0.06, 0, 0.09, 0.12, 0x9fe0ff, { glow: 1.8 }); p.torso.rbox(0.3, 0.32, 0.16, 0, 0.16, -0.2, C, { r: 0.04 }).cyl(0.008, 0.008, 0.4, 0.1, 0.45, -0.24, STEEL).sph(0.025, 0.1, 0.66, -0.24, 0xff5a5a, { glow: 3 }).box(0.16, 0.04, 0.02, 0, 0.22, -0.285, 0x9fe0ff, { glow: 1.8 }); } },
  vale: { s: 0.96, w: 0.9, dress(p, C) { p.head.sph(0.175, 0, 0.11, -0.03, CREW.vale.hair).sph(0.08, 0, 0.12, -0.2, CREW.vale.hair); p.hips.rbox(0.32, 0.3, 0.26, 0, -0.1, 0, WHITE, { r: 0.05 }); p.torso.box(0.06, 0.08, 0.02, 0.09, 0.2, 0.14, C, { glow: 1.4 }); }, coat: WHITE },
  guard: { s: 1, w: 1.08, foe: 1, dress(p) { helmet(p); p.torso.rbox(0.34, 0.22, 0.08, 0, 0.2, 0.13, PERP_D, { r: 0.03 }); } },
  warden: { s: 1.08, w: 1.2, foe: 1, shield: 1, dress(p) { helmet(p); p.armL.rbox(0.2, 0.16, 0.22, 0, -0.02, 0, PERP_D, { r: 0.05 }); p.armR.rbox(0.2, 0.16, 0.22, 0, -0.02, 0, PERP_D, { r: 0.05 }); } },
  longcoat: { s: 1.12, w: 0.86, foe: 1, dress(p) { p.head.cyl(0.13, 0.14, 0.16, 0, 0.27, 0, INK).cyl(0.26, 0.26, 0.025, 0, 0.19, 0, INK, { seg: 16 }).box(0.05, 0.05, 0.03, 0.05, 0.07, 0.15, 0xff3355, { glow: 3 }); p.hips.rbox(0.34, 0.4, 0.28, 0, -0.14, 0, INK, { r: 0.05 }); p.torso.box(0.03, 0.34, 0.02, 0, 0.16, 0.135, PERP); }, coat: INK },
  ox: { s: 1.3, w: 1.5, foe: 1, dress(p) { p.head.rbox(0.28, 0.26, 0.28, 0, 0.08, 0, PERP_D, { r: 0.07 }).box(0.2, 0.05, 0.03, 0, 0.09, 0.14, VISOR, { glow: 3 }); p.torso.rbox(0.5, 0.36, 0.4, 0, 0.2, 0, PERP, { r: 0.09 }).cyl(0.09, 0.09, 0.34, 0.12, 0.22, -0.24, STEEL).cyl(0.09, 0.09, 0.34, -0.12, 0.22, -0.24, STEEL); for (const a of ['armL', 'armR']) p[a].sph(0.17, 0, 0, 0, PERP_D); }, bare: 1 },
  registrar: { s: 1.3, w: 1.1, foe: 1, dress(p) { p.head.rbox(0.23, 0.3, 0.2, 0, 0.1, 0.02, 0xe9c15a, { r: 0.06 }).box(0.06, 0.03, 0.02, 0.055, 0.13, 0.13, 0xffffff, { glow: 3 }).box(0.06, 0.03, 0.02, -0.055, 0.13, 0.13, 0xffffff, { glow: 3 }).cyl(0.02, 0.17, 0.3, 0, 0.34, -0.02, INK, { seg: 6 }); p.torso.rbox(0.5, 0.1, 0.34, 0, 0.36, 0, 0xe9c15a, { r: 0.04 }).rbox(0.46, 0.7, 0.07, 0, -0.02, -0.2, PERP, { r: 0.03 }); p.hips.rbox(0.38, 0.42, 0.3, 0, -0.14, 0, INK, { r: 0.05 }); }, coat: INK, bare: 1 },
};
function helmet(p) { p.head.sph(0.185, 0, 0.08, 0, PERP, { sy: 1.02 }).box(0.27, 0.06, 0.12, 0, 0.07, 0.11, INK).box(0.22, 0.03, 0.02, 0, 0.07, 0.178, VISOR, { glow: 2.8 }).box(0.05, 0.05, 0.26, 0, 0.26, 0, PERP_L); }

let blobTex;
export class Figure {
  constructor(u) {
    this.kind = u.kind; this.id = u.id;
    this.u = { uFlash: { value: 0 }, uGhost: { value: 0 } };
    this.mat = fogged(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 }), { rim: 0.55, extra: this.u });
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.t = Math.random() * 9; this.walk = 0; this.walkT = 0; this.aim = 0; this.aimT = 0; this.recoil = 0; this.fall = 0; this.fallT = 0; this.crouch = 0; this.crouchT = 0; this.lunge = 0; this.yaw = this.yawT = yawOf(u.dir); this.flinch = 0; this.cast = 0; this.dance = 0;
    if (u.kind === 'hound') this.hound(); else if (u.kind === 'turret') this.turret(); else this.person(u);
    this.root.position.set(u.x, 0, u.y); this.body.rotation.y = this.yaw;
  }
  part(parent, k, x, y, z) { const g = k.group(this.mat, mats.glow); g.position.set(x, y, z); parent.add(g); return g; }
  person(u) {
    const S = SPEC[u.kind], C = CREW[u.kind], col = C?.colour ?? PERP, skin = C?.skin ?? 0xb98b6a, coat = S.coat ?? (S.foe ? PERP : INK), w = S.w;
    const k = { torso: new Kit(), head: new Kit(), hips: new Kit(), armL: new Kit(), armR: new Kit(), foreL: new Kit(), foreR: new Kit(), legL: new Kit(), legR: new Kit(), shinL: new Kit(), shinR: new Kit() };
    k.hips.rbox(0.27 * w, 0.16, 0.2, 0, 0, 0, S.foe ? INK : DARK, { r: 0.05 });
    if (!S.bare) k.torso.rbox(0.34 * w, 0.4, 0.23, 0, 0.18, 0, coat, { r: 0.08 });
    if (!S.foe && !S.coat) { // magpie plumage: black coat, white breast and shoulders
      k.torso.rbox(0.2 * w, 0.24, 0.06, 0, 0.17, 0.1, WHITE, { r: 0.03 });
      k.armL.sph(0.095, 0, 0, 0, WHITE); k.armR.sph(0.095, 0, 0, 0, WHITE);
      k.torso.box(0.03, 0.2, 0.02, 0, 0.17, 0.135, col, { glow: 1.1 });
    }
    k.head.sph(0.15, 0, 0.08, 0, skin, { sy: 1.1 });
    for (const [a, f] of [['armL', 'foreL'], ['armR', 'foreR']]) { k[a].rbox(0.115, 0.26, 0.125, 0, -0.11, 0, coat, { r: 0.045 }); k[f].rbox(0.1, 0.22, 0.11, 0, -0.1, 0, S.foe ? PERP_D : coat, { r: 0.04 }).sph(0.055, 0, -0.22, 0, S.foe ? INK : skin); }
    for (const [a, f] of [['legL', 'shinL'], ['legR', 'shinR']]) { k[a].rbox(0.135, 0.28, 0.15, 0, -0.12, 0, S.foe ? INK : DARK, { r: 0.045 }); k[f].rbox(0.12, 0.26, 0.135, 0, -0.12, 0, S.foe ? INK : DARK, { r: 0.04 }).rbox(0.135, 0.09, 0.22, 0, -0.24, 0.04, S.foe ? 0x111116 : col, { r: 0.035 }); }
    S.dress(k, col);
    this.sk = new THREE.Group(); this.sk.scale.setScalar(S.s); this.body.add(this.sk);
    const j = this.j = {};
    j.hips = this.part(this.sk, k.hips, 0, 0.56, 0);
    j.torso = this.part(j.hips, k.torso, 0, 0.06, 0);
    j.head = this.part(j.torso, k.head, 0, 0.42, 0);
    j.armL = this.part(j.torso, k.armL, 0.23 * w, 0.32, 0); j.armR = this.part(j.torso, k.armR, -0.23 * w, 0.32, 0);
    j.foreL = this.part(j.armL, k.foreL, 0, -0.23, 0); j.foreR = this.part(j.armR, k.foreR, 0, -0.23, 0);
    j.legL = this.part(j.hips, k.legL, 0.085 * w, -0.05, 0); j.legR = this.part(j.hips, k.legR, -0.085 * w, -0.05, 0);
    j.shinL = this.part(j.legL, k.shinL, 0, -0.25, 0); j.shinR = this.part(j.legR, k.shinR, 0, -0.25, 0);
    this.arm(u.w.id);
    if (S.shield) {
      const s = new Kit(); s.rbox(0.62, 0.86, 0.05, 0, 0, 0, 0x5a2630, { r: 0.03 }).box(0.5, 0.05, 0.02, 0, 0.18, 0.03, 0xff9a5a, { glow: 2 }).box(0.05, 0.6, 0.02, 0, -0.05, 0.03, PERP_L);
      this.shield = this.part(j.torso, s, 0.12, 0.05, 0.38);
    }
    this.h = 1.32 * S.s;
  }
  arm(id) {
    if (this.gun) this.gun.parent.remove(this.gun);
    if (!this.j || this.kind === 'hound') return;
    const k = new Kit(); this.muzzle = gun(k, id);
    this.gun = this.part(this.j.foreR, k, 0, -0.24, 0.02); this.gun.rotation.x = Math.PI / 2;
  }
  hound() {
    const b = new Kit(), h = new Kit(), leg = () => new Kit().rbox(0.07, 0.24, 0.09, 0, -0.1, 0, STEEL, { r: 0.03 }).rbox(0.06, 0.2, 0.06, 0, -0.28, -0.03, INK, { r: 0.02 });
    b.rbox(0.26, 0.2, 0.62, 0, 0, 0, PERP, { r: 0.08 }).rbox(0.3, 0.16, 0.24, 0, 0.03, 0.18, PERP_D, { r: 0.06 }).box(0.04, 0.03, 0.44, 0, 0.11, -0.04, 0xff6a3a, { glow: 2 }).cyl(0.012, 0.02, 0.3, 0, 0.12, -0.4, STEEL, { rx: -0.9 });
    h.rbox(0.18, 0.16, 0.3, 0, 0, 0.1, INK, { r: 0.05 }).box(0.13, 0.03, 0.02, 0, 0.04, 0.25, VISOR, { glow: 3.2 }).box(0.15, 0.03, 0.14, 0, -0.09, 0.2, STEEL).box(0.03, 0.12, 0.04, 0.07, 0.12, 0, PERP_D).box(0.03, 0.12, 0.04, -0.07, 0.12, 0, PERP_D);
    this.sk = new THREE.Group(); this.body.add(this.sk);
    this.q = { body: this.part(this.sk, b, 0, 0.42, 0) };
    this.q.head = this.part(this.q.body, h, 0, 0.08, 0.32);
    this.q.legs = [[0.13, 0.22], [-0.13, 0.22], [0.13, -0.22], [-0.13, -0.22]].map(([x, z]) => this.part(this.q.body, leg(), x, -0.02, z));
    this.h = 0.75; this.muzzle = 0.3;
  }
  turret() {
    const b = new Kit(), h = new Kit();
    for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283 + 0.5; b.rbox(0.09, 0.07, 0.42, Math.sin(a) * 0.2, 0.06, Math.cos(a) * 0.2, STEEL, { r: 0.02, ry: a }); }
    b.cyl(0.08, 0.13, 0.42, 0, 0.26, 0, DARK);
    h.rbox(0.34, 0.24, 0.36, 0, 0, -0.02, PERP, { r: 0.07 }).cyl(0.03, 0.03, 0.42, 0.08, 0, 0.34, STEEL, { rx: Math.PI / 2 }).cyl(0.03, 0.03, 0.42, -0.08, 0, 0.34, STEEL, { rx: Math.PI / 2 }).sph(0.05, 0, 0.06, 0.17, VISOR, { glow: 3.2 }).box(0.36, 0.03, 0.1, 0, 0.1, -0.1, PERP_L);
    this.sk = new THREE.Group(); this.body.add(this.sk); this.part(this.root, b, 0, 0, 0);
    this.tq = this.part(this.sk, h, 0, 0.6, 0); this.h = 0.95; this.muzzle = 0.55;
  }
  face(dir) { this.yawT = yawOf(dir); }
  facePoint(x, z) { this.yawT = Math.atan2(x - this.root.position.x, z - this.root.position.z); }
  muzzlePos() {
    const p = this.root.position, a = this.body.rotation.y, r = this.tq ? 0.6 : 0.62;
    return new THREE.Vector3(p.x + Math.sin(a) * r, this.tq ? 0.6 : this.q ? 0.5 : 0.78 * (this.sk.scale.x || 1) - this.crouch * 0.2, p.z + Math.cos(a) * r);
  }
  tick(dt, t) {
    this.t += dt;
    let d = this.yawT - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * (1 - Math.exp(-14 * dt)); this.body.rotation.y = this.yaw;
    const S = (k, r) => { this[k] = damp(this[k], this[`${k}T`], r, dt); };
    S('walk', 12); S('aim', 11); S('crouch', 9); S('fall', 7);
    this.recoil = Math.max(0, this.recoil - dt * 6); this.flinch = Math.max(0, this.flinch - dt * 4); this.lunge = Math.max(0, this.lunge - dt * 3.2); this.cast = Math.max(0, this.cast - dt * 2.4);
    this.u.uFlash.value = Math.max(0, this.u.uFlash.value - dt * 5);
    this.u.uGhost.value = damp(this.u.uGhost.value, this.cloak ? 1 : 0, 6, dt);
    const ph = this.t * 11, w = this.walk, a = this.aim, L = Math.sin(Math.min(1, this.lunge) * Math.PI);
    if (this.tq) { this.tq.position.z = -this.recoil * 0.08; this.tq.rotation.x = this.fall * 0.7; this.tq.position.y = 0.6 - this.fall * 0.15; if (!this.dead && !a) this.tq.rotation.y = Math.sin(this.t * 0.8) * 0.25; else this.tq.rotation.y = damp(this.tq.rotation.y, 0, 8, dt); return; }
    if (this.q) {
      this.q.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph * 1.3 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.8 * w; });
      this.q.body.position.y = 0.42 + Math.abs(Math.sin(ph * 1.3)) * 0.06 * w - this.fall * 0.26; this.q.head.rotation.x = -L * 0.5 + Math.sin(this.t * 2) * 0.05; this.sk.position.z = L * 0.5; this.sk.rotation.z = this.fall * 1.35;
      return;
    }
    const j = this.j, s = Math.sin(ph), c = this.crouch * (1 - w * 0.5), br = Math.sin(this.t * 2.1) * 0.02;
    j.hips.position.y = 0.56 + Math.abs(Math.cos(ph)) * 0.035 * w - c * 0.17;
    j.legL.rotation.x = s * 0.75 * w - c * 0.95; j.legR.rotation.x = -s * 0.75 * w - c * 0.6;
    j.shinL.rotation.x = Math.max(0, -Math.cos(ph)) * 0.9 * w + c * 1.35; j.shinR.rotation.x = Math.max(0, Math.cos(ph)) * 0.9 * w + c * 1.35;
    j.torso.rotation.x = 0.06 + w * 0.16 + c * 0.22 + L * 0.5 - this.recoil * 0.16 - this.flinch * 0.35; j.torso.rotation.y = s * 0.12 * w + a * -0.25; j.torso.scale.y = 1 + br;
    j.head.rotation.x = -c * 0.15 - w * 0.08 + this.flinch * 0.3; j.head.rotation.y = a * 0.25 + (1 - a) * (1 - w) * Math.sin(this.t * 0.6) * 0.25;
    // Arms: relaxed carry, blended towards a two-handed aim.
    const mix = (r, m) => r + (m - r) * a;
    const T = Math.sin(Math.min(1, this.cast) * Math.PI);
    j.armR.rotation.x = mix(-0.35 - s * 0.35 * w, -1.05 + this.recoil * 0.12) - L * 1.1; j.armR.rotation.z = mix(-0.08, 0.12);
    j.foreR.rotation.x = mix(-0.95, -0.52 - this.recoil * 0.3);
    j.armL.rotation.x = mix(-0.45 + s * 0.35 * w, -1.25) - T * 2; j.armL.rotation.z = mix(-0.25, -0.5); j.foreL.rotation.x = mix(-1.05, -0.35) + T * 0.8;
    this.sk.position.z = L * 0.35 - this.recoil * 0.05;
    this.sk.rotation.x = -this.fall * 1.45 * (this.fallDir || 1); this.sk.position.y = this.fall * 0.13;
  }
}
export const yawOf = (d) => { const a = (d * Math.PI) / 4; return Math.atan2(Math.cos(a), Math.sin(a)); };
export { gun };
