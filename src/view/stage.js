// Renderer, camera rig, post-processing and the fog-of-war shader patch.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export { damp };

// --- fog of war -------------------------------------------------------------------
const white = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); white.needsUpdate = true;
export const fogU = { uFog: { value: white }, uFogSize: { value: new THREE.Vector2(1, 1) }, uFogTint: { value: new THREE.Color(0x10182c) }, uTime: { value: 0 } };
/** Darken anything the crew cannot see. Works on every built-in material. */
export function fogged(mat, { rim = 0, extra, ink = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, fogU, extra || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;${ink ? '\nattribute vec2 aX; varying vec2 vX;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;${ink ? 'vX = aX;' : ''}`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; uniform sampler2D uFog; uniform vec2 uFogSize; uniform vec3 uFogTint; uniform float uTime;${ink ? ' varying vec2 vX;' : ''}${extra ? '\nuniform float uFlash; uniform float uGhost;' : ''}`);
    // Characters: a crisp rim, an oil-on-water sheen on dark cloth, and painted lights.
    const inked = `gl_FragColor.rgb = min(gl_FragColor.rgb, vColor.rgb * 1.06 + .03);
      { vec3 vd = normalize(vViewPosition); float nv = saturate(dot(normal, vd)), e = 1.0 - nv; vec3 wn = inverseTransformDirection(normal, viewMatrix);
        float sh = smoothstep(.30, .40, e) * (1.0 - smoothstep(.62, .74, e)) * vX.x; gl_FragColor.rgb += mix(vec3(.02,.30,.34), vec3(.26,.10,.46), smoothstep(.40, .62, e)) * sh * .55;
        gl_FragColor.rgb += smoothstep(.60, .68, e) * (.25 + .75 * saturate(wn.y + .35)) * vec3(.34,.42,.62) * .55;
        gl_FragColor.rgb = mix(min(gl_FragColor.rgb, vec3(.86)), vColor.rgb, vX.y); }`;
    const body = `
      ${ink ? inked : sh.fragmentShader.includes('totalEmissiveRadiance') ? 'gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(.9) + totalEmissiveRadiance * 8.0);' : ''}
      ${rim ? `{ vec3 vd = normalize(vViewPosition); float rm = pow(1.0 - saturate(dot(normal, vd)), 2.5); gl_FragColor.rgb += rm * vec3(.35,.5,.75) * ${rim.toFixed(2)}; }` : ''}
      ${extra ? 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(3.0, 2.4, 2.0), uFlash); if (uGhost > .01) { float gl = .5 + .5 * sin(vWp.y * 40.0 - uTime * 6.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.15,1.1,.95) * (.35 + .5 * gl), uGhost); }' : ''}
      { vec2 fuv = (vWp.xz + .5) / uFogSize; float fg = 1.0;
        if (uFogSize.x > 1.5) fg = texture2D(uFog, clamp(fuv, 0.0, 1.0)).r;
        float g = dot(gl_FragColor.rgb, vec3(.3,.6,.1));
        gl_FragColor.rgb = mix(mix(vec3(g), gl_FragColor.rgb, .35) * (.16 + .5 * fg) + uFogTint * .22, gl_FragColor.rgb, smoothstep(.35, .95, fg)); }
      #include <tonemapping_fragment>`;
    f = f.replace('#include <tonemapping_fragment>', body);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `fog${rim}${extra ? 1 : 0}${ink ? 1 : 0}`;
  return mat;
}
export class Fog {
  constructor(w, h) {
    this.w = w; this.h = h; this.now = new Float32Array(w * h); this.want = new Float32Array(w * h).fill(0.0);
    this.data = new Uint8Array(w * h);
    this.tex = new THREE.DataTexture(this.data, w, h, THREE.RedFormat);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1; this.tex.needsUpdate = true;
    fogU.uFog.value = this.tex; fogU.uFogSize.value.set(w, h);
  }
  set(vis, explored) { for (let i = 0; i < vis.length; i++) this.want[i] = vis[i] ? 1 : explored[i] ? 0.34 : 0.08; }
  tick(dt) {
    let ch = false;
    for (let i = 0; i < this.now.length; i++) { const d = this.want[i] - this.now[i]; if (Math.abs(d) > 0.004) { this.now[i] += d * Math.min(1, dt * 9); this.data[i] = this.now[i] * 255; ch = true; } }
    if (ch) this.tex.needsUpdate = true;
  }
  static off() { fogU.uFog.value = white; fogU.uFogSize.value.set(1, 1); }
}

// --- shared materials ----------------------------------------------------------------
export const mats = {
  solid: fogged(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.08 })),
  glow: fogged(new THREE.MeshBasicMaterial({ vertexColors: true })),
  glass: fogged(new THREE.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0.4, emissive: 0x3a7fa0, emissiveIntensity: 0.35, depthWrite: false })),
};

