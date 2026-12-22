// Particles, tracers, beams, smoke and shockwaves, all pooled.
import * as THREE from 'three';

class Particles {
  constructor(scene, n, additive) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 }));
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position);
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); this.col = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aP', this.pos); g.setAttribute('aC', this.col); g.instanceCount = 0; this.g = g;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec4 aP, aC; varying vec2 q; varying vec4 c; void main(){ q = position.xy; c = aC; vec4 v = viewMatrix * vec4(aP.xyz,1.); v.xy += position.xy * aP.w; gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec2 q; varying vec4 c; void main(){ float r = length(q)*2.; float a = ${additive ? 'pow(max(0.,1.-r),1.6)' : 'smoothstep(1.,.25,r)'}; gl_FragColor = vec4(c.rgb, c.a*a); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh); this.c = new THREE.Color();
  }
  add(o) { const p = this.p[this.i++ % this.n]; Object.assign(p, { vx: 0, vy: 0, vz: 0, g: 0, drag: 1, s: 0.2, s2: null, a: 1, k: 1 }, o); p.max = p.life; this.c.set(o.colour ?? 0xffffff); p.r = this.c.r * p.k; p.gC = this.c.g * p.k; p.b = this.c.b * p.k; return p; }
  tick(dt) {
    let n = 0; const P = this.pos.array, C = this.col.array;
    for (const p of this.p) {
      if (p.life <= 0) continue;
      p.life -= dt; if (p.life <= 0) continue;
      const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03 && p.g > 0) { p.y = 0.03; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
      const f = p.life / p.max, s = p.s2 == null ? p.s * f : p.s + (p.s2 - p.s) * (1 - f);
      P.set([p.x, p.y, p.z, s], n * 4); C.set([p.r, p.gC, p.b, p.a * (p.fade === 'soft' ? Math.min(1, f * 2.2) * Math.min(1, (1 - f) * 8) : f)], n * 4); n++;
    }
    this.g.instanceCount = n; this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}
const rn = (a, b) => a + Math.random() * (b - a);

