// Turns a tile map into a place: floors, walls, props, weather and scenery.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { mats, fogged, fogU } from './stage.js';

export const THEMES = {
  snow: { bg: 0x0b1428, fog: [0x101c38, 26, 74], sun: [0xc4d4ff, 2.3, [-0.45, 0.8, 0.35]], hemi: [0x8298c4, 0x2c3850, 1.15], wall: 0x3d4a63, trim: 0xe8792b, cap: 0xdfe9f7, base: 'snow', fogTint: 0x0e1a38,
    look: { lift: 0x0a1630, gain: 0xf6faff, bloom: 0.6, exposure: 1.2 }, lights: [[7, 2.6, 5, 0xffa14a, 16, 9], [12.5, 2.6, 7, 0xffb35c, 22, 11], [7, 2.4, 9.6, 0xff7a3a, 14, 8], [22.5, 2.6, 2.4, 0x63f0c8, 14, 9]] },
  orchard: { bg: 0x0c0a1c, fog: [0x150f2e, 28, 80], sun: [0xc8b6ff, 1.7, [0.35, 0.85, 0.35]], hemi: [0x9a8cd0, 0x3a5a48, 1.6], wall: 0xc9d2dc, trim: 0x4fd18b, cap: 0xf4f7fa, base: 'grass', fogTint: 0x140e30,
    look: { lift: 0x120a28, gain: 0xfffaff, bloom: 0.62, exposure: 1.18 }, lights: [[5, 3, 8, 0xff5fc4, 22, 12], [15.5, 3, 15, 0x7fe3ff, 20, 11], [15.5, 2.6, 3, 0xbfe8ff, 16, 10], [25, 3, 10, 0xff5fc4, 20, 12], [27.3, 2.6, 21, 0x63f0c8, 14, 9]] },
  train: { bg: 0x2a1226, fog: [0x5a2438, 30, 95], sun: [0xffb27a, 3.1, [-0.7, 0.55, 0.42]], hemi: [0xb56a8a, 0x3a2030, 1.05], wall: 0x35475a, trim: 0xd9a441, cap: 0x4d6379, base: 'deck', fogTint: 0x2a1028,
    look: { lift: 0x1c0a1c, gain: 0xfff6ec, bloom: 0.5, exposure: 1.1 }, lights: [[14.5, 2.4, 5, 0xffd08a, 14, 9], [26.5, 2.4, 5, 0xffb060, 18, 10], [38, 2.4, 5, 0xff6a5a, 16, 9], [41, 2.4, 1, 0x63f0c8, 12, 8]] },
  storm: { bg: 0x07141a, fog: [0x0b2028, 24, 70], sun: [0x8fc4d8, 1.6, [0.5, 0.8, -0.3]], hemi: [0x86b4c0, 0x34484a, 1.75], wall: 0x8a8f8c, trim: 0xf0c14a, cap: 0xb8bdb6, base: 'rock', fogTint: 0x081c26,
    look: { lift: 0x06181e, gain: 0xf4fffc, bloom: 0.65, exposure: 1.2 }, lights: [[13, 3, 11.5, 0xffc26a, 24, 11], [13, 3, 16.5, 0xffc26a, 22, 11], [22.2, 2.4, 6, 0xffe08a, 12, 7], [5.6, 2.4, 22.5, 0xffb060, 10, 6]] },
};

// --- floor textures, painted once each -----------------------------------------------
const texes = {};
function floorTex(kind) {
  if (texes[kind]) return texes[kind];
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); let sd = 7; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const fill = (x) => { g.fillStyle = x; g.fillRect(0, 0, S, S); };
  const speck = (n, cols, a, b) => { for (let i = 0; i < n; i++) { g.globalAlpha = 0.05 + R() * 0.16; g.fillStyle = cols[(R() * cols.length) | 0]; const r = a + R() * (b - a), x = R() * S, y = R() * S; for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * (0.5 + R() * 0.1), 0.6, 0, 7); g.fill(); } } g.globalAlpha = 1; };
  const T = S / 4;
  const grid = (col, w, step = T) => { g.strokeStyle = col; g.lineWidth = w; for (let i = 0; i <= S; i += step) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); } };
  switch (kind) {
    case 'snow': fill('#c3d2ea'); speck(160, ['#ffffff', '#a9bddd', '#dfe9fa'], 8, 60); speck(300, ['#fff'], 1, 3); break;
    case 'plate': fill('#59657a'); speck(80, ['#6b7890', '#444e60', '#7f6a55'], 6, 40); grid('#333c4c', 5); g.fillStyle = '#8592a8'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (const [a, b] of [[12, 12], [T - 12, 12], [12, T - 12], [T - 12, T - 12]]) { g.beginPath(); g.arc(i * T + a, j * T + b, 3.4, 0, 7); g.fill(); } break;
    case 'tile': fill('#b9c4cf'); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#aab7c4' : '#c5cfd9'; g.fillRect(i * 64, j * 64, 64, 64); } grid('#8c9aa8', 2, 64); break;
    case 'grass': fill('#4d8a5c'); speck(260, ['#62a86c', '#3a6b50', '#80c07a', '#457a70'], 6, 40); for (let i = 0; i < 900; i++) { g.globalAlpha = 0.35; g.strokeStyle = R() > 0.5 ? '#7cc07a' : '#28493a'; g.lineWidth = 1.5; const x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R() * 6 - 3, y - 7); g.stroke(); } g.globalAlpha = 1; break;
    case 'moss': fill('#2f5a58'); speck(200, ['#49908a', '#24413f', '#5fb59a'], 8, 46); grid('#24413f', 4); break;
    case 'carpet': fill('#7a2338'); speck(60, ['#8d2d44', '#661a2c'], 20, 60); g.strokeStyle = '#d9a441'; g.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.save(); g.translate(i * T + T / 2, j * T + T / 2); g.rotate(Math.PI / 4); g.strokeRect(-22, -22, 44, 44); g.fillStyle = '#d9a441'; g.fillRect(-5, -5, 10, 10); g.restore(); } break;
    case 'deck': fill('#4a4f5c'); for (let j = 0; j < 16; j++) { g.fillStyle = j % 2 ? '#434854' : '#525866'; g.fillRect(0, j * 32, S, 32); g.fillStyle = '#2f333d'; g.fillRect(0, j * 32, S, 3); } speck(60, ['#7a5a42', '#5d6473'], 5, 26); break;
    case 'boards': fill('#7d5c3e'); for (let j = 0; j < 12; j++) { g.fillStyle = ['#86643f', '#75553a', '#8f6c49', '#6d4f36'][(R() * 4) | 0]; const y = (j * S) / 12; g.fillRect(0, y, S, S / 12); g.fillStyle = '#3d2b1d'; g.fillRect(0, y, S, 3); g.fillRect(R() * S, y, 3, S / 12); } speck(60, ['#5a4029', '#a07f58'], 3, 24); break;
    case 'rock': fill('#566a68'); speck(260, ['#6d827e', '#40524f', '#7f938a', '#4a6458'], 8, 52); g.strokeStyle = '#334442'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { g.globalAlpha = 0.5; let x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo((x += R() * 60 - 30), (y += R() * 60 - 30)); g.stroke(); } g.globalAlpha = 1; break;
    case 'exit': fill('#2b5f58'); g.fillStyle = '#63f0c8'; for (let k = -8; k < 16; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64 + 26, 0); g.lineTo(k * 64 + 26 + S, S); g.lineTo(k * 64 + S, S); g.globalAlpha = 0.5; g.fill(); } g.globalAlpha = 1; break;
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (texes[kind] = t);
}
const floorMats = {};
const floorMat = (k) => (floorMats[k] ||= fogged(new THREE.MeshStandardMaterial({ map: floorTex(k), roughness: k === 'tile' ? 0.35 : 0.9, metalness: k === 'plate' || k === 'deck' ? 0.25 : 0 })));