const Grade = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uVig: { value: 0.9 }, uHurt: { value: 0 }, uLetter: { value: 0 }, uLift: { value: new THREE.Color(0x0a1020) }, uGain: { value: new THREE.Color(0xffffff) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT, uVig, uHurt, uLetter; uniform vec3 uLift, uGain;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec2 d = vUv - .5; float r = dot(d, d);
      vec2 o = d * r * .010;
      vec3 c = vec3(texture2D(tDiffuse, vUv - o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + o).b);
      c = c * uGain + uLift * (1.0 - c) * .55;
      c = mix(vec3(dot(c, vec3(.3,.59,.11))), c, 1.12);
      c *= 1.0 - smoothstep(.18, .72, r) * uVig;
      c = mix(c, vec3(.75,.05,.08), uHurt * smoothstep(.06, .5, r));
      c += (h(vUv * 900.0 + uT) - .5) * .022;
      float b = uLetter * .085; if (vUv.y < b || vUv.y > 1.0 - b) c *= 0.0;
      gl_FragColor = vec4(c, 1.0); }`,
};

export class Stage {
  constructor(canvas, quality = 'auto') {
    this.canvas = canvas;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.5, 260);
    this.rig = { x: 0, z: 0, yaw: 0, pitch: 1.02, d: 20, tx: 0, tz: 0, tyaw: 0, tpitch: 1.02, td: 20, y: 0, ty: 0 };
    this.bounds = null; this.shake = 0; this.time = 0; this.scale = 1; this.scaleT = 1; this.hurt = 0; this.letter = 0; this.letterT = 0;
    this.ticks = new Set(); this.frames = []; this.q = quality; this.level = quality === 'low' ? 0 : quality === 'high' ? 2 : 1;
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.035;
    this.hemi = new THREE.HemisphereLight(0x8899bb, 0x223344, 1);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.fxLights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 9, 1.8); this.scene.add(l); return l; });
    this.fxI = 0;
    this.compose(); this.resize();
    addEventListener('resize', () => this.resize());
    this.last = performance.now();
    const loop = (t) => { requestAnimationFrame(loop); this.frame(t); };
    requestAnimationFrame(loop);
  }
  compose() {
    this.rt?.dispose();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.level === 0 ? 0 : 4 });
    this.comp = new EffectComposer(this.r, this.rt);
    this.comp.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.92);
    this.bloom.enabled = this.level > 0;
    this.comp.addPass(this.bloom);
    this.comp.addPass(new OutputPass());
    this.grade = new ShaderPass(Grade); this.comp.addPass(this.grade);
    if (this.look) this.setLook(this.look);
    const sh = this.level === 2 ? 2048 : this.level === 1 ? 1536 : 1024;
    this.sun.shadow.mapSize.set(sh, sh); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
  }
  setQuality(q) { this.q = q; this.level = q === 'low' ? 0 : q === 'high' ? 2 : 1; this.compose(); this.resize(); }
  setLook(l) { this.look = l; const u = this.grade.uniforms; u.uLift.value.set(l.lift ?? 0x0a1020); u.uGain.value.set(l.gain ?? 0xffffff); this.bloom.strength = l.bloom ?? 0.55; this.r.toneMappingExposure = l.exposure ?? 1.15; }
  resize() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, [1, 1.5, 2][this.level]);
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    this.comp.setPixelRatio(pr); this.comp.setSize(w, h);
    this.cam.aspect = w / h; this.cam.fov = w < h ? 44 : 32; this.cam.updateProjectionMatrix();
  }
  /** Fit the shadow camera to an area. */
  frameSun(cx, cz, r, dir) {
    this.sun.target.position.set(cx, 0, cz); this.sun.position.set(cx + dir[0] * 40, dir[1] * 40, cz + dir[2] * 40);
    const c = this.sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 100; c.updateProjectionMatrix();
    this.sun.target.updateMatrixWorld();
  }
  flash(x, y, z, colour, power = 12, life = 0.12, range = 8) {
    const l = this.fxLights[this.fxI++ % 2]; l.color.set(colour); l.position.set(x, y, z); l.distance = range; l.userData = { p: power, life, t: life };
  }
  look3(x, z, o = {}) { const r = this.rig; r.tx = x; r.tz = z; if (o.d) r.td = o.d; if (o.pitch != null) r.tpitch = o.pitch; if (o.yaw != null) r.tyaw = o.yaw; if (o.y != null) r.ty = o.y; if (o.snap) Object.assign(r, { x: r.tx, z: r.tz, d: r.td, pitch: r.tpitch, yaw: r.tyaw, y: r.ty }); }
  /** Pan only if the point is not comfortably on screen. */
  ensure(x, z, margin = 0.62) { const v = this.project(x, 0.6, z); if (Math.abs(v.nx) > margin || Math.abs(v.ny) > margin * 0.85) { this.rig.tx = x; this.rig.tz = z; return true; } return false; }
  project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, nx: v.x, ny: v.y, ok: v.z < 1 }; }
  pick(px, py, h = 0) {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), this.cam);
    const o = ray.ray.origin, d = ray.ray.direction, t = (h - o.y) / d.y; return { x: o.x + d.x * t, z: o.z + d.z * t };
  }
  frame(now) {
    const raw = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    this.scale = damp(this.scale, this.scaleT, 10, raw);
    const dt = raw * this.scale; this.time += dt; fogU.uTime.value = this.time;
    for (const f of this.ticks) f(dt, raw, this.time);
    const r = this.rig, b = this.bounds;
    if (b) { r.tx = Math.max(b[0], Math.min(b[2], r.tx)); r.tz = Math.max(b[1], Math.min(b[3], r.tz)); }
    r.x = damp(r.x, r.tx, 6, raw); r.z = damp(r.z, r.tz, 6, raw); r.y = damp(r.y, r.ty, 6, raw); r.yaw = damp(r.yaw, r.tyaw, 7, raw); r.pitch = damp(r.pitch, r.tpitch, 7, raw); r.d = damp(r.d, r.td, 7, raw);
    this.shake = Math.max(0, this.shake - raw * 1.8);
    const k = this.shake * this.shake * 0.5, sx = Math.sin(now * 0.071) * k, sy = Math.sin(now * 0.093 + 2) * k;
    const c = Math.cos(r.pitch) * r.d;
    this.cam.position.set(r.x + Math.sin(r.yaw) * c + sx, r.y + Math.sin(r.pitch) * r.d + sy, r.z + Math.cos(r.yaw) * c);
    this.cam.up.set(0, 1, 0); this.cam.lookAt(r.x + sx, r.y, r.z + sy);
    for (const l of this.fxLights) { const u = l.userData; if (u.t > 0) { u.t -= dt; l.intensity = Math.max(0, u.p * (u.t / u.life)); } else l.intensity = 0; }
    this.hurt = Math.max(0, this.hurt - raw * 1.2); this.letter = damp(this.letter, this.letterT, 8, raw);
    const u = this.grade.uniforms; u.uT.value = now % 1000; u.uHurt.value = this.hurt; u.uLetter.value = this.letter;
    this.comp.render(raw);
    // Auto quality: step down if the machine is struggling.
    if (this.q === 'auto' && raw < 0.1 && document.visibilityState === 'visible') {
      this.frames.push(raw);
      if (this.frames.length > 90) { const avg = this.frames.reduce((a, x) => a + x, 0) / this.frames.length; this.frames = []; if (avg > 1 / 32 && this.level > 0) { this.level--; this.compose(); this.resize(); } }
    }
  }
}