export class FX {
  constructor(stage) {
    this.s = stage; this.root = new THREE.Group(); stage.scene.add(this.root);
    this.hot = new Particles(this.root, 900, true); this.dust = new Particles(this.root, 420, false); this.live = []; this.clouds = {};
    this.tick = (dt) => { this.hot.tick(dt); this.dust.tick(dt); this.live = this.live.filter((f) => { if (f(dt)) return true; return false; }); this.puffs(dt); };
    stage.ticks.add(this.tick);
  }
  dispose() { this.s.ticks.delete(this.tick); this.s.scene.remove(this.root); }
  mesh(geo, colour, k = 1) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.renderOrder = 8; this.root.add(m); return m; }
  gone(m) { this.root.remove(m); m.geometry.dispose(); m.material.dispose(); }
  tracer(a, b, colour, speed = 60) {
    const L = a.distanceTo(b), m = this.mesh(new THREE.BoxGeometry(0.045, 0.045, 1), colour, 4), d = b.clone().sub(a).normalize(); m.lookAt(d); let t = 0; const len = Math.min(1.6, L * 0.6);
    return new Promise((ok) => this.live.push((dt) => { t += dt * speed; const h = Math.min(L, t), k = Math.max(0, h - len); m.position.copy(a).addScaledVector(d, (h + k) / 2); m.scale.z = Math.max(0.05, h - k); if (t >= L) { this.gone(m); ok(); return false; } return true; }));
  }
  muzzle(p, yaw, colour, big = 1) {
    this.s.flash(p.x, p.y + 0.3, p.z, colour, 14 * big, 0.1, 7);
    for (let i = 0; i < 7 * big; i++) { const a = yaw + rn(-0.35, 0.35), v = rn(3, 9); this.hot.add({ x: p.x, y: p.y, z: p.z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: rn(-0.5, 1), life: rn(0.05, 0.14), s: rn(0.12, 0.3) * big, colour, k: 3, drag: 6 }); }
    this.hot.add({ x: p.x, y: p.y, z: p.z, life: 0.07, s: 0.7 * big, colour, k: 2.5 });
  }
  sparks(x, y, z, colour, n = 12, v = 4) { for (let i = 0; i < n; i++) { const a = rn(0, 6.28), u = rn(1, v); this.hot.add({ x, y, z, vx: Math.cos(a) * u, vz: Math.sin(a) * u, vy: rn(0.5, 4), g: 11, life: rn(0.2, 0.55), s: rn(0.05, 0.13), colour, k: 3, drag: 1.5 }); } }
  chips(x, y, z, colour, n = 10) { for (let i = 0; i < n; i++) { const a = rn(0, 6.28), u = rn(0.6, 3); this.dust.add({ x: x + rn(-0.3, 0.3), y: y * Math.random(), z: z + rn(-0.3, 0.3), vx: Math.cos(a) * u, vz: Math.sin(a) * u, vy: rn(1, 4), g: 10, life: rn(0.5, 1), s: rn(0.08, 0.2), colour, drag: 1 }); } for (let i = 0; i < 5; i++) this.dust.add({ x: x + rn(-0.3, 0.3), y: 0.4, z: z + rn(-0.3, 0.3), vy: rn(0.2, 0.7), vx: rn(-0.5, 0.5), vz: rn(-0.5, 0.5), life: rn(0.6, 1.2), s: 0.4, s2: 1.3, a: 0.4, colour, fade: 'soft' }); }
  glass(x, z) { for (let i = 0; i < 26; i++) { const a = rn(0, 6.28), u = rn(0.5, 3.5); this.hot.add({ x: x + rn(-0.4, 0.4), y: rn(0.2, 1.2), z: z + rn(-0.4, 0.4), vx: Math.cos(a) * u, vz: Math.sin(a) * u, vy: rn(0, 2.5), g: 9, life: rn(0.5, 1), s: rn(0.05, 0.12), colour: 0xbfefff, k: 1.6, drag: 1 }); } }
  boom(x, z, r) {
    this.s.flash(x, 1.3, z, 0xffa040, 90, 0.45, 13); this.s.shake = Math.min(1.1, this.s.shake + 0.85);
    this.hot.add({ x, y: 0.7, z, life: 0.16, s: r * 3.4, colour: 0xfff0c0, k: 2.4 });
    for (let i = 0; i < 46; i++) { const a = rn(0, 6.28), v = rn(0.5, r * 3.4); this.hot.add({ x, y: rn(0.2, 0.8), z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rn(0.5, 4), life: rn(0.25, 0.65), s: rn(0.4, 1.1), colour: [0xff7a20, 0xffb040, 0xff4a20][i % 3], k: 1.6, drag: 4 }); }
    this.sparks(x, 0.6, z, 0xffd080, 30, 9);
    for (let i = 0; i < 18; i++) { const a = rn(0, 6.28), v = rn(0.2, r * 1.5); this.dust.add({ x, y: rn(0.2, 0.9), z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rn(0.5, 1.6), life: rn(1, 2.2), s: 0.7, s2: rn(1.6, 2.6), a: 0.5, colour: i % 2 ? 0x2a262c : 0x4a4248, drag: 1.6, fade: 'soft' }); }
    this.ring(x, z, r * 1.7, 0xffc080, 0.4);
  }
  ring(x, z, r, colour, life = 0.5, y = 0.12) { const m = this.mesh(new THREE.RingGeometry(0.86, 1, 48), colour, 1.8); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); let t = 0; this.live.push((dt) => { t += dt / life; const e = 1 - (1 - t) ** 3; m.scale.setScalar(Math.max(0.01, e * r)); m.material.opacity = 1 - t; if (t >= 1) { this.gone(m); return false; } return true; }); }
  beam(a, b, colour, life = 0.5) {
    const L = a.distanceTo(b), d = b.clone().sub(a).normalize(); const ms = [[0.05, 6, 0xffffff], [0.2, 2.2, colour], [0.5, 0.5, colour]].map(([w, k, c]) => { const m = this.mesh(new THREE.BoxGeometry(w, w, L), c, k); m.lookAt(d); m.position.copy(a).addScaledVector(d, L / 2); return m; });
    for (let i = 0; i < L * 6; i++) { const p = a.clone().addScaledVector(d, Math.random() * L); this.hot.add({ x: p.x, y: p.y, z: p.z, vx: rn(-1, 1), vy: rn(0, 2), vz: rn(-1, 1), life: rn(0.3, 0.8), s: rn(0.08, 0.2), colour, k: 3, drag: 2 }); }
    this.s.flash((a.x + b.x) / 2, 1, (a.z + b.z) / 2, colour, 50, life, 14); let t = 0;
    this.live.push((dt) => { t += dt / life; for (const m of ms) { m.scale.x = m.scale.y = Math.max(0.01, 1 - t * t); } if (t >= 1) { ms.forEach((m) => this.gone(m)); return false; } return true; });
  }
  arc(a, b, colour) {
    this.s.flash((a.x + b.x) / 2, 1, (a.z + b.z) / 2, colour, 26, 0.25, 8);
    for (let n = 0; n < 3; n++) { const pts = []; for (let i = 0; i <= 10; i++) { const p = a.clone().lerp(b, i / 10); if (i && i < 10) p.add(new THREE.Vector3(rn(-0.22, 0.22), rn(-0.18, 0.28), rn(-0.22, 0.22))); pts.push(p); } const m = this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 24, 0.022, 4), colour, 4); let t = -n * 0.05; m.visible = false; this.live.push((dt) => { t += dt; m.visible = t > 0 && Math.random() > 0.25; if (t > 0.2) { this.gone(m); return false; } return true; }); }
    this.sparks(b.x, b.y, b.z, colour, 10);
  }
  lob(a, b, colour, ms = 0.55) {
    const m = this.mesh(new THREE.IcosahedronGeometry(0.09), colour, 3); let t = 0; const h = 1.2 + a.distanceTo(b) * 0.2;
    return new Promise((ok) => this.live.push((dt) => { t += dt / ms; const k = Math.min(1, t); m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * h; this.hot.add({ x: m.position.x, y: m.position.y, z: m.position.z, life: 0.25, s: 0.14, colour, k: 1.4 }); if (t >= 1) { this.gone(m); ok(); return false; } return true; }));
  }
  smokeOn(tiles) { for (const [x, y] of tiles) this.clouds[`${x},${y}`] = [x, y]; }
  smokeKeep(set) { for (const k in this.clouds) if (!set.has(k)) delete this.clouds[k]; }
  puffs(dt) { for (const k in this.clouds) if (Math.random() < dt * 5) { const [x, y] = this.clouds[k]; this.dust.add({ x: x + rn(-0.4, 0.4), y: rn(0.2, 0.9), z: y + rn(-0.4, 0.4), vx: rn(-0.15, 0.15), vz: rn(-0.15, 0.15), vy: rn(0.02, 0.2), life: rn(1.4, 2.4), s: 0.9, s2: 1.9, a: 0.55, colour: Math.random() > 0.5 ? 0xb8c4d4 : 0x93a0b4, fade: 'soft', drag: 0.4 }); } }
}

