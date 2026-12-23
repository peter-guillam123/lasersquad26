// Runs one mission on screen: owns the 3D world, plays engine events as animation,
// and turns clicks, taps and keys into actions.
import * as THREE from 'three';
import { Fog, damp } from './stage.js';
import { World } from './world.js';
import { Figure, yawOf } from './figures.js';
import { FX, Overlay } from './fx.js';
import { act, usable, canTakedown, abilityTargets, breachable, lockedDoors, inExit } from '../core/game.js';
import * as R from '../core/rules.js';
import { AP, WEAPONS, GEAR, ABILITIES, CREW, FOES } from '../core/data.js';
import { MISSIONS } from '../core/missions.js';
import { sfx, setTension } from '../audio.js';

const V3 = THREE.Vector3;
const V = (x, y, z) => new V3(x, y, z);
const touchy = () => matchMedia('(pointer: coarse)').matches;

export class Battle {
  constructor(stage, G, ev, o) {
    this.stage = stage; this.o = o; this.set = o.settings; this.hud = o.hud; this.busy = false; this.mode = null; this.sel = null; this.tgt = null; this.hover = null; this.dead = false; this.waits = [];
    this.keys = new Set(); this.undoState = null; this.threats = true;
    this.mount(G);
    this.tick = this.tick.bind(this); stage.ticks.add(this.tick);
    this.bind(); this.hud.attach(this);
    this.turnStart = JSON.stringify(G);
    const c = G.units.filter((u) => u.side === 'P');
    const cx = c.reduce((a, u) => a + u.x, 0) / c.length, cy = c.reduce((a, u) => a + u.y, 0) / c.length + 1;
    stage.look3(cx, cy, { d: 30, pitch: 0.7, yaw: 0.5, y: 0, snap: true }); stage.look3(cx, cy, { d: innerWidth < innerHeight ? 22 : 19, pitch: 1.05, yaw: 0 });
    this.ready = this.play(ev).then(() => { this.select(c[0].id); });
  }
  mount(G) {
    this.G = G; this.M = MISSIONS.find((m) => m.id === G.mission);
    this.world = new World(this.stage, G, this.M); this.fog = new Fog(G.w, G.h); this.fx = new FX(this.stage); this.over = new Overlay(this.stage, G.w, G.h);
    this.stage.bounds = [-1, -1, G.w, G.h]; this.figs = new Map(); this.ghosts = new Map(); this.mines = [];
    this.world.onBolt = () => sfx('thunder');
    this.marks = new THREE.Group(); this.stage.scene.add(this.marks);
    this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 60); this.dots.count = 0; this.dots.renderOrder = 2; this.dots.frustumCulled = false; this.marks.add(this.dots);
    this.shields = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1, 0.05), new THREE.MeshBasicMaterial({ color: 0x35b8ff, transparent: true, opacity: 0.75, depthWrite: false })); m.visible = false; m.renderOrder = 5; this.marks.add(m); return m; });
    this.cursor = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); this.cursor.renderOrder = 3; this.cursor.visible = false; this.marks.add(this.cursor);
    this.pin = new THREE.Group(); const pm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf2b632).multiplyScalar(1.8), transparent: true, opacity: 0.95 }); const pc = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), pm); pc.rotation.x = Math.PI; this.pin.add(pc); this.pin.visible = false; this.marks.add(this.pin);
    // The guide's marker: a bright square on the ground with a shaft of light above it, and dots along the way there.
    const flat = (g) => g.rotateX(-Math.PI / 2), gold = new THREE.Color(0xffc21a);
    this.beacon = new THREE.Group(); this.beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying float h; void main(){ h = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float h; uniform float t; void main(){ float a = pow(1. - clamp(h / 2.6, 0., 1.), 2.) * (.42 + .14 * sin(t * 4.)); gl_FragColor = vec4(vec3(1., .72, .12) * a, a); }' });
    this.pad = new THREE.Mesh(flat(new THREE.PlaneGeometry(0.94, 0.94)), new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.55, depthWrite: false })); this.pad.position.y = 0.06; const rim = new THREE.Mesh(flat(new THREE.RingGeometry(0.6, 0.7, 4, 1, Math.PI / 4)), new THREE.MeshBasicMaterial({ color: gold.clone().multiplyScalar(1.5), transparent: true, depthWrite: false, depthTest: false })); rim.position.y = 0.07;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 2.6, 4, 1, true).rotateY(Math.PI / 4).translate(0, 1.3, 0), this.beam); this.beacon.add(this.pad, rim, col); this.pad.renderOrder = rim.renderOrder = 3; col.renderOrder = 6; this.beacon.visible = false; this.marks.add(this.beacon);
    this.trail = new THREE.InstancedMesh(flat(new THREE.CircleGeometry(0.13, 12)), new THREE.MeshBasicMaterial({ color: gold, transparent: true, depthWrite: false }), 60); this.trail.count = 0; this.trail.renderOrder = 2; this.trail.frustumCulled = false; this.marks.add(this.trail);
    for (const u of G.units) if (!u.gone) this.addFig(u);
    for (const it of G.items) { const g = this.world.items[it.id]; if (it.taken) g.visible = false; if (it.carrier) this.carry(it.id, it.carrier); else g.position.set(it.x, 0, it.y); }
    for (const p of G.props) if (p.done && p.kind === 'cell') this.world.fixes[p.id].visible = false;
    for (const m of G.mines) this.addMine(m.x, m.y);
    this.fx.smokeOn(Object.keys(G.smoke).map((i) => [i % G.w, (i / G.w) | 0]));
    this.world.env(G.env); this.fog.set(R.crewVision(G), G.explored); this.fog.now.fill(0);
    setTension(G.contact ? 1 : 0);
  }
  unmount() { this.world.dispose(); this.fx.dispose(); this.over.dispose(); this.stage.scene.remove(this.marks); for (const f of this.figs.values()) this.stage.scene.remove(f.root); this.hud.clearTags(); }
  dispose() { this.dead = true; this.unbind(); this.unmount(); this.stage.ticks.delete(this.tick); Fog.off(); this.stage.bounds = null; this.stage.letterT = 0; this.stage.scaleT = 1; }
  addFig(u) {
    const f = new Figure(u); f.side = u.side; f.disp = { hp: u.hp, max: u.max, ap: u.ap, state: u.state, pinned: u.pinned };
    this.stage.scene.add(f.root); this.figs.set(u.id, f); this.ring(f, u);
    if (u.side === 'E') f.root.visible = !u.dead && this.G.seen.includes(u.id);
    if (u.dead || u.down) { f.fall = f.fallT = 1; f.dead = true; f.root.visible = u.dead ? !!this.G.explored[R.idx(this.G, u.x, u.y)] && R.inb(this.G, u.x, u.y) : true; f.ringM.visible = false; }
    f.cloak = u.cloak; return f;
  }
  ring(f, u) {
    f.ringM?.removeFromParent();
    const c = u.side === 'P' ? CREW[u.kind]?.colour ?? 0x63f0c8 : 0xff4038, m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false });
    const g = new THREE.Group(), r = new THREE.Mesh(new THREE.RingGeometry(0.37, 0.43, 32).rotateX(-Math.PI / 2), m), a = new THREE.Mesh(new THREE.CircleGeometry(0.12, 3, Math.PI / 6).rotateX(-Math.PI / 2), m);
    a.rotation.y = -Math.PI / 2 + Math.PI / 2; a.position.z = 0.54; g.add(r, a); g.position.y = 0.05; g.renderOrder = 2; r.renderOrder = a.renderOrder = 2; f.body.add(g); f.ringM = g; f.ringMat = m;
  }
  carry(id, by) { const g = this.world.items[id], f = this.figs.get(by); if (!g || !f) return; g.userData.spin = 0; g.removeFromParent(); g.scale.setScalar(0.75); g.position.set(0, 0.02, -0.26); g.rotation.set(0, 0, 0); (f.j?.torso || f.body).add(g); }
  addMine(x, y) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.07, 8), new THREE.MeshStandardMaterial({ color: 0x2a3340, emissive: 0x3fd0ff, emissiveIntensity: 0.9 })); m.position.set(x, 0.05, y); m.userData = { x, y }; this.marks.add(m); this.mines.push(m); }

  // --- time ------------------------------------------------------------------------------
  wait(s) { return new Promise((ok) => this.waits.push({ t: s, ok })); }
  tween(s, fn) { return new Promise((ok) => this.waits.push({ t: s, T: s, fn, ok })); }
  get pace() { return (this.G.side === 'E' || this.foeTurn ? this.set.foeSpeed : 1) * (this.fast ? 3 : 1); }
  tick(dt, raw, t) {
    const live = this.waits; this.waits = [];
    for (const w of live) { w.t -= dt * this.pace; if (w.fn) w.fn(Math.min(1, 1 - w.t / w.T)); if (w.t <= 0) w.ok(); else this.waits.push(w); }
    this.fog.tick(raw);
    for (const f of this.figs.values()) f.tick(dt, t);
    if (this.pin.visible) { this.pin.position.y = 1.75 + Math.sin(t * 3) * 0.12; this.pin.rotation.y = t * 1.6; }
    if (this.beacon.visible) { this.beam.uniforms.t.value = t; this.pad.material.opacity = 0.45 + 0.2 * Math.sin(t * 4); }
    if (this.cursor.visible) this.cursor.scale.setScalar(1 + Math.sin(t * 5) * 0.03);
    const s = this.figs.get(this.sel); if (s) s.ringMat.opacity = 0.65 + 0.35 * Math.sin(t * 5);
    this.panKeys(raw); this.hud.frame();
  }
  panKeys(dt) {
    const k = this.keys; if (!k.size) return; const r = this.stage.rig, v = r.d * 0.75 * dt; let x = 0, z = 0;
    if (k.has('w') || k.has('arrowup')) z--; if (k.has('s') || k.has('arrowdown')) z++; if (k.has('a') || k.has('arrowleft')) x--; if (k.has('d') || k.has('arrowright')) x++;
    if (x || z) { const c = Math.cos(r.yaw), s = Math.sin(r.yaw); r.tx += (x * c + z * s) * v; r.tz += (z * c - x * s) * v; this.moved = (this.moved || 0) + dt; }
  }

  // --- playback -----------------------------------------------------------------------------
  shown(id) { const f = this.figs.get(id); return f && f.root.visible; }
  async play(ev) {
    this.busy = true; this.hud.busy(true);
    for (let i = 0; i < ev.length && !this.dead; i++) {
      const e = ev[i], n = ev[i + 1];
      try { await this.one(e, n, ev, i); } catch (err) { console.error('event', e.t, err); }
      this.o.onEvent?.(e);
    }
    if (this.dead) return;
    for (const f of this.figs.values()) f.walkT = 0;
    this.stage.scaleT = 1; this.stage.letterT = 0; this.busy = false; this.hud.busy(false);
  }
  async one(e, next, all, i) {
    const f = this.figs.get(e.id), S = this.stage, G = this.G, hud = this.hud;
    switch (e.t) {
      case 'fog': {
        this.fog.set(e.vis, G.explored);
        for (const s of e.show) { const q = this.figs.get(s.id); if (!q) continue; if (!q.stepping) q.root.position.set(s.x, 0, s.y); q.yaw = q.yawT = yawOf(s.dir); q.disp.state = s.state; q.root.visible = true; this.ghosts.delete(s.id); this.fx.ring(s.x, s.y, 0.9, 0xff5040, 0.5); }
        for (const h of e.hide) { const q = this.figs.get(h.id); if (q && !q.dead) { q.root.visible = false; this.ghosts.set(h.id, { x: h.x, y: h.y }); } }
        for (const u of G.units) if (u.dead) { const q = this.figs.get(u.id); if (q?.dead && !q.root.visible && !q.fell && R.inb(G, u.x, u.y) && e.vis[R.idx(G, u.x, u.y)]) q.root.visible = true; }
        break;
      }
      case 'step': {
        if (!f) break;
        f.disp.ap = e.ap;
        if (f.side === 'E' && !f.root.visible && !e.seen) {
          const near = G.units.some((u) => u.side === 'P' && !u.down && !u.gone && R.dist(u.x, u.y, e.x, e.y) < 7);
          f.root.position.set(e.x, 0, e.y); if (near && !f.dead) { this.fx.ring(e.x, e.y, 0.7, 0x8fa0c0, 0.7); sfx('step'); await this.wait(0.07); } break;
        }
        const a = f.root.position.clone(), b = V(e.x, 0, e.y); f.walkT = 1; f.aimT = 0; f.crouchT = 0; f.face(e.dir); f.stepping = true;
        if (f.side === 'E') { f.root.visible = true; S.ensure(e.x, e.y); }
        sfx(this.M.theme === 'train' ? 'metalstep' : 'step');
        await this.tween(a.distanceTo(b) * (f.kind === 'hound' ? 0.1 : f.kind === 'ox' ? 0.24 : 0.155), (k) => f.root.position.lerpVectors(a, b, k));
        f.stepping = false; if (f.side === 'P') hud.live(e.id);
        const more = all.slice(i + 1, i + 6).find((q) => q.id === e.id && q.t === 'step'); if (!more) { f.walkT = 0; this.settleFig(f, e.x, e.y); }
        break;
      }
      case 'face': if (f) { f.face(e.dir); if (e.ap != null) f.disp.ap = e.ap; } break;
      case 'halt': hud.toast({ fire: 'Stopped: an enemy is shooting', spotted: 'Stopped: an enemy has seen you', contact: 'Stopped: you can see a new enemy' }[e.why]); break;
      case 'bump': hud.toast('Something’s in the way.'); break;
      case 'door': this.world.door(e.x, e.y, e.open); if (this.lit(e.x, e.y)) { sfx('door'); if (e.open) await this.wait(0.1); } break;
      case 'met': if (!this.set.met[e.kind]) { this.set.met[e.kind] = 1; hud.met(e.kind); this.o.save(); } break;
      case 'sus': if (f) { f.disp.state = 'sus'; if (this.shown(e.id)) { f.face(e.dir); sfx('sus'); hud.pop(f, '?', 'sus'); await this.wait(0.35); } } break;
      case 'calm': if (f) f.disp.state = 'idle'; break;
      case 'alert': if (f) { f.disp.state = 'alert'; if (this.shown(e.id) && !e.quiet) { S.ensure(f.root.position.x, f.root.position.z); sfx('alert'); hud.pop(f, '!', 'alert'); await this.wait(0.4); } } setTension(1); break;
      case 'alarm': sfx('alarm'); hud.banner('Alarm raised', 'Everyone knows you’re here', 'bad'); setTension(1); hud.tip('alarm'); await this.wait(0.9); break;
      case 'noise': if (e.r >= 7) this.fx.ring(e.x, e.y, Math.min(e.r, 9), 0x8fb0ff, 0.7); break;
      case 'opp': { if (this.shown(e.id)) { const q = this.figs.get(e.at); S.ensure((f.root.position.x + q.root.position.x) / 2, (f.root.position.z + q.root.position.z) / 2, 0.5); } sfx('opp'); hud.pop(f, 'Opportunity fire', f.side === 'P' ? 'good' : 'bad'); S.scaleT = this.set.cine ? 0.45 : 1; hud.tip(f.side === 'P' ? 'oppGood' : 'oppBad'); await this.wait(0.2); break; }
      case 'shot': await this.shot(e, f); break;
      case 'beam': { f.face(e.dir); f.facePoint(e.x, e.y); f.aimT = 1; f.disp.ap = e.ap; await this.wait(0.3); const m = f.muzzlePos(); sfx('beam'); f.recoil = 1; this.fx.beam(m, V(e.x, m.y, e.y), WEAPONS.hymnal.tracer, 0.6); S.shake = 0.5; await this.wait(0.25); f.aimT = 0; break; }
      case 'throw': { if (!f) break; if (f.root.visible) { f.facePoint(e.x, e.y); f.cast = 1; } if (e.ap != null) f.disp.ap = e.ap; await this.wait(0.18); sfx(e.gear === 'shell' ? 'thump' : 'throw'); const m = f.muzzlePos(); if (e.gear === 'shell') this.fx.muzzle(m, f.yaw, 0xffc080, 1.2); await this.fx.lob(m, V(e.x, 0.15, e.y), { frag: 0xff7a40, smoke: 0xcfd8e8, dazzler: 0xffffff, music: 0xffd45a, shell: 0xffa050 }[e.gear]); break; }
      case 'boom': S.ensure(e.x, e.y); sfx('boom'); this.fx.boom(e.x, e.y, e.r); await this.wait(0.16); break;
      case 'breach': f.face(e.dir); f.lunge = 1; f.disp.ap = e.ap; sfx('use'); await this.wait(0.4); break;
      case 'smoke': sfx('smoke'); this.fx.smokeOn(e.tiles); await this.wait(0.3); break;
      case 'smokeclear': this.fx.smokeKeep(new Set(e.left.map((q) => `${q % G.w},${(q / G.w) | 0}`))); break;
      case 'flash': sfx('flash'); S.flash(e.x, 1.4, e.y, 0xffffff, 160, 0.5, 16); this.fx.ring(e.x, e.y, e.r * 1.3, 0xffffff, 0.35); await this.wait(0.25); break;
      case 'music': sfx('music'); this.fx.ring(e.x, e.y, 5, 0xffd45a, 1); await this.wait(0.4); break;
      case 'arc': { const y = 0.7; sfx('arc'); this.fx.arc(V(e.from[0], y, e.from[1]), V(e.to[0], y, e.to[1]), 0x86a8ff); await this.wait(0.2); break; }
      case 'mine': if (e.go) { this.mines = this.mines.filter((m) => { if (m.userData.x === e.x && m.userData.y === e.y) { m.removeFromParent(); return false; } return true; }); S.ensure(e.x, e.y); sfx('arc'); sfx('thump'); this.fx.ring(e.x, e.y, 2.4, 0x7fd8ff, 0.4); this.fx.sparks(e.x, 0.4, e.y, 0x7fd8ff, 34, 6); S.flash(e.x, 1, e.y, 0x7fd8ff, 60, 0.4, 10); await this.wait(0.25); } else { if (f) f.lunge = 0.7; sfx('use'); this.addMine(e.x, e.y); } break;
      case 'melee': { const q = this.figs.get(e.at); if (!f || !q) break; if (!f.root.visible && !q.root.visible) break; S.ensure(q.root.position.x, q.root.position.z); f.facePoint(q.root.position.x, q.root.position.z); f.lunge = 1; if (e.ap != null) f.disp.ap = e.ap; await this.wait(0.22); sfx(f.kind === 'hound' ? 'bite' : 'hit'); if (e.silent) hud.pop(q, 'Takedown', 'good'); break; }
      case 'miss': { const q = this.figs.get(e.id); if (q) hud.pop(q, 'Miss', 'dim'); break; }
      case 'hurt': { if (!f) break; f.disp.hp = e.hp; f.flinch = 1; f.u.uFlash.value = 0.85; const p = f.root.position; if (this.shown(e.id)) { this.fx.sparks(p.x, 0.75, p.z, f.disp && G.units.find((u) => u.id === e.id)?.machine ? 0xffd080 : 0xff5a4a, 9, 3.4); sfx(e.how === 'arc' ? 'arc' : 'hit'); hud.pop(f, `−${e.dmg}`, f.side === 'P' ? 'hurtP' : 'hurtE'); if (f.side === 'P') { S.hurt = Math.min(0.55, S.hurt + 0.3); hud.live(e.id); } await this.wait(0.13); } break; }
      case 'mirror': sfx('clang'); hud.pop(f, 'Deflected', 'good'); break;
      case 'pin': if (f) { f.disp.pinned = true; if (this.shown(e.id)) hud.pop(f, e.dazed ? 'Dazzled' : 'Pinned', f.side === 'P' ? 'bad' : 'good'); } break;
      case 'unpin': if (f) f.disp.pinned = false; break;
      case 'push': { if (!f) break; const a = f.root.position.clone(), b = V(e.x, 0, e.y); await this.tween(0.16, (k) => f.root.position.lerpVectors(a, b, k)); if (e.fall) { f.fell = true; hud.pop(f, 'Overboard', f.side === 'P' ? 'bad' : 'good'); f.fallT = 1; const v = this.M.theme === 'train'; this.tween(1.1, (k) => { f.root.position.set(b.x - (v ? k * k * 26 : 0), -k * k * 5, b.z); }).then(() => { f.root.visible = false; }); await this.wait(0.4); } break; }
      case 'die': { if (!f) break; f.dead = true; f.ringM.visible = false; this.ghosts.delete(e.id); f.disp.hp = 0; if (!f.fell) { f.fallDir = Math.random() > 0.3 ? 1 : -1; f.fallT = 1; f.aimT = 0; f.crouchT = 0; } if (f.root.visible || e.how === 'fall') { sfx(f.kind === 'hound' || f.kind === 'turret' ? 'clang' : 'down'); if (f.kind === 'turret' || f.kind === 'hound') this.fx.sparks(f.root.position.x, 0.6, f.root.position.z, 0x7fd8ff, 26, 6); await this.wait(0.3); } S.scaleT = 1; S.letterT = 0; break; }
      case 'down': f.fallT = 1; f.dead = true; f.aimT = 0; f.crouchT = 0; f.disp.hp = 0; sfx('down'); hud.pop(f, 'Down', 'bad'); hud.tip('down'); hud.live(e.id); S.ensure(e.x, e.y); await this.wait(0.7); break;
      case 'bleed': hud.toast(`${G.units.find((u) => u.id === e.id).name} needs a medkit within ${e.n} turn${e.n > 1 ? 's' : ''}.`); break;
      case 'lost': { const u = G.units.find((q) => q.id === e.id); hud.banner(`${u.name} is out`, 'Pulled out, back for the next job', 'bad'); f.root.visible = false; await this.wait(0.7); break; }
      case 'heal': { f.disp.hp = e.hp; if (e.up) { f.dead = false; f.fallT = 0; f.ringM.visible = true; } const h = this.figs.get(e.by); if (h) h.lunge = 0.8; sfx('heal'); this.fx.ring(f.root.position.x, f.root.position.z, 1, 0x7dffb0, 0.6); hud.pop(f, e.up ? 'Back up' : 'Healed', 'good'); hud.live(e.id); await this.wait(0.3); break; }
      case 'reload': sfx('reload'); f.lunge = 0.35; hud.pop(f, 'Reloaded', 'dim'); await this.wait(0.2); break;
      case 'force': f.face(e.dir); f.lunge = 1; sfx('hit'); await this.wait(0.4); break;
      case 'use': f.face(e.dir); f.lunge = 0.7; sfx('use'); await this.wait(0.3); break;
      case 'pick': { if (e.shiny) { sfx('shiny'); this.world.items[e.id].visible = false; { const q = this.figs.get(e.by).root.position; this.fx.sparks(q.x, 0.6, q.z, 0xffe27a, 40, 4); } hud.banner('Hidden item found', e.name, 'gold'); await this.wait(0.8); } else { sfx('pick'); this.carry(e.id, e.by); hud.pop(this.figs.get(e.by), e.name, 'gold'); await this.wait(0.3); } break; }
      case 'drop': { const g = this.world.items[e.id]; g.removeFromParent(); this.world.root.add(g); g.scale.setScalar(1); g.userData.spin = 1; g.position.set(e.x, 0, e.y); hud.toast(`${G.items.find((q) => q.id === e.id).name} dropped.`); break; }
      case 'ability': if (f) { f.disp.ap = e.ap; hud.pop(f, ABILITIES[e.ability].name, 'good'); if (e.ability === 'kick') { f.facePoint(e.x, e.y); f.lunge = 1; await this.wait(0.2); sfx('wall'); S.shake = 0.6; } else if (e.ability === 'hack') { f.facePoint(e.x, e.y); f.cast = 1; this.fx.arc(f.muzzlePos(), V(e.x, 0.7, e.y), 0x9fe0ff); sfx('use'); await this.wait(0.3); } else if (e.ability === 'rally') { f.facePoint(e.x, e.y); f.cast = 1; sfx('heal'); this.fx.ring(e.x, e.y, 1.1, 0xf2b632, 0.6); await this.wait(0.2); } else sfx('tap'); } break;
      case 'ap': if (f) { f.disp.ap = e.ap; hud.pop(f, `+${e.plus} AP`, 'gold'); hud.live(e.id); } break;
      case 'cloak': if (f) { f.cloak = e.on; if (e.on) sfx('cloak'); } break;
      case 'turned': if (f) { f.side = e.side; const u = G.units.find((q) => q.id === e.id); this.ring(f, { ...u, side: e.side }); hud.pop(f, e.side === 'P' ? 'Turned' : 'Control lost', e.side === 'P' ? 'good' : 'bad'); f.disp.state = 'alert'; await this.wait(0.3); } break;
      case 'tile': this.tileGone(e); break;
      case 'prop': { const p = G.props.find((q) => q.id === e.id); if (p) { hud.site(p, e); sfx('clang'); } break; }
      case 'spawn': case 'join': { const u = e.unit, q = this.addFig(u); if (e.t === 'join') { this.world.fixes[G.props.find((p) => p.kind === 'cell')?.id]?.removeFromParent(); q.root.visible = true; hud.crewChanged(); } else if (e.how === 'drop') { q.root.visible = true; S.ensure(u.x, u.y); const y0 = 7; sfx('beam'); await this.tween(0.45, (k) => { q.root.position.y = y0 * (1 - k * k); }); this.fx.ring(u.x, u.y, 1.2, 0xff8040, 0.4); } break; }
      case 'boat': await this.boat(e); break;
      case 'cut': { hud.banner('Uncoupled', 'The rear cars fall away', 'good'); S.look3(e.x - 2, 5, {}); sfx('boom'); S.shake = 0.9; const g = this.world.cut(e.x); for (const q of this.figs.values()) if (q.root.position.x < e.x) { q.fell = true; g.attach(q.root); } for (const k of [...this.ghosts.keys()]) if (this.ghosts.get(k).x < e.x) this.ghosts.delete(k); await this.wait(1.6); break; }
      case 'env': this.world.env(e.env); break;
      case 'upload': hud.upload(e); break;
      case 'radio': hud.radio(e.who, e.text); break;
      case 'banner': sfx(e.tone === 'bad' ? 'bad' : 'tap'); hud.banner(e.text, e.sub, e.tone); await this.wait(0.9); break;
      case 'objective': sfx(e.status === 'done' ? 'goal' : 'bad'); hud.objective(e); break;
      case 'turn': {
        this.foeTurn = e.side === 'E'; this.fast = false;
        if (e.side === 'E') { sfx('turnE'); hud.turn('E', e.turn); await this.wait(0.45 * this.pace); } else { for (const u of G.units) { const q = this.figs.get(u.id); if (q && u.side === 'P') { q.disp.ap = u.ap; q.aimT = 0; } } sfx('turnP'); hud.turn('P', e.turn); await this.wait(0.3); }
        break;
      }
      case 'end': this.ended = true; await this.wait(0.9); this.o.onEnd(e); break;
    }
  }
  lit(x, y) { return this.fog.want[y * this.G.w + x] > 0.9; }
  /** Duck behind low cover when standing next to it. */
  settleFig(f, x, y) { const near = [0, 2, 4, 6].some((d) => { const t = R.tile(this.G, x + R.DIRS[d][0], y + R.DIRS[d][1]); return t && R.isLow(t); }); f.crouchT = near && !f.dead ? 1 : 0; }
  tileGone(e) {
    const x = e.x, z = e.y; this.world.setTile(x, z, e.k, e.how);
    if (e.k !== 'floor') return;
    if (e.was === 'glass') { this.fx.glass(x, z); sfx('glass'); } else if (e.was === 'wall') { this.fx.chips(x, 1, z, this.world.th.wall, 22); sfx('wall'); } else if (e.was !== 'barrel') this.fx.chips(x, 0.7, z, e.was === 'door' ? 0x66738a : 0x8a6a4a, 14);
  }
  async shot(e, f) {
    const S = this.stage, W = WEAPONS[e.weapon], q = this.figs.get(e.at), G = this.G, seen = f?.root.visible;
    const tx = q ? q.root.position.x : e.x, tz = q ? q.root.position.z : e.y;
    if (!f) return;
    f.disp.ap = e.ap; f.face(e.dir); f.facePoint(tx, tz); f.aimT = 1; f.crouchT = 0; f.walkT = 0;
    if (seen || (q && q.side === 'P')) S.ensure((f.root.position.x + tx) / 2, (f.root.position.z + tz) / 2, 0.55);
    const slick = this.set.cine && e.killed && q && (seen || q.root.visible);
    if (!e.reaction) await this.wait(0.24); else await this.wait(0.1);
    if (slick) { S.letterT = 1; this.cam0 = { d: S.rig.td }; S.look3((f.root.position.x * 0.4 + tx * 0.6), (f.root.position.z * 0.4 + tz * 0.6), { d: Math.max(9, S.rig.td * 0.72) }); await this.wait(0.28); }
    const ends = [];
    for (let i = 0; i < e.rounds.length; i++) {
      const r = e.rounds[i], m = f.muzzlePos(), last = i === e.rounds.length - 1;
      const to = r.hit ? V(tx + (Math.random() - 0.5) * 0.15, q ? (q.q ? 0.4 : 0.8) : 0.5, tz + (Math.random() - 0.5) * 0.15) : V(r.ex, 0.7 + Math.random() * 0.3, r.ey);
      sfx(W.snd); f.recoil = 1; if (W.snd !== 'silent') this.fx.muzzle(m, f.body.rotation.y, W.tracer, W.snd === 'shotgun' || W.snd === 'sniper' ? 1.7 : 1); S.shake = Math.max(S.shake, W.snd === 'silent' ? 0 : 0.22);
      if (slick && last) S.scaleT = 0.22;
      let hit;
      if (W.snd === 'arc') { this.fx.arc(m, to, W.tracer); hit = this.wait(0.05); } else { if (W.snd === 'shotgun') for (let k = 0; k < 5; k++) this.fx.tracer(m, to.clone().add(V((Math.random() - 0.5) * 1.1, 0, (Math.random() - 0.5) * 1.1)), W.tracer, 50); hit = this.fx.tracer(m, to, W.tracer, 55); }
      hit.then(() => { if (!r.hit) this.fx.sparks(to.x, to.y, to.z, 0xffd8a0, 7, 3); });
      ends.push(hit); if (!last) await this.wait(0.085);
    }
    await Promise.all(ends);
    if (q && !e.rounds.some((r) => r.hit)) this.hud.pop(q, 'Miss', 'dim');
    if (e.site) { this.fx.sparks(e.x, 0.8, e.y, 0xffd080, 14, 4); }
    if (e.flank && e.rounds.some((r) => r.hit) && q?.side === 'E') this.hud.pop(q, 'From behind', 'good', 1);
    if (slick) { this.wait(0.35).then(() => { S.scaleT = 1; S.letterT = 0; S.rig.td = this.cam0.d; }); } else S.scaleT = 1;
    this.wait(0.5).then(() => { if (!f.dead) { f.aimT = 0; const u = G.units.find((z) => z.id === e.id); if (u) this.settleFig(f, Math.round(f.root.position.x), Math.round(f.root.position.z)); } });
    if (f.side === 'P') this.hud.live(e.id);
  }
  async boat(e) {
    const g = new THREE.Group(), b = (w, h, d, x, y, z, c, em) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, emissive: em || 0, emissiveIntensity: 2 })); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
    b(1.3, 0.4, 2.6, 0, 0, 0, 0x5a1822); b(1.1, 0.1, 2.3, 0, 0.21, 0, 0x2a2024); b(0.8, 0.45, 0.6, 0, 0.4, -0.7, 0x23262f); b(0.2, 0.12, 0.1, 0, 0.35, 1.3, 0xffffff, 0xffd080);
    const d = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }[e.side], P = [e.x + d[0] * 2.4, e.y + d[1] * 2.4]; g.rotation.y = Math.atan2(-d[0], -d[1]); this.world.root.add(g);
    this.stage.look3(e.x, e.y, {}); await this.tween(1.1, (k) => { const q = (1 - k) ** 2 * 16; g.position.set(P[0] + d[0] * q, -0.25 + Math.sin(k * 20) * 0.05, P[1] + d[1] * q); }); this.wait(9).then(() => g.removeFromParent());
  }

  // --- selection and previews ------------------------------------------------------------------
  unit(id = this.sel) { return this.G.units.find((u) => u.id === id); }
  crew() { return this.G.units.filter((u) => u.side === 'P' && !u.gone && !u.dead); }
  foes() { return this.G.units.filter((u) => u.side === 'E' && R.active(u) && this.G.seen.includes(u.id)); }
  select(id, pan) {
    const u = this.unit(id); if (!u || !R.active(u)) return;
    this.sel = id; this.mode = null; this.tgt = null; this.touchTile = null; if (this.coach) { /* the guide frames the view */ } else if (pan) this.stage.look3(u.x, u.y, {}); else this.stage.ensure(u.x, u.y, 0.7);
    for (const f of this.figs.values()) if (f.id !== id && f.ringMat) f.ringMat.opacity = 0.75;
    sfx('tap'); this.refresh();
  }
  cycle(d = 1) { const c = this.crew().filter((u) => R.active(u) && u.ap > 0), i = c.findIndex((u) => u.id === this.sel); if (c.length) this.select(c[(i + d + c.length) % c.length].id, true); }
  setMode(m) { this.mode = m; this.touchTile = null; this.tgt = m ? null : this.tgt; sfx('tap'); this.refresh(); this.preview(); }
  refresh() {
    if (this.dead) return; const G = this.G, u = this.unit(); this.clearPreview();
    if (!u || !R.active(u) || G.side !== 'P' || this.busy) { this.over.layer(0); this.over.layer(1); this.over.layer(3, G.exit); this.hud.render(); return; }
    this.reach = R.reach(G, u, u.ap, true); const snap = WEAPONS[u.w.id].modes.snap?.ap ?? 99, mv = [];
    if (!this.mode && !this.tgt) for (let i = 0; i < this.reach.cost.length; i++) if (this.reach.cost[i] > 0 && !this.reach.block[i]) mv.push([i % G.w, (i / G.w) | 0, u.ap - this.reach.cost[i] >= snap && u.w.ammo > 0 ? 1 : 2]);
    this.over.layer(0, mv);
    // Ground that enemies in view are covering, within reach of this unit.
    const th = [];
    this.watch = new Map();
    for (const e of this.foes()) {
      const calm = e.state !== 'alert', W = WEAPONS[e.w.id], ready = calm || (W.modes.snap && e.ap >= W.modes.snap.ap && !e.pinned); if (!ready) continue;
      const v = R.visionOf(G, e); for (let i = 0; i < v.length; i++) if (v[i] && G.explored[i]) { const o = this.watch.get(i); if (!o || !calm) this.watch.set(i, calm ? 2 : 1); }
    }
    if (this.threats && !this.mode) for (const [i, k] of this.watch) if (this.reach.cost[i] >= 0) th.push([i % G.w, (i / G.w) | 0, k]);
    this.over.layer(1, th); this.over.layer(3, G.exit);
    if (this.mode) this.over.layer(2, this.modeTiles().map((q) => [q.x, q.y, 2]));
    this.goalPin(); this.hud.render();
  }
  /** Show whatever the guide is pointing at. */
  drawGuide() {
    const g = this.guide, m = g?.marks.find((q) => q.main && !q.tall); this.beacon.visible = !!m; if (m) this.beacon.position.set(m.x, 0, m.y); this.trail.count = 0; if (this.coach) { this.goal = null; this.pin.visible = false; }
    if (g?.path) { const [id, x, y] = g.path, u = this.unit(id), r = R.reach(this.G, u, u.ap, true), p = R.pathTo(this.G, r, x, y) || [], M = new THREE.Matrix4(); p.slice(0, -1).forEach(([a, b], i) => { M.setPosition(a, 0.065, b); this.trail.setMatrixAt(i, M); }); this.trail.count = Math.max(0, p.length - 1); this.trail.instanceMatrix.needsUpdate = true; }
  }
  /** Bring everything the guide mentions into the part of the screen its panel doesn't cover. */
  frame(v) {
    const p = v.marks.map((q) => [q.x, q.y]); const w = this.unit(v.path?.[0] || v.who || ''); if (w) p.push([w.x, w.y]);
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), tall = innerWidth < 720, wide = (0.57 * innerWidth) / innerHeight, sx = x1 - x0, sy = y1 - y0;
    const d = Math.max(tall ? 17 : 14, Math.min(34, tall ? Math.max((sx + 1.8) / wide, (sy + 2.2) / 0.28) : Math.max((sx + 3.4) / (wide * 0.6), (sy + 3) / 0.44)));
    this.stage.look3((x0 + x1) / 2 - (tall ? 0 : (0.57 * d * 172) / innerHeight), (y0 + y1) / 2 + (tall ? 0 : 0.02 * d), { d, yaw: 0, pitch: 1.05 });
  }
  goalPin() {
    if (this.coach) return this.drawGuide(); this.beacon.visible = false; this.trail.count = 0;
    const n = this.M.next(this.G); let p = null;
    if (n.prop) p = this.G.props.find((q) => q.id === n.prop); if (n.item) { const i = this.G.items.find((q) => q.id === n.item); if (!i.carrier) p = i; } if (n.exit) { const e = this.G.exit; p = { x: e.reduce((a, q) => a + q[0], 0) / e.length, y: e.reduce((a, q) => a + q[1], 0) / e.length }; } if (n.area) p = this.G.props.find((q) => q.id === n.via);
    this.goal = p && { x: p.x, y: p.y, label: n.exit ? 'Exit' : p.name || '' }; this.pin.visible = !!p; if (p) this.pin.position.set(p.x, 1.7, p.y);
  }
  modeTiles() {
    const u = this.unit(), m = this.mode, G = this.G; if (!u || !m) return [];
    if (m.kind === 'ability') return abilityTargets(G, u);
    if (m.kind === 'gear' && m.gear === 'medkit') return G.units.filter((t) => t.side === 'P' && !t.gone && !t.machine && R.cheb(t.x, t.y, u.x, u.y) <= 1 && (t.down || t.hp < t.max)).map((t) => ({ id: t.id, x: t.x, y: t.y }));
    if (m.kind === 'gear' && m.gear === 'breach') return breachable(G, u).map((w) => ({ dir: w.d, x: w.x, y: w.y }));
    if (m.kind === 'gear' && m.gear === 'mine') { const o = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (!R.blocksMove(R.tile(G, u.x + x, u.y + y))) o.push({ x: u.x + x, y: u.y + y }); return o; }
    if (m.kind === 'use') return m.list;
    return [];
  }
  clearPreview() { this.dots.count = 0; this.cursor.visible = false; for (const s of this.shields) s.visible = false; this.over.layer(2); this.hud.path(null); this.hud.odds(null); const c = !this.busy && this.coach?.v?.cover; if (c) this.showCover(...c); }
  preview() {
    const h = this.hover, u = this.unit(), G = this.G; this.clearPreview(); if (this.busy || !u || G.side !== 'P' || !h) return;
    const { x, y } = h; if (!R.inb(G, x, y)) return;
    if (this.mode) return this.previewMode(x, y);
    const e = h.unit && this.unit(h.unit);
    if (e && e.side === 'E') { this.hud.odds({ from: u, only: e.id }); return; }
    if (this.tgt || (e && e !== u)) return;
    const c = this.reach?.cost[R.idx(G, x, y)]; if (c == null || c <= 0 || this.reach.block[R.idx(G, x, y)]) return;
    const p = R.pathTo(G, this.reach, x, y), m = new THREE.Matrix4(); let i = 0, seen = 0, sight = 0, spent = u.ap; this.dots.count = 0;
    for (const [a, b] of p) { m.setPosition(a, 0.07, b); this.dots.setMatrixAt(i, m); const w = this.watch.get(R.idx(G, a, b)); this.dots.setColorAt(i++, new THREE.Color(w === 1 ? 0xff5040 : w === 2 ? 0xffb030 : 0xffffff)); if (w === 1) seen++; if (w === 2) sight++; }
    this.dots.count = i; this.dots.instanceMatrix.needsUpdate = true; if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
    this.cursor.visible = true; this.cursor.position.set(x, 0.08, y);
    this.showCover(x, y);
    const left = u.ap - c, snap = WEAPONS[u.w.id].modes.snap?.ap;
    this.hud.path({ x, y, cost: c, left, opp: snap && u.w.ammo ? Math.floor(left / snap) : 0, seen, sight }); this.hud.odds({ from: { x, y }, u });
  }
  /** Blue panels on the sides of a square that are protected. */
  showCover(x, y) {
    const G = this.G; let k = 0; for (const d of [0, 2, 4, 6]) { const t = R.tile(G, x + R.DIRS[d][0], y + R.DIRS[d][1]); if (!t) continue; const full = R.blocksSight(t) && t.k !== 'door', low = R.isLow(t); if (!full && !low) continue; const s = this.shields[k++], hh = full ? 0.8 : 0.42; s.visible = true; s.scale.y = hh; s.position.set(x + R.DIRS[d][0] * 0.42, hh / 2 + 0.05, y + R.DIRS[d][1] * 0.42); s.rotation.y = d % 4 === 0 ? Math.PI / 2 : 0; }
  }
  previewMode(x, y) {
    const m = this.mode, u = this.unit(), G = this.G; if (m.kind === 'face') { this.cursor.visible = true; this.cursor.position.set(x, 0.08, y); return; } let tiles = [], note = '', ok = true;
    if (m.kind === 'gear' && GEAR[m.gear].throw) { const g = GEAR[m.gear]; ok = R.dist(u.x, u.y, x, y) <= g.range + 0.3 && R.clear(G, u.x, u.y, x, y) && !R.blocksSight(R.tile(G, x, y)); tiles = m.gear === 'music' ? [[x, y]] : R.blastTiles(G, x, y, g.radius); } else if (m.kind === 'fire' && m.mode === 'lob') { ok = R.dist(u.x, u.y, x, y) <= WEAPONS.kettle.range + 0.3 && R.clear(G, u.x, u.y, x, y); tiles = R.blastTiles(G, x, y, WEAPONS.kettle.blast); } else if (m.kind === 'fire' && m.mode === 'line') tiles = R.lineTiles(G, u.x, u.y, x, y, WEAPONS.hymnal.range); else { const t = this.modeTiles(); this.over.layer(2, t.map((q) => [q.x, q.y, q.x === x && q.y === y ? 1 : 2])); return; }
    this.over.layer(2, tiles.map(([a, b]) => [a, b, ok ? 1 : 3])); this.cursor.visible = true; this.cursor.position.set(x, 0.08, y);
    const hurts = m.gear === 'frag' || m.kind === 'fire', at = (q) => tiles.some(([a, b]) => a === q.x && b === q.y), pals = this.crew().filter((q) => at(q) && q !== u || (q === u && m.mode !== 'line' && at(q))), foes = this.foes().filter(at);
    note = !ok ? 'Out of range or out of sight' : pals.length && (hurts || m.gear === 'dazzler') ? `Careful: ${pals.map((q) => q.name).join(' and ')} in the area` : foes.length ? `${foes.length} in the area` : ''; this.hud.path({ x, y, note, bad: !ok || (pals.length && hurts) });
  }

  // --- actions ----------------------------------------------------------------------------------
  async do(a) {
    if (this.busy || this.ended) return false; const no = this.coach?.refuse(a); if (no) { sfx('no'); this.hud.toast(no); return false; }
    const before = a.type === 'move' ? JSON.stringify(this.G) : null, r = act(this.G, a);
    if (!r.ok) { sfx('no'); this.hud.toast(r.why); return false; }
    // A move can be undone as long as it told you nothing new.
    this.undoState = before && r.ev.every((e) => ['step', 'fog', 'door', 'face'].includes(e.t) && !(e.t === 'fog' && e.show.length)) ? before : null;
    this.mode = null; this.tgt = null; this.hover = null; this.clearPreview(); this.over.layer(0); this.over.layer(1);
    const turn = this.G.turn; await this.play(r.ev); if (this.dead || this.ended) return true;
    if (this.G.turn !== turn) { this.turnStart = JSON.stringify(this.G); this.o.autosave?.(this.G); }
    const u = this.unit(); if (!u || !R.active(u)) { const c = this.crew().find((q) => R.active(q)); if (c) this.sel = c.id; }
    if (this.G.turn !== turn && !this.coach) { const c = this.unit(); if (c) this.stage.look3(c.x, c.y, {}); }
    this.refresh(); this.o.onIdle?.(); return true;
  }
  endTurn() { return this.do({ type: 'end' }); }
  restore(json) { const r = { ...this.stage.rig }; this.unmount(); this.mount(JSON.parse(json)); this.G.ver = R.nextVer(); if (!this.coach) delete this.G.flags.coach; this.hud.crewChanged(); Object.assign(this.stage.rig, r); this.mode = this.tgt = null; this.undoState = null; if (!R.active(this.unit() || { dead: 1 })) this.sel = this.crew().find((q) => R.active(q))?.id; this.fog.now.set(this.fog.want); this.refresh(); }
  undo() { if (this.busy || !this.undoState) return; sfx('tap'); const s = this.undoState; this.restore(s); this.hud.toast('Move undone.'); }
  rewind() {
    if (this.busy || this.G.rewinds < 1) return; const n = this.G.rewinds - 1, g = JSON.parse(this.turnStart); g.rewinds = n; g.rng = (g.rng + 7919 * (n + 1)) | 0; sfx('cloak'); const j = JSON.stringify(g); this.restore(j); this.turnStart = j; this.hud.toast(`Back to the start of the turn. ${n} rewind${n === 1 ? '' : 's'} left.`);
  }
  /** One tap or click on the world. */
  tap(h) {
    if (this.busy || this.G.side !== 'P' || this.ended) return; const G = this.G, u = this.unit(), { x, y } = h; if (!R.inb(G, x, y)) return;
    if (this.coach && !this.mode) { const w = h.unit && this.unit(h.unit), no = this.coach.refuse(w && w.side === 'P' ? { type: 'select', unit: w.id } : w ? { type: 'target', unit: w.id } : { type: 'move', unit: u?.id, x, y }); if (no) { sfx('no'); this.hud.toast(no); return; } }
    const touch = this.touching, again = this.touchTile && this.touchTile[0] === x && this.touchTile[1] === y;
    if (this.mode?.kind === 'face') { this.mode = null; if (x === u.x && y === u.y) this.refresh(); else this.faceTo(h); return; }
    if (this.mode && u) {
      const m = this.mode, free = (m.kind === 'gear' && GEAR[m.gear].throw) || m.kind === 'fire';
      if (free) { if (touch && !again) { this.touchTile = [x, y]; this.hover = h; this.preview(); this.hud.confirm(() => this.tap(h)); return; } this.touchTile = null; return void this.do(m.kind === 'gear' ? { type: 'gear', unit: u.id, gear: m.gear, x, y } : { type: 'fire', unit: u.id, mode: m.mode, x, y }); }
      const t = this.modeTiles().find((q) => q.x === x && q.y === y); if (!t) { this.setMode(null); return; }
      if (m.kind === 'use') return void this.do({ type: 'use', unit: u.id, prop: t.prop });
      return void this.do(m.kind === 'gear' ? { type: 'gear', unit: u.id, gear: m.gear, at: t.id, dir: t.dir, x: t.dir != null ? undefined : x, y: t.dir != null ? undefined : y } : { type: 'ability', unit: u.id, at: t.id, prop: t.prop, dir: t.dir, x: t.id || t.prop || t.dir != null ? undefined : x, y: t.id || t.prop || t.dir != null ? undefined : y });
    }
    const w = h.unit && this.unit(h.unit);
    if (w && w.side === 'P' && R.active(w)) { this.tgt = null; return this.select(w.id); }
    if (w && w.side === 'E' && u) { this.tgt = w.id; this.touchTile = null; sfx('tap'); const f = this.figs.get(u.id); f.facePoint(w.x, w.y); this.refresh(); return; }
    if (this.tgt) { this.tgt = null; this.refresh(); return; }
    if (!u) return;
    const t = R.tile(G, x, y), p = usable(G, u).find((q) => q.x === x && q.y === y); if (p) return void this.do({ type: 'use', unit: u.id, prop: p.id });
    if (t.k === 'barrel' && WEAPONS[u.w.id].modes.snap && R.clear(G, u.x, u.y, x, y)) { if (this.barrel !== `${x},${y}`) { this.barrel = `${x},${y}`; this.hud.toast('Click the barrel again to shoot it. It will explode.'); return; } this.barrel = null; return void this.do({ type: 'fire', unit: u.id, mode: 'snap', x, y }); }
    const lock = lockedDoors(G, u).find((q) => q.x === x && q.y === y); if (lock) { this.hud.toast('Locked. Use the Force lock button. Joy and Silver can also open it with their abilities.'); return; }
    const c = this.reach?.cost[R.idx(G, x, y)]; if (c == null || c <= 0 || this.reach.block[R.idx(G, x, y)]) { if (touch) { this.hover = null; this.touchTile = null; this.clearPreview(); } return; }
    if (touch && !again) { this.touchTile = [x, y]; this.hover = h; this.preview(); this.hud.confirm(() => this.tap(h)); return; }
    this.touchTile = null; this.do({ type: 'move', unit: u.id, x, y });
  }
  faceTo(h) { const u = this.unit(); if (!u || this.busy) return; const d = R.dirTo(u.x, u.y, h.x, h.y); if (h.x !== u.x || h.y !== u.y) this.do({ type: 'face', unit: u.id, dir: d }); }
  at(px, py) {
    const g = this.stage.pick(px, py, 0); let x = Math.round(g.x), y = Math.round(g.z), best = null, bd = 1;
    // A person counts as clicked when the pointer is on their body, however far the view is zoomed out.
    const S = this.stage, mark = this.guide?.marks.find((m) => m.main && !m.tall && m.x === x && m.y === y);
    if (!mark) for (const u of this.G.units) {
      if (!R.active(u)) continue; const f = this.figs.get(u.id); if (!f?.root.visible) continue; const q = f.root.position, a = S.project(q.x, 0, q.z), b = S.project(q.x, f.h, q.z), side = S.project(q.x + 0.4, 0.6, q.z), mid = S.project(q.x, 0.6, q.z);
      const dx = b.x - a.x, dy = b.y - a.y, k = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a.x + dx * k - px, a.y + dy * k - py) / Math.max(touchy() ? 20 : 11, Math.hypot(side.x - mid.x, side.y - mid.y)); if (d < bd) { bd = d; best = u; }
    }
    if (best && !(this.mode && this.mode.kind !== 'ability')) return { x: best.x, y: best.y, unit: best.id };
    // Clicking the visible top or face of a prop should count as clicking the prop.
    for (const h of [0.9, 0.5]) { const q = this.stage.pick(px, py, h), a = Math.round(q.x), b = Math.round(q.z); if (this.G.props.some((p) => p.x === a && p.y === b)) { x = a; y = b; break; } }
    return { x, y };
  }
  bind() {
    const c = this.stage.canvas, pts = new Map(); let start = null, pinch = null; const r = this.stage.rig;
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); (this.offs ||= []).push(() => t.removeEventListener(e, f, o)); };
    on(c, 'pointerdown', (e) => { c.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.touching = e.pointerType === 'touch'; start = { x: e.clientX, y: e.clientY, b: e.button, drag: false, tx: r.tx, tz: r.tz, yaw: r.tyaw }; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), td: r.td, yaw: r.tyaw }; } });
    on(c, 'pointermove', (e) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); let q = Math.atan2(b.y - a.y, b.x - a.x) - pinch.a; q = Math.atan2(Math.sin(q), Math.cos(q)); this.zoom((pinch.td * pinch.d) / d - r.td); r.tyaw = pinch.yaw + (Math.abs(q) > 0.12 ? q : 0); if (start) start.drag = true; this.moved = (this.moved || 0) + 0.1; return; }
      if (start && pts.size === 1) { const dx = e.clientX - start.x, dy = e.clientY - start.y; if (!start.drag && Math.hypot(dx, dy) > 9) start.drag = true; if (start.drag) { if (start.b === 2) r.tyaw = start.yaw - dx * 0.006; else { const k = (r.d * 1.15) / innerHeight, co = Math.cos(r.yaw), s = Math.sin(r.yaw), mx = -dx * k, mz = (-dy * k) / Math.sin(r.pitch); r.tx = start.tx + mx * co + mz * s; r.tz = start.tz + mz * co - mx * s; } this.moved = (this.moved || 0) + 0.05; return; } }
      if (e.pointerType !== 'touch') { const h = this.at(e.clientX, e.clientY), o = this.hover; if (!o || o.x !== h.x || o.y !== h.y || o.unit !== h.unit) { this.hover = h; if (!this.busy) this.preview(); } }
    });
    const up = (e) => { const s = start; pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) start = null; if (e.type === 'pointercancel' || !s || s.drag) return; if (this.busy) { this.fast = true; return; } const h = this.at(e.clientX, e.clientY); if (s.b === 2) { if (this.mode || this.tgt) { this.setMode(null); this.tgt = null; this.refresh(); } else this.faceTo(h); } else this.tap(h); };
    on(c, 'pointerup', up); on(c, 'pointercancel', up); on(c, 'contextmenu', (e) => e.preventDefault());
    on(c, 'wheel', (e) => { e.preventDefault(); this.zoom(r.td * (e.deltaY > 0 ? 0.12 : -0.11)); this.moved = (this.moved || 0) + 0.1; }, { passive: false });
    on(c, 'pointerleave', () => { this.hover = null; if (!this.busy) this.clearPreview(); });
    on(window, 'keydown', (e) => {
      if (this.hud.blocked() || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (e.target.matches?.('input,select,textarea')) return;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { this.keys.add(k); e.preventDefault(); return; }
      if (e.repeat) return;
      if (k === 'q') this.turnCam(1); else if (k === 'e') this.turnCam(-1); else if (k === 't') this.topDown(); else if (k === 'escape') { if (this.mode || this.tgt) { this.mode = null; this.tgt = null; this.refresh(); } else this.o.onPause(); }
      if (this.busy) { if (k === ' ') { this.fast = true; e.preventDefault(); } return; }
      if (k === 'tab') { e.preventDefault(); this.cycle(e.shiftKey ? -1 : 1); } else if (k === 'z') this.undo(); else if (k === 'enter') { e.preventDefault(); this.hud.askEnd(); } else if (k === 'c') this.toggleThreats(); else this.hud.key(k);
    });
    on(window, 'keyup', (e) => this.keys.delete(e.key.toLowerCase())); on(window, 'blur', () => this.keys.clear());
  }
  unbind() { for (const f of this.offs || []) f(); }
  zoom(d) { const r = this.stage.rig; r.td = Math.max(8, Math.min(38, r.td + d)); }
  turnCam(s) { const r = this.stage.rig; r.tyaw = (Math.round(r.tyaw / (Math.PI / 4)) + s) * (Math.PI / 4); this.moved = (this.moved || 0) + 0.5; }
  topDown() { const r = this.stage.rig; r.tpitch = r.tpitch > 1.3 ? 1.05 : 1.52; sfx('tap'); }
  toggleThreats() { this.threats = !this.threats; this.hud.toast(this.threats ? 'Showing the squares enemies can see' : 'Hiding the squares enemies can see'); this.refresh(); }
}