// --- prop models --------------------------------------------------------------------------
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s); };
const PROPS = {
  crate(k, r, th) { const c = th === 'snow' ? 0x9a6a3c : 0x8a6a4a; k.rbox(0.84, 0.58, 0.84, 0, 0.29, 0, c, { r: 0.04 }).box(0.88, 0.07, 0.88, 0, 0.12, 0, 0x5e4026).box(0.88, 0.07, 0.88, 0, 0.47, 0, 0x5e4026).box(0.3, 0.02, 0.2, 0, 0.59, 0, 0xe8d9b0); if (th === 'snow') k.rbox(0.78, 0.09, 0.78, 0, 0.61, 0, 0xeaf2ff, { r: 0.04 }); },
  container(k, r, th) { const c = [0x3f6f8f, 0x9a4a3a, 0x5d7a4a][(r * 3) | 0]; k.rbox(0.96, 1.15, 0.96, 0, 0.58, 0, c, { r: 0.04 }); for (let i = -3; i <= 3; i++) k.box(0.05, 1.0, 0.99, i * 0.13, 0.58, 0, c).box(0.99, 1.0, 0.05, 0, 0.58, i * 0.13, c); if (th === 'snow') k.rbox(0.94, 0.1, 0.94, 0, 1.18, 0, 0xeaf2ff, { r: 0.04 }); },
  desk(k) { k.rbox(0.96, 0.07, 0.8, 0, 0.56, 0, 0x8f9aab, { r: 0.02 }).box(0.86, 0.5, 0.08, 0, 0.28, 0.28, 0x5b6675).box(0.08, 0.5, 0.7, -0.4, 0.28, 0, 0x5b6675).box(0.08, 0.5, 0.7, 0.4, 0.28, 0, 0x5b6675).box(0.4, 0.28, 0.04, 0.08, 0.76, -0.1, 0x1c222c).box(0.35, 0.22, 0.02, 0.08, 0.76, -0.075, 0x6fd8ff, { glow: 1.5 }).box(0.3, 0.02, 0.14, 0.08, 0.6, 0.14, 0x2a313d); },
  table(k) { k.cyl(0.42, 0.42, 0.05, 0, 0.55, 0, 0xf2e6d2, { seg: 18 }).cyl(0.44, 0.36, 0.2, 0, 0.44, 0, 0xe3d3ba, { seg: 18 }).cyl(0.05, 0.16, 0.4, 0, 0.2, 0, 0x3a2418).cyl(0.03, 0.05, 0.12, 0, 0.64, 0, 0xffd08a, { glow: 2.2 }).cyl(0.11, 0.11, 0.015, 0.22, 0.585, 0.1, 0xffffff).cyl(0.11, 0.11, 0.015, -0.2, 0.585, -0.14, 0xffffff); },
  planter(k, r) { k.rbox(0.96, 0.32, 0.96, 0, 0.16, 0, 0xd8dee4, { r: 0.05 }).box(0.84, 0.03, 0.84, 0, 0.32, 0, 0x3a2a20); const f = [0xff6fb5, 0xffc04a, 0x8fe06a, 0xb98aff][(r * 4) | 0]; for (let i = 0; i < 9; i++) { const x = (i % 3) * 0.27 - 0.27, z = ((i / 3) | 0) * 0.27 - 0.27, h = 0.42 + h2(i, r * 9) * 0.2; k.ico(0.13, x, h, z, 0x6fd07a, { sy: 1.2, ry: i }); if (i % 2 === 0) k.sph(0.05, x + 0.03, h + 0.13, z, f, { glow: 1.7, seg: 6 }); } },
  tree(k, r) { k.rbox(0.9, 0.24, 0.9, 0, 0.12, 0, 0xd8dee4, { r: 0.05 }).cyl(0.06, 0.1, 0.8, 0, 0.55, 0, 0x6b4a34); const g = r > 0.5 ? 0x58c078 : 0x7ad07a; k.ico(0.46, 0, 1.15, 0, g, { ry: r * 6 }).ico(0.32, 0.26, 1.0, 0.16, 0x68cc80, { ry: r * 3 }).ico(0.32, -0.24, 1.04, -0.2, 0x4caa68, { ry: r * 9 }); for (let i = 0; i < 5; i++) { const a = i * 1.26 + r * 6; k.sph(0.065, Math.cos(a) * 0.42, 1.0 + h2(i, r) * 0.35, Math.sin(a) * 0.42, 0xffd23a, { glow: 1.5, sy: 1.3, seg: 6 }); } },
  pine(k, r) { const s = 0.85 + r * 0.45; k.cyl(0.07, 0.1, 0.4, 0, 0.2, 0, 0x4a3526); for (let i = 0; i < 3; i++) { const y = (0.55 + i * 0.42) * s, w = (0.62 - i * 0.16) * s; k.cyl(0.02, w, 0.62 * s, 0, y, 0, i % 2 ? 0x24483f : 0x1d3d3a, { seg: 7, ry: r * 6 + i }); k.cyl(0.02, w * 0.74, 0.34 * s, 0, y + 0.16 * s, 0, 0xe6f0ff, { seg: 7, ry: r * 6 + i }); } },
  rock(k, r) { k.ico(0.5, 0, 0.26, 0, 0x6f807c, { sy: 0.8, ry: r * 6 }).ico(0.32, 0.22, 0.2, 0.2, 0x5c6c69, { ry: r * 9 }).ico(0.24, -0.26, 0.16, 0.18, 0x81938d, { ry: r * 4 }); },
  barrel(k) { k.cyl(0.33, 0.33, 0.72, 0, 0.36, 0, 0xc8382c, { seg: 16 }).cyl(0.35, 0.35, 0.05, 0, 0.2, 0, 0x7a1f1a, { seg: 16 }).cyl(0.35, 0.35, 0.05, 0, 0.54, 0, 0x7a1f1a, { seg: 16 }).cyl(0.29, 0.29, 0.02, 0, 0.73, 0, 0x99241c, { seg: 16 }).cyl(0.13, 0.13, 0.03, 0, 0.74, 0, 0xffb02a, { glow: 2, seg: 3 }); },
};
const FIX = {
  terminal(k) { k.rbox(0.7, 0.8, 0.5, 0, 0.4, 0, 0x3a4454, { r: 0.05 }).box(0.62, 0.05, 0.42, 0, 0.84, 0.02, 0x5b6880, { rx: 0.35 }).rbox(0.6, 0.42, 0.06, 0, 1.08, -0.14, 0x1c222c, { r: 0.02, rx: -0.3 }).box(0.52, 0.34, 0.02, 0, 1.09, -0.1, 0x63f0c8, { glow: 1.9, rx: -0.3 }).box(0.5, 0.02, 0.2, 0, 0.875, 0.05, 0xffc04a, { glow: 1.2, rx: 0.35 }); },
  mast(k) { k.rbox(0.6, 0.3, 0.6, 0, 0.15, 0, 0x4a5464, { r: 0.04 }); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.box(0.04, 2.6, 0.04, x * 0.13, 1.5, z * 0.13, 0xc9d2de); for (let i = 0; i < 6; i++) k.box(0.3, 0.03, 0.3, 0, 0.5 + i * 0.42, 0, i % 2 ? 0xd8432f : 0xeef1f5); k.sph(0.09, 0, 2.86, 0, 0xff3a2a, { glow: 4 }).cyl(0.36, 0.12, 0.12, 0.2, 2.1, 0.1, 0xdfe6ee, { rx: 1.2 }); },
  cell(k) { for (let i = 0; i < 5; i++) for (const s of [-0.42, 0.42]) k.cyl(0.02, 0.02, 1.2, -0.42 + i * 0.21, 0.6, s, 0xd6dde6).cyl(0.02, 0.02, 1.2, s, 0.6, -0.42 + i * 0.21, 0xd6dde6); k.box(0.94, 0.05, 0.94, 0, 1.2, 0, 0x7f8b9a).box(0.94, 0.05, 0.94, 0, 0.03, 0, 0x7f8b9a).sph(0.13, 0, 0.72, 0, 0xc99872).rbox(0.26, 0.42, 0.2, 0, 0.36, 0, 0xffffff, { r: 0.06 }).box(0.1, 0.1, 0.04, 0.3, 0.7, 0.45, 0xff5a4a, { glow: 2.4 }); },
  lever(k) { k.rbox(0.5, 0.5, 0.4, 0, 0.25, 0, 0xd9a441, { r: 0.04 }).box(0.06, 0.7, 0.06, 0.05, 0.75, 0, 0x2a2f38, { rz: 0.4 }).sph(0.1, -0.09, 1.08, 0, 0xff4a3a, { glow: 1.6 }).box(0.51, 0.08, 0.41, 0, 0.3, 0, 0x1c1f26); },
  uplink(k) { k.rbox(0.9, 0.5, 0.9, 0, 0.25, 0, 0x4a5058, { r: 0.05 }).cyl(0.3, 0.38, 0.5, 0, 0.7, 0, 0x8d99a6, { seg: 14 }).tor(0.36, 0.035, 0, 0.72, 0, 0xffd45a, { glow: 2.4, rx: Math.PI / 2 }).tor(0.32, 0.03, 0, 0.88, 0, 0xffd45a, { glow: 2.4, rx: Math.PI / 2 }).cyl(0.05, 0.05, 0.7, 0, 1.25, 0, 0xdfe6ee).sph(0.12, 0, 1.66, 0, 0xfff0b0, { glow: 3.4 }); },
  generator(k) { k.rbox(0.94, 0.62, 0.8, 0, 0.31, 0, 0xc98f2a, { r: 0.06 }).box(0.5, 0.3, 0.02, 0, 0.34, 0.41, 0x23262f); for (let i = 0; i < 4; i++) k.box(0.5, 0.03, 0.03, 0, 0.24 + i * 0.07, 0.42, 0x4a505c); k.cyl(0.07, 0.07, 0.5, 0.3, 0.8, -0.2, 0x4a505c).sph(0.06, -0.3, 0.66, 0.2, 0xff4a3a, { glow: 2.6 }); },
};
const ITEMS = {
  case(k) { k.rbox(0.5, 0.3, 0.16, 0, 0.2, 0, 0xb87a3a, { r: 0.04 }).box(0.08, 0.31, 0.17, 0.14, 0.2, 0, 0x5a3418).box(0.08, 0.31, 0.17, -0.14, 0.2, 0, 0x5a3418).tor(0.08, 0.018, 0, 0.37, 0, 0x5a3418).box(0.06, 0.05, 0.02, 0, 0.26, 0.09, 0xffd45a, { glow: 2 }); },
  seeds(k) { k.cyl(0.2, 0.2, 0.36, 0, 0.22, 0, 0xdfe6ee, { seg: 6 }); for (let i = 0; i < 3; i++) k.cyl(0.05, 0.05, 0.3, Math.cos(i * 2.1) * 0.1, 0.34, Math.sin(i * 2.1) * 0.1, 0x8fff7a, { glow: 2.4, seg: 8 }); },
  choir(k) { k.rbox(0.56, 0.36, 0.4, 0, 0.22, 0, 0x23262f, { r: 0.05 }); for (let i = 0; i < 7; i++) k.cyl(0.028, 0.028, 0.18 + Math.sin(i * 0.5) * 0.18, -0.21 + i * 0.07, 0.46, 0, 0xffd45a, { glow: 2.2, seg: 8 }); },
  shiny(k) { k.ico(0.15, 0, 0.3, 0, 0xfff2b0, { glow: 2.6 }).tor(0.24, 0.012, 0, 0.3, 0, 0xffe27a, { glow: 2.2, rx: Math.PI / 2 }); },
};
const VEHICLES = {
  snow(k) { k.at(22, 0, 2.1); k.rbox(1.9, 0.12, 2.6, 0, 0.02, 0, 0x222831, { r: 0.05 }); }, // see crawler below
};