/** Per-tile floor highlights: movement range, watched ground, blast areas, exits. One quad, one shader. */
export class Overlay {
  constructor(stage, w, h) {
    this.w = w; this.h = h; this.data = new Uint8Array(w * h * 4); this.tex = new THREE.DataTexture(this.data, w, h); this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.needsUpdate = true;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uM: { value: this.tex }, uS: { value: new THREE.Vector2(w, h) }, uT: { value: 0 } },
      vertexShader: 'varying vec2 g; void main(){ vec4 p = modelMatrix * vec4(position,1.); g = p.xz + .5; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec2 g; uniform sampler2D uM; uniform vec2 uS; uniform float uT;
        vec4 at(vec2 t){ if (t.x < 0. || t.y < 0. || t.x >= uS.x || t.y >= uS.y) return vec4(0.); return floor(texture2D(uM, (t + .5) / uS) * 255. + .5); }
        float edge(vec2 t, vec2 f, float v, int ch, float w){ float e = 0.; vec4 a; 
          a = at(t+vec2(1,0)); if ((ch==0?a.r:ch==1?a.g:ch==2?a.b:a.a) != v) e = max(e, smoothstep(1.-w, 1.-w*.6, f.x)); a = at(t-vec2(1,0)); if ((ch==0?a.r:ch==1?a.g:ch==2?a.b:a.a) != v) e = max(e, smoothstep(w, w*.6, f.x));
          a = at(t+vec2(0,1)); if ((ch==0?a.r:ch==1?a.g:ch==2?a.b:a.a) != v) e = max(e, smoothstep(1.-w, 1.-w*.6, f.y)); a = at(t-vec2(0,1)); if ((ch==0?a.r:ch==1?a.g:ch==2?a.b:a.a) != v) e = max(e, smoothstep(w, w*.6, f.y)); return e; }
        void main(){ vec2 t = floor(g), f = fract(g); vec4 v = at(t); vec4 c = vec4(0.);
          if (v.a > .5) { float s = smoothstep(.4,.6, fract((g.x+g.y)*.9 - uT*.35)); c = vec4(.30,1.,.78, .10 + s*.12); c = mix(c, vec4(.45,1.2,.95,.95), edge(t,f,v.a,3,.07)); }
          if (v.r > .5) { vec3 k = v.r < 1.5 ? vec3(.35,.85,1.15) : vec3(1.2,.78,.28); float d = smoothstep(.09,.05,length(f-.5)); vec4 r = vec4(k, .11 + d*.55); r = mix(r, vec4(k*1.25,.95), edge(t,f,v.r,0,.06)); c = mix(c, r, max(r.a, .0) ); c.a = max(c.a, r.a); }
          if (v.g > .5) { float s = step(.62, fract((g.x-g.y)*1.6)); vec3 k = v.g < 1.5 ? vec3(1.3,.22,.2) : vec3(1.3,.75,.15); float a = .10 + s*.20; a = max(a, edge(t,f,v.g,1,.05)*.8); c = vec4(mix(c.rgb, k, a/(a+c.a*.6+.001)), max(c.a, a)); }
          if (v.b > .5) { vec3 k = v.b < 1.5 ? vec3(1.6,.55,.15) : v.b < 2.5 ? vec3(.5,1.3,1.2) : vec3(.75,.8,.95); float a = .30 + .12*sin(uT*6.); a = max(a, edge(t,f,v.b,2,.08)); c = vec4(k, a); }
          if (c.a < .01) discard; gl_FragColor = c;
          #include <colorspace_fragment>
        }` });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.set(w / 2 - 0.5, 0.035, h / 2 - 0.5); this.mesh.renderOrder = 1;
    stage.scene.add(this.mesh); this.stage = stage; this.tick = (dt, raw) => { m.uniforms.uT.value += raw; }; stage.ticks.add(this.tick);
  }
  layer(ch, list) { for (let i = ch; i < this.data.length; i += 4) this.data[i] = 0; for (const [x, y, v] of list || []) if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[(y * this.w + x) * 4 + ch] = v ?? 1; this.tex.needsUpdate = true; }
  dispose() { this.stage.ticks.delete(this.tick); this.stage.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
