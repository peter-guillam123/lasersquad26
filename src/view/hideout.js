// The crew on their rooftop. Backdrop for the title, planning and armoury screens.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { Figure } from './figures.js';
import { Fog, fogU, damp } from './stage.js';
import { CREW } from '../core/data.js';

export class Hideout {
  constructor(stage, crew, kits) {
    Fog.off(); this.s = stage; const S = stage.scene; this.root = new THREE.Group(); S.add(this.root);
    S.background = new THREE.Color(0x141230); S.fog = new THREE.Fog(0x2a2052, 16, 90);
    stage.sun.color.set(0xcfd6ff); stage.sun.intensity = 2.6; stage.hemi.color.set(0x7a6cc0); stage.hemi.groundColor.set(0x2a1c3c); stage.hemi.intensity = 1.1; stage.setLook({ lift: 0x140c30, gain: 0xfffaff, bloom: 0.6, exposure: 1.15 }); stage.frameSun(0, 0, 9, [-0.5, 0.7, 0.6]); stage.bounds = null;
    const k = new Kit(), hh = (i) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
    // Rooftop with a parapet, vents, a skylight and an aerial.
    k.box(18, 0.5, 7, 0, -0.25, 0, 0x3a3654).box(18, 0.5, 0.4, 0, 0.1, -3.4, 0x5a5478).box(18.2, 0.1, 0.6, 0, 0.38, -3.4, 0x8a84a8);
    for (let i = 0; i < 9; i++) k.box(1.9, 0.02, 0.03, -8 + i * 2, 0.01, 0, 0x2c2944).box(0.03, 0.02, 6.6, -8 + i * 2, 0.01, 0, 0x2c2944);
    k.rbox(1.6, 1.1, 1.3, -6.2, 0.55, -1.8, 0x6a6488, { r: 0.05 }).cyl(0.4, 0.4, 0.12, -6.2, 1.14, -1.8, 0x3a3654, { seg: 16 }).rbox(1.1, 0.7, 1.1, 6.6, 0.35, -1.6, 0x8a5a3a, { r: 0.05 }).rbox(0.8, 0.5, 0.8, 6.5, 0.95, -1.6, 0x9a6a44, { r: 0.05 }).cyl(0.04, 0.05, 4.4, 7.7, 2.2, -2.6, 0x9a94b8).box(1.6, 0.04, 0.04, 7.7, 3.9, -2.6, 0x9a94b8).box(1.1, 0.04, 0.04, 7.7, 3.4, -2.6, 0x9a94b8).box(0.05, 0.05, 6, 4.6, 2.9, -0.5, 0x1c1830);
    for (let i = 0; i < 9; i++) k.sph(0.07, -4.5 + i * 1.15, 2.7 - Math.sin((i / 8) * Math.PI) * 0.4, -2.9, 0xffc870, { glow: 3.4 });
    // Skyline.
    for (let i = 0; i < 120; i++) { const z = -20 - hh(i) * 48, x = (hh(i + 200) - 0.5) * (70 + -z), w = 2 + hh(i + 9) * 4, h = (3 + hh(i + 50) * 11 + (-z) * 0.1) * (Math.abs(x - 4 - (z + 72) * -0.02) < 9 ? 0.72 : 1); k.box(w, h, w, x, h / 2 - 11, z, i % 3 ? 0x2a2450 : 0x352c60); for (let j = 0; j < 7; j++) if (hh(i * 7 + j) > 0.35) k.box(0.28, 0.2, 0.02, x + (hh(i + j * 3) - 0.5) * w * 0.8, h - 11.6 - hh(j + i) * h * 0.6, z + w / 2 + 0.02, hh(i + j) > 0.75 ? 0x7fe8ff : 0xffc27a, { glow: 1.5 }); }
    const g = k.group(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), new THREE.MeshBasicMaterial({ vertexColors: true })); this.root.add(g);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(9.5, 64), new THREE.ShaderMaterial({ fog: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec2 u; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ float c = n(u*5.)*.6+n(u*13.)*.4; vec3 k = mix(vec3(.93,.80,.62), vec3(1.,.95,.84), smoothstep(.35,.65,c)); gl_FragColor = vec4(k*.95,1.);\n#include <colorspace_fragment>\n}' }));
    moon.position.set(6, 9, -72); this.root.add(moon); this.moon = moon;
    // Magpies wheeling across the moon.
    this.birds = []; for (let i = 0; i < 7; i++) { const b = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x0c0a1c, side: THREE.DoubleSide, fog: false }), wh = new THREE.MeshBasicMaterial({ color: 0xf2f2f8, side: THREE.DoubleSide, fog: false }); const wing = (s) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, 0, 0, -0.25, s * 1.2, 0, 0], 3)); const q = new THREE.Mesh(g, m), t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([s * 0.7, 0.01, 0.1, s * 0.7, 0.01, -0.1, s * 1.2, 0.01, 0], 3)); const p = new THREE.Group(); p.add(q, new THREE.Mesh(t, wh)); b.add(p); return p; }; b.userData = { l: wing(-1), r: wing(1), a: i * 0.9, r0: 5 + hh(i) * 6, y: 8 + hh(i + 3) * 6, v: 0.16 + hh(i + 5) * 0.12 }; const body = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.3, 5), m); body.rotation.x = Math.PI / 2; b.add(body); this.root.add(b); this.birds.push(b); }
    this.lamp = new THREE.PointLight(0xffb060, 26, 13, 1.7); this.lamp.position.set(0, 3, 1.5); this.root.add(this.lamp);
    this.figs = {}; this.line = ['sorrow', 'secret', 'gold', 'joy', 'silver']; this.line.forEach((id, i) => { const f = new Figure({ id, kind: id, x: 0, y: 0, dir: 2, w: { id: kits[id]?.weapon || CREW[id].kit.weapon } }); f.root.position.set((i - 2) * 1.25, 0, i % 2 ? 0.1 : -0.35); f.yaw = f.yawT = (2 - i) * 0.09; f.hero = f.heroT = 1; this.root.add(f.root); this.figs[id] = f; });
    this.tick = (dt, raw, t) => { for (const i in this.figs) this.figs[i].tick(dt, t); for (const b of this.birds) { const u = b.userData, a = u.a + t * u.v; b.position.set(6 + Math.cos(a) * u.r0 * 1.6, u.y + Math.sin(t * 0.7 + u.a) * 0.5 - 3, -42 + Math.sin(a) * u.r0); b.rotation.y = -a; const w = Math.sin(t * 9 + u.a * 5) * 0.55; u.l.rotation.z = -w; u.r.rotation.z = w; } };
    stage.ticks.add(this.tick);
  }
  view(name, id) {
    const tall = innerWidth < innerHeight, n = innerWidth < 1000; const s = this.s;
    for (const i in this.figs) this.figs[i].aimT = 0;
    if (name === 'crew' && this.figs[id]) { const p = this.figs[id].root.position; s.look3(p.x + (tall ? 0 : 0.62), 0, { d: tall ? 7.9 : 4.6, pitch: 0.1, yaw: 0, y: tall ? -0.35 : 0.82 }); } else if (name === 'title') s.look3(tall ? 0 : n ? -1.5 : -1.55, 0, { d: tall ? 12 : 10.3, pitch: 0.06, yaw: 0, y: tall ? 0.3 : 1.35 }); else s.look3(-3, 0, { d: 15, pitch: 0.1, yaw: 0.35, y: 3 });
  }
  equip(id, w) { this.figs[id]?.arm(w); if (this.figs[id]) this.figs[id].lunge = 0.4; }
  dispose() { this.s.ticks.delete(this.tick); this.s.scene.remove(this.root); }
}

/** Head shots for the interface, rendered once with the real models. */
export function portraits(ids) {
  const out = {}, c = document.createElement('canvas'); c.width = c.height = 128; let r;
  try { r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return out; }
  r.setSize(128, 128, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.35;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30), sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.set(-2, 3, 4); s.add(sun, new THREE.HemisphereLight(0xc8d4ff, 0x443355, 1.8));
  for (const [id, w] of ids) { const f = new Figure({ id, kind: id, x: 0, y: 0, dir: 2, w: { id: w } }); f.yaw = f.yawT = 0.35; f.tick(0.016, 0); s.add(f.root); const y = f.q ? 0.5 : f.tq ? 0.6 : f.h * (id === 'longcoat' ? 0.86 : 0.87), d = f.q ? 2.6 : f.tq ? 2.5 : 1.55 * (f.h / 1.56); f.gun?.position.set(9, 0, 0); cam.position.set(0, y + 0.1, d); cam.lookAt(0, y, 0); r.render(s, cam); out[id] = c.toDataURL('image/png'); s.remove(f.root); }
  r.dispose(); r.forceContextLoss?.(); return out;
}