export class World {
  constructor(stage, G, M) {
    this.stage = stage; this.G = G; this.M = M; this.th = THEMES[M.theme]; this.theme = M.theme;
    this.root = new THREE.Group(); stage.scene.add(this.root);
    this.tiles = G.tiles.map((t) => ({ ...t })); // the view's own copy, updated by events
    this.w = G.w; this.h = G.h; this.fixes = {}; this.items = {}; this.doors = {}; this.anim = []; this.dirty = false;
    const T = this.th, s = stage;
    s.scene.background = new THREE.Color(T.bg); s.scene.fog = new THREE.Fog(T.fog[0], T.fog[1], T.fog[2]);
    s.sun.color.set(T.sun[0]); s.sun.intensity = T.sun[1]; s.hemi.color.set(T.hemi[0]); s.hemi.groundColor.set(T.hemi[1]); s.hemi.intensity = T.hemi[2];
    fogU.uFogTint.value.set(T.fogTint); s.setLook(T.look);
    s.frameSun(G.w / 2, G.h / 2, Math.max(G.w, G.h) * 0.62 + 2, T.sun[2]);
    this.lights = T.lights.map(([x, y, z, c, i, r]) => { const l = new THREE.PointLight(c, i, r, 1.7); l.position.set(x, y, z); l.userData.i = i; this.root.add(l); return l; });
    this.static = new THREE.Group(); this.root.add(this.static);
    this.build(); this.fixtures(); this.scenery();
    this.tick = this.tick.bind(this); s.ticks.add(this.tick);
  }
  t(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.tiles[y * this.w + x]; }
  dispose() { this.stage.ticks.delete(this.tick); this.stage.scene.remove(this.root); this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  /** Rebuild every static mesh. Cheap: the whole map merges into a few buffers. */
  build(target = this.static, keep = () => true) {
    for (const c of [...target.children]) { c.geometry?.dispose(); target.remove(c); }
    const k = new Kit(), gl = new Kit(), fl = {}, T = this.th;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const t = this.t(x, y);
      if (!keep(x, y)) continue;
      if (t.f !== 'none' && t.k !== 'void' && t.k !== 'water') {
        const f = t.f || T.base, b = (fl[f] ||= { p: [], n: [], u: [] });
        for (const [a, c] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { b.p.push(x - 0.5 + a, 0, y - 0.5 + c); b.n.push(0, 1, 0); b.u.push((x + a) / 4, (y + c) / 4); }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = this.t(x + dx, y + dy); if (!n || n.k === 'void' || n.k === 'water') k.at(x, 0, y).box(dx ? 0.06 : 1, 0.7, dy ? 0.06 : 1, dx * 0.48, -0.36, dy * 0.48, this.theme === 'train' ? 0x20242d : this.theme === 'storm' ? 0x3a4a48 : 0x8fa3c4); }
      }
      k.at(x, 0, y); gl.at(x, 0, y);
      if (t.rubble === 2) for (let i = 0; i < 6; i++) k.ico(0.07 + h2(x + i, y) * 0.1, h2(x, y + i) * 0.8 - 0.4, 0.04, h2(y, x + i) * 0.8 - 0.4, i % 2 ? T.wall : 0x3a3f4a, { ry: i });
      if (t.k === 'wall') this.wall(k, x, y, t);
      else if (t.k === 'glass') this.pane(k, gl, x, y);
      else if (t.k === 'low' || t.k === 'tall' || t.k === 'barrel') { const p = t.k === 'barrel' ? 'barrel' : t.p; if (PROPS[p]) { const r = h2(x, y); k.at(x, 0, y, p === 'desk' ? Math.PI : p === 'crate' || p === 'container' ? (r - 0.5) * 0.12 : p === 'planter' || p === 'table' ? 0 : p === 'tree' ? ((r * 4) | 0) * Math.PI / 2 : r * 6, p === 'pine' ? (y > this.h - 3 ? 0.5 : x === 0 || y === 0 || x === this.w - 1 ? 0.8 : 0.9) : 1); PROPS[p](k, r, this.theme); } } else if (t.k === 'door') this.frame(k, x, y);
    }
    for (const f in fl) {
      const g = new THREE.BufferGeometry(), b = fl[f];
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      const m = new THREE.Mesh(g, floorMat(f)); m.receiveShadow = true; target.add(m);
    }
    for (const c of [...k.group(mats.solid, mats.glow).children]) target.add(c);
    if (gl.solid.p.length) { const m = new THREE.Mesh(Kit.geometry(gl.solid), mats.glass); m.renderOrder = 3; target.add(m); }
  }
  solidish(x, y) { const t = this.t(x, y); return t && (t.k === 'wall' || t.k === 'glass' || t.k === 'door'); }
  along(x, y) { return this.solidish(x - 1, y) || this.solidish(x + 1, y) ? (this.solidish(x, y - 1) && this.solidish(x, y + 1) && !(this.solidish(x - 1, y) && this.solidish(x + 1, y)) ? 1 : 0) : 1; }
  wall(k, x, y, t) {
    const T = this.th, H = 1.22, dome = t.p === 'dome', c = dome ? 0x54707a : T.wall;
    const v = h2(x, y) * 0.06 - 0.03, col = new THREE.Color(c).offsetHSL(0, 0, v).getHex();
    k.box(1, H, 1, 0, H / 2, 0, col);
    k.box(1.03, 0.1, 1.03, 0, 0.05, 0, 0x1f242e);
    if (this.theme === 'snow') { k.box(1.02, 0.09, 1.02, 0, 0.84, 0, T.trim); k.rbox(1.02, 0.14, 1.02, 0, H + 0.04, 0, T.cap, { r: 0.06 }); } else if (dome) { k.box(1.02, 0.08, 1.02, 0, H, 0, 0xdfe8ee).box(0.1, 0.1, 0.1, 0, H + 0.08, 0, 0x7fffd0, { glow: 1.6 }); } else if (this.theme === 'orchard') { k.box(1.02, 0.07, 1.02, 0, H, 0, T.cap).box(1.03, 0.05, 1.03, 0, 0.3, 0, T.trim, { glow: 0.8 }); } else if (this.theme === 'train') { k.box(1.02, 0.08, 1.02, 0, H, 0, T.cap).box(1.03, 0.05, 1.03, 0, 0.98, 0, T.trim).box(0.5, 0.05, 0.5, 0, H + 0.05, 0, 0x2a3644); for (const s of [-0.3, 0.3]) k.box(0.05, H * 0.75, 1.02, s, 0.5, 0, 0x2c3c4d); } else { k.box(1.02, 0.12, 1.02, 0, H, 0, T.cap); for (let i = 0; i < 3; i++) k.box(0.42, 0.2, 1.03, ((i % 2) - 0.5) * 0.5, 0.25 + i * 0.32, 0, 0x7b817e).box(1.03, 0.2, 0.42, 0, 0.25 + i * 0.32, (((i + 1) % 2) - 0.5) * 0.5, 0x999e99); }
  }
  pane(k, gl, x, y) {
    const v = this.along(x, y), a = v ? Math.PI / 2 : 0, c = 0xdfe8ee;
    k.at(x, 0, y, a); gl.at(x, 0, y, a);
    k.box(1, 0.09, 0.14, 0, 0.045, 0, c).box(1, 0.06, 0.12, 0, 1.2, 0, c).box(0.05, 1.2, 0.1, 0.49, 0.6, 0, c).box(1, 0.02, 0.05, 0, 1.24, 0, 0x9feaff, { glow: 1.1 });
    gl.box(0.98, 1.1, 0.04, 0, 0.62, 0, 0xffffff);
  }
  frame(k, x, y) {
    const v = this.along(x, y); k.at(x, 0, y, v ? Math.PI / 2 : 0);
    const c = 0x2a303c; k.box(0.1, 1.25, 0.34, 0.47, 0.62, 0, c).box(0.1, 1.25, 0.34, -0.47, 0.62, 0, c).box(1, 0.04, 0.34, 0, 0.015, 0, 0x4a5262);
  }
  fixtures() {
    const G = this.G;
    this.tiles.forEach((t, i) => { if (t.k === 'door') this.addDoor(i % this.w, (i / this.w) | 0, t); });
    for (const p of G.props) this.addFix(p);
    for (const it of G.items) this.addItem(it);
  }
  addDoor(x, y, t) {
    const g = new THREE.Group(); g.position.set(x, 0, y); if (this.along(x, y)) g.rotation.y = Math.PI / 2;
    const leaf = (s) => { const k = new Kit(); k.rbox(0.44, 1.12, 0.12, 0, 0.57, 0, this.theme === 'storm' ? 0x6a4a30 : 0x66738a, { r: 0.03 }).box(0.3, 0.1, 0.13, 0, 0.8, 0, this.th.trim); const m = k.group(mats.solid, mats.glow); m.position.x = s * 0.22; g.add(m); return m; };
    const d = { g, a: leaf(-1), b: leaf(1), open: 0, want: t.open ? 1 : 0 };
    const mk = (c) => { const k = new Kit(); k.box(0.7, 0.05, 0.2, 0, 1.27, 0, c, { glow: 2.4 }); const m = k.group(mats.solid, mats.glow); g.add(m); return m; };
    d.green = mk(0x4affb0); d.red = mk(0xff4030); d.red.visible = !!t.locked; d.green.visible = !t.locked;
    this.root.add(g); this.doors[`${x},${y}`] = d;
  }
  door(x, y, open) { const d = this.doors[`${x},${y}`]; if (d) { d.want = open ? 1 : 0; d.red.visible = false; d.green.visible = true; } }
  addFix(p) {
    const k = new Kit(); FIX[p.kind]?.(k); const g = k.group(mats.solid, mats.glow); g.position.set(p.x, 0, p.y); this.root.add(g); this.fixes[p.id] = g;
  }
  addItem(it) {
    const k = new Kit(); (ITEMS[it.kind] || ITEMS.case)(k); const g = k.group(mats.solid, mats.glow); g.position.set(it.x, 0, it.y); g.userData = { spin: 1, y: 0, ph: it.x }; this.root.add(g); this.items[it.id] = g;
  }
  setTile(x, y, k, how) {
    const t = this.t(x, y), was = t.k; t.k = k;
    if (k === 'floor') { t.rubble = was === 'wall' || was === 'tall' ? 2 : 1; const d = this.doors[`${x},${y}`]; if (d) { this.root.remove(d.g); delete this.doors[`${x},${y}`]; } }
    this.dirty = true;
  }
  /** Uncouple everything left of x and let it fall behind. */
  cut(x) {
    const g = new THREE.Group(); this.root.add(g); this.build(g, (i) => i < x);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < x; i++) { const t = this.t(i, j); t.k = 'void'; t.f = 'none'; const d = this.doors[`${i},${j}`]; if (d) { g.add(d.g); delete this.doors[`${i},${j}`]; } }
    for (const id in this.items) if (this.items[id].position.x < x) g.add(this.items[id]);
    this.build(); let v = 0; this.anim.push((dt) => { v += dt * 7; g.position.x -= v * dt; if (g.position.x < -80) { this.root.remove(g); return true; } });
    return g;
  }

  // --- scenery and weather --------------------------------------------------------------
  scenery() {
    const W = this.w, H = this.h, far = (mat, y = -0.02, s = 260) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), mat); m.rotation.x = -Math.PI / 2; m.position.set(W / 2, y, H / 2); m.receiveShadow = true; this.root.add(m); return m; };
    const k = new Kit(), ring = (n, fn) => { for (let i = 0; i < n; i++) { const a = h2(i, 3) * 6.283, r = Math.max(W, H) * 0.55 + 2 + h2(i, 5) * 22, x = W / 2 + Math.cos(a) * r * 1.15, z = H / 2 + Math.sin(a) * r; if (x > -1.5 && x < W + 0.5 && z > -1.5 && z < H + 0.5) continue; fn(x, z, h2(i, 9)); } };
    if (this.theme === 'snow') {
      const m = floorMat('snow').clone(); m.map = floorTex('snow').clone(); m.map.repeat.set(65, 65); m.onBeforeCompile = () => {}; m.customProgramCacheKey = () => 'far'; m.color.set(0x9fb4dc); far(m);
      ring(190, (x, z, r) => { k.at(x, 0, z, r * 6, 1.1 + r * 0.9); PROPS.pine(k, r, 'snow'); });
      // The snow-crawler.
      k.at(22, 0, 1.15); k.rbox(2.3, 0.5, 1.1, 0, 0.62, 0, 0xe8792b, { r: 0.12 }).rbox(1.0, 0.5, 0.96, 0.5, 1.05, 0, 0xf0934a, { r: 0.1 }).box(0.8, 0.26, 0.98, 0.52, 1.08, 0, 0x9feaff, { glow: 0.7 });
      for (const s of [-0.62, 0.62]) k.rbox(2.5, 0.42, 0.3, 0, 0.24, s, 0x20242c, { r: 0.14 }); k.sph(0.09, 1.2, 0.7, 0.3, 0xfff0c0, { glow: 4 }).sph(0.09, 1.2, 0.7, -0.3, 0xfff0c0, { glow: 4 });
      this.precip({ n: 900, colour: 0xffffff, size: 0.05, vy: -1.6, vx: 0.9, len: 1, op: 0.85 });
    } else if (this.theme === 'orchard') {
      far(new THREE.MeshStandardMaterial({ color: 0x1a1730, roughness: 0.95 }), -0.05);
      ring(90, (x, z, r) => { const h = 1.5 + r * 5; k.at(x, -0.05, z).rbox(1.6 + r, h, 1.6 + r * 1.4, 0, h / 2, 0, 0x201c3c, { r: 0.05 }); for (let i = 0; i < 4; i++) k.box(0.18, 0.12, 0.02, (h2(i, x) - 0.5) * 1.2, h * (0.3 + 0.18 * i), 0.82 + r * 0.7, r > 0.5 ? 0xff9ad8 : 0x8fe0ff, { glow: 1.2 }).box(0.3, 0.02, 0.3, (h2(i, z) - 0.5), h + 0.01, 0, 0xff9ad8, { glow: 0.5 }); });
      for (let x = 0; x < W; x += 6) for (const z of [-0.7, H - 0.3]) k.at(x, 0, z).cyl(0.05, 0.05, 1.8, 0, 0.9, 0, 0x7fffd0);
      this.precip({ n: 260, colour: 0xffd9f0, size: 0.05, vy: 0.16, vx: 0.2, len: 1, op: 0.8 });
    } else if (this.theme === 'train') {
      this.speed = { value: 0 }; this.dist = 0;
      const gm = new THREE.ShaderMaterial({ uniforms: { uD: this.speed, uDark: (this.dark = { value: 0 }), uFogC: { value: new THREE.Color(this.th.fog[0]) } }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: `varying vec3 w; uniform float uD, uDark; uniform vec3 uFogC; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9,78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){ vec2 p = vec2(w.x + uD, w.z); float a = n(vec2(p.x*.05, p.y*.35)) * .6 + n(vec2(p.x*.16, p.y*1.6)) * .4; vec3 c = mix(vec3(.23,.075,.075), vec3(.62,.27,.15), a); c = mix(c, vec3(.18,.12,.16), smoothstep(.62,.7,n(vec2(p.x*.09, p.y*.5)+9.)));
          float z = abs(w.z - 5.); float bed = 1. - smoothstep(6.6, 7.4, z); float sl = smoothstep(.25,.32,abs(fract(p.x*.8)-.5)); c = mix(c, mix(vec3(.17,.13,.15), vec3(.10,.075,.085), sl) + .05*n(vec2(p.x*1.5, w.z*7.)), bed);
          for (int i=0;i<2;i++){ float rz = i==0?-3.4:3.4; float rr = abs(w.z-5.-rz); c = mix(c, vec3(.75,.55,.42), 1.-smoothstep(.07,.12,rr)); }
          c = mix(c, vec3(.03,.025,.04), uDark * .93); float d = distance(w.xz, cameraPosition.xz); c = mix(c, uFogC, smoothstep(34., 95., d) * (1. - uDark)); gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>
        }`.replace(' #include', '\n#include') });
      far(gm, -1.6, 320);
      this.poles = []; for (let i = 0; i < 9; i++) { const q = new Kit(); if (i % 3) { const r = h2(i, 1); q.ico(1.2 + r * 2, 0, -1, 0, 0x7a3a30, { sy: 0.7 }).ico(0.8 + r, 1.6, -1.2, 0.8, 0x8f4636); } else q.cyl(0.08, 0.1, 5, 0, 0.6, 0, 0x2a1820).box(0.08, 0.08, 1.8, 0, 2.8, 0, 0x2a1820).sph(0.14, 0, 2.7, 0.8, 0xffd08a, { glow: 4 }); const g = q.group(mats.solid, mats.glow); g.position.set(i * 14 - 40, 0, i % 2 ? -5 - h2(i, 2) * 8 : 15 + h2(i, 2) * 6); this.root.add(g); this.poles.push(g); }
      this.tun = []; for (let i = 0; i < 10; i++) { const q = new Kit(); q.box(0.5, 0.1, 0.1, 0, 0, 0, 0xffc46a, { glow: 5 }); for (const z of [-3.5, 13.5]) { const g = q.group(mats.solid, mats.glow); g.position.set(i * 10 - 30, 1.2, z); g.visible = false; this.root.add(g); this.tun.push(g); } }
      for (let x = 0; x < 46; x += 1) if (this.t(x, 5).f !== 'none') { const q = x % 12; if (q === 2 || q === 8) for (const z of [1.6, 8.4]) k.at(x, -1.1, z).cyl(0.5, 0.5, 0.2, 0, 0, 0, 0x2a2f38, { rx: Math.PI / 2, seg: 18 }).cyl(0.2, 0.2, 0.24, 0, 0, 0, 0xd9a441, { rx: Math.PI / 2 }); }
      // The skiff keeping pace alongside.
      const sk = new Kit(); sk.rbox(4.6, 0.3, 1.5, 0, 0, 0, 0xeef1f5, { r: 0.14 }).rbox(1.3, 0.5, 1.1, 1.3, 0.3, 0, 0x16181f, { r: 0.15 }).box(1.1, 0.2, 1.12, 1.35, 0.36, 0, 0x7fe8ff, { glow: 1 }).box(3.4, 0.05, 1.54, 0, -0.05, 0, 0x63f0c8, { glow: 2.2 }); for (const x of [-1.8, 1.8]) for (const z of [-0.7, 0.7]) sk.cyl(0.32, 0.32, 0.12, x, -0.18, z, 0x23262f, { seg: 16 }).cyl(0.24, 0.24, 0.04, x, -0.26, z, 0x7fe8ff, { glow: 2.4, seg: 16 });
      this.skiff = sk.group(mats.solid, mats.glow); this.skiff.position.set(41.5, 0.1, -0.9); this.root.add(this.skiff);
      this.precip({ n: 220, colour: 0xffc9a0, size: 0.035, vy: -0.1, vx: -26, len: 26, op: 0.35 });
    } else {
      this.seaU = { value: 0 };
      const sea = new THREE.ShaderMaterial({ uniforms: { uT: fogU.uTime, uFlashL: (this.boltU = { value: 0 }), uB: (this.beamU = { value: 0 }) }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: `varying vec3 w; uniform float uT, uFlashL, uB; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9,78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float wv(vec2 p){ return n(p*.45+vec2(uT*.5,uT*.22))*.55 + n(p*1.1-vec2(uT*.45,-uT*.3))*.3 + n(p*2.7+uT*.6)*.15; }
        void main(){ vec2 p = w.xz; float a = wv(p), b = wv(p+vec2(.25,.12)); float s = (a-b)*3.; vec3 c = mix(vec3(.008,.05,.07), vec3(.03,.16,.19), a) + max(0.,s)*vec3(.12,.26,.28); float r = distance(p, vec2(13.,14.)); float foam = smoothstep(.66,.76,a + .12*(1.-smoothstep(11.,16.,r))); c = mix(c, vec3(.42,.58,.58), foam*.5);
          vec2 q = p - vec2(13.,14.); float an = atan(q.y,q.x) - uB; an = atan(sin(an),cos(an)); c += vec3(1.,.82,.45)*.16*smoothstep(.8,.6,abs(an))*(1.-smoothstep(10.,48.,r));
          c += uFlashL*vec3(.3,.4,.45); c = mix(c, vec3(.02,.075,.095), smoothstep(26.,70.,distance(w.xz,cameraPosition.xz))); gl_FragColor = vec4(c,1.);
#include <colorspace_fragment>
        }` });
      far(sea, -0.55, 220);
      // Lamp beam: an additive wedge that sweeps the island.
      const bg = new THREE.CircleGeometry(24, 24, -Math.PI / 4, Math.PI / 2); bg.rotateX(Math.PI / 2);
      this.beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 p; void main(){ float r = length(p.xz), a = abs(atan(p.z,p.x)); float e = smoothstep(.785,.6,a); gl_FragColor = vec4(vec3(1.,.8,.42)*.20*e*(1.-smoothstep(3.,24.,r))*smoothstep(4.2,5.6,r) + vec3(1.,.8,.42)*.14*smoothstep(.02,0.,.785-a)*0., 1.); }' }));
      this.beam.position.set(13, 1.5, 14); this.beam.renderOrder = 4; this.root.add(this.beam); this.beamA = 0; this.beamT = 0;
      ring(26, (x, z, r) => { if (Math.hypot(x - 13, z - 14) < 17) return; k.at(x, -0.7, z).ico(0.8 + r * 1.6, 0, 0, 0, 0x3a4a48, { sy: 0.8, ry: r * 6 }); });
      this.precip({ n: 1100, colour: 0xa8d8e8, size: 0.018, vy: -17, vx: 5, len: 22, op: 0.4 }); this.bolt = 0; this.nextBolt = 6;
    }
    for (const c of [...k.group(this.theme === 'orchard' || this.theme === 'snow' || this.theme === 'storm' ? (this.farMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })) : mats.solid, new THREE.MeshBasicMaterial({ vertexColors: true })).children]) this.root.add(c);
  }
  precip(o) {
    const n = o.n, R = 34, g = new THREE.InstancedBufferGeometry(); const b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position);
    const a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(a, 3)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: fogU.uTime, uC: { value: new THREE.Color(o.colour) }, uO: { value: o.op }, uP: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector2(o.vx, o.vy) }, uS: { value: new THREE.Vector2(o.size, o.size * o.len) } },
      vertexShader: `attribute vec3 seed; uniform float uT; uniform vec3 uP; uniform vec2 uV, uS; varying vec2 q; varying float f; void main(){ q = position.xy;
        vec3 s = vec3(${R}., 11., ${R}.); vec3 w = seed * s; w.x += uV.x*uT*(.7+.6*seed.z) + sin(uT*.8+seed.y*40.)*.4; w.y += uV.y*uT*(.7+.6*seed.x); w.z += sin(uT*.6+seed.x*40.)*.4;
        w = mod(w - uP - vec3(${R / 2}.,0.,${R / 2}.)*-1. , s); w.xz += uP.xz - ${R / 2}.; f = smoothstep(0.,1.2,w.y)*smoothstep(11.,8.,w.y);
        vec4 c = viewMatrix * vec4(w,1.); vec2 d = normalize((viewMatrix * vec4(uV.x,uV.y,0.,0.)).xy + 1e-4); vec2 e = vec2(-d.y,d.x); c.xy += e*position.x*uS.x + d*position.y*uS.y; gl_Position = projectionMatrix * c; }`,
      fragmentShader: 'varying vec2 q; varying float f; uniform vec3 uC; uniform float uO; void main(){ float r = length(q)*2.; gl_FragColor = vec4(uC, uO*f*smoothstep(1.,.3,r)); }' });
    this.rain = new THREE.Mesh(g, m); this.rain.frustumCulled = false; this.rain.renderOrder = 6; this.root.add(this.rain);
  }
  env(e) { if (e.beam != null && this.beam) { this.beamT = -(e.beam * Math.PI) / 2; while (this.beamT > this.beamA + 0.1) this.beamT -= Math.PI * 2; } this.tunnel = !!e.tunnel; }
  tick(dt, raw, t) {
    if (this.dirty) { this.dirty = false; this.build(); }
    for (const i in this.doors) { const d = this.doors[i]; d.open += (d.want - d.open) * Math.min(1, dt * 11); d.a.position.x = -0.22 - d.open * 0.4; d.b.position.x = 0.22 + d.open * 0.4; d.a.scale.x = d.b.scale.x = 1 - d.open * 0.75; }
    for (const i in this.items) { const g = this.items[i]; if (g.userData.spin) { g.rotation.y = t * 1.2 + g.userData.ph; g.position.y = 0.06 + Math.sin(t * 2 + g.userData.ph) * 0.05; } }
    this.anim = this.anim.filter((f) => !f(dt));
    if (this.rain) this.rain.material.uniforms.uP.value.set(this.stage.rig.x, 0, this.stage.rig.z);
    if (this.speed) {
      this.dist += dt * 30; this.speed.value = this.dist % 10000;
      for (const p of this.poles) { p.position.x -= dt * 30; if (p.position.x < -46) { p.position.x += 126; } p.visible = !this.tunnel; }
      for (const p of this.tun) { p.position.x -= dt * 34; if (p.position.x < -34) p.position.x += 100; p.visible = !!this.tunnel; }
      const d = (this.dark.value += ((this.tunnel ? 1 : 0) - this.dark.value) * Math.min(1, raw * 3));
      this.stage.sun.intensity = this.th.sun[1] * (1 - d * 0.93); this.stage.hemi.intensity = this.th.hemi[2] * (1 - d * 0.6); this.stage.scene.background.set(this.th.bg).multiplyScalar(1 - d * 0.85); this.stage.scene.fog.color.set(this.th.fog[0]).multiplyScalar(1 - d * 0.85);
      this.root.position.y = Math.sin(t * 17) * 0.006; this.skiff.position.y = 0.1 + Math.sin(t * 1.7) * 0.08; this.skiff.rotation.x = Math.sin(t * 1.3) * 0.03;
    }
    if (this.beam) {
      this.beamA += (this.beamT - this.beamA) * Math.min(1, dt * 1.6); this.beam.rotation.y = this.beamA; this.beamU.value = -this.beamA;
      if ((this.nextBolt -= dt) < 0) { this.nextBolt = 7 + Math.random() * 14; this.bolt = 1; this.onBolt?.(); }
      this.bolt = Math.max(0, this.bolt - dt * 2.6); const f = this.bolt * (0.5 + 0.5 * Math.sin(this.bolt * 40)); this.boltU.value = f; this.stage.hemi.intensity = this.th.hemi[2] + f * 3.2;
    }
    for (const l of this.lights) l.intensity = l.userData.i * (0.93 + 0.07 * Math.sin(t * 9 + l.position.x * 3));
  }
}
