// The turn engine. State is plain JSON. Every action returns a list of events
// that the view plays back as animation; the engine itself never waits.
import { AP, WEAPONS, GEAR, ARMOUR, CREW, FOES, TIERS, ABILITIES } from './data.js';
import * as R from './rules.js';
import { MISSIONS } from './missions.js';
import { foePhase } from './ai.js';

const { idx, tile, unitAt, active, dist, cheb, rnd, roll } = R;

// --- setup --------------------------------------------------------------------
export function newGame({ mission, tier = 1, loadout = {}, drop = 0, guide = false, seed = (Math.random() * 2 ** 31) | 0 }) {
  const M = MISSIONS.find((m) => m.id === mission), D = TIERS[tier];
  const G = {
    mission, tier, seed, rng: seed | 0, turn: 1, side: 'P', status: 'active', ver: R.nextVer(),
    w: M.map[0].length, h: M.map.length, tiles: [], units: [], props: [], items: [], smoke: {}, smokeN: 0, mines: [],
    env: { sight: M.sight || 14 }, flags: guide ? { coach: true } : {}, alarm: !!M.hot, know: {}, seen: [], met: {}, explored: [], exit: [],
    stats: {}, objectives: [], rewinds: D.rewinds, nextId: 1, log: { downs: 0, shots: 0, hits: 0, kills: 0 }, contact: false,
  };
  const spawns = [[], []];
  M.map.forEach((row, y) => [...row].forEach((c, x) => {
    const mark = M.marks[c], def = M.legend[c] || (mark && mark.tile && M.legend[mark.tile]) || M.legend['.'];
    const t = { ...def };
    if (M.indoor?.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)) t.in = 1;
    const z = M.floors?.find(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
    if (z && t.f !== 'none') t.f = z[4];
    G.tiles.push(t);
    if (c === '1' || c === '2') spawns[c - 1].push([x, y]);
    if (c === 'e') G.exit.push([x, y]);
    if (!mark) return;
    if (mark.prop) G.props.push({ id: c, x, y, ap: AP.interact, ...mark.prop });
    if (mark.item) G.items.push({ id: c, x, y, carrier: null, ...mark.item });
    if (mark.foe && (mark.min || 0) <= tier) addFoe(G, mark.foe, x, y, mark);
  }));
  G.explored = new Array(G.w * G.h).fill(0);
  const sp = spawns[drop].length ? spawns[drop] : spawns[0];
  M.crew.forEach((id, i) => addCrew(G, id, sp[i][0], sp[i][1], M.face?.[drop] ?? 0, loadout[id] || CREW[id].kit));
  for (const o of M.objectives) if (o.optional || (o.tier || 0) <= tier) G.objectives.push({ id: o.id, status: 'open', optional: !!o.optional });
  if (M.hot) for (const u of G.units) if (u.side === 'E') u.state = 'alert';
  const ev = [];
  M.setup?.(G, api(G, ev));
  look(G, ev);
  return { G, ev };
}

function addCrew(G, id, x, y, dir, kit) {
  const C = CREW[id], A = ARMOUR[kit.armour], D = TIERS[G.tier];
  const hp = Math.round(C.hp * D.crewHp);
  const u = { id, side: 'P', kind: id, name: C.name, x, y, dir, hp, max: hp, apMax: C.ap + A.ap, ap: C.ap + A.ap, aim: C.aim, armour: A.armour, mirror: !!A.mirror, mirrorUp: !!A.mirror,
    w: { id: kit.weapon, ammo: WEAPONS[kit.weapon].mag }, gear: [...kit.gear], ability: C.ability, cd: 0, state: 'crew', opp: true, focus: 0, rx: {}, guest: !!C.guest };
  G.units.push(u);
  G.stats[id] = { shots: 0, hits: 0, kills: 0, dmg: 0, taken: 0, steps: 0 };
  return u;
}
export function addFoe(G, kind, x, y, o = {}) {
  const F = FOES[kind], D = TIERS[G.tier];
  const hp = Math.max(4, Math.round(F.hp * D.foeHp)), ap = F.ap + (F.still ? 0 : D.foeAp);
  const u = { id: `e${G.nextId++}`, side: 'E', kind, name: F.name, x, y, dir: o.dir ?? 2, hp, max: hp, ap, apMax: ap, aim: F.aim + D.foeAim, armour: F.armour,
    w: { id: F.weapon, ammo: 99 }, gear: o.gear && G.tier >= 1 ? [...o.gear] : [], role: F.role, machine: !!F.machine, still: !!F.still, shield: !!F.shield, boss: !!F.boss,
    state: o.state || 'idle', route: o.route || null, leg: 0, look: o.look || null, home: [x, y, o.dir ?? 2], rx: {}, goal: o.goal || null, hold: !!o.hold, tag: o.tag || null, focus: 0 };
  G.units.push(u);
  return u;
}

/** What mission scripts are allowed to touch. */
export function api(G, ev) {
  return {
    ev,
    radio: (who, text) => ev.push({ t: 'radio', who, text }),
    banner: (text, sub, tone) => ev.push({ t: 'banner', text, sub, tone }),
    flag: (f) => { G.flags[f] = true; },
    spawn: (kind, x, y, o) => {
      const at = nearestFree(G, x, y);
      if (!at) return null;
      const u = addFoe(G, kind, at[0], at[1], { state: 'alert', ...o });
      ev.push({ t: 'spawn', id: u.id, unit: snap(u), how: o?.how || 'walk', from: [x, y] });
      look(G, ev);
      return u;
    },
    join: (id, x, y, dir) => {
      const u = addCrew(G, id, x, y, dir, CREW[id].kit);
      ev.push({ t: 'join', id, unit: snap(u) });
      look(G, ev);
      return u;
    },
    tile: (x, y, k) => setTile(G, x, y, k, ev),
    alarm: (why) => raiseAlarm(G, ev, why),
    look: () => look(G, ev),
    env: (o) => { Object.assign(G.env, o); G.ver = R.nextVer(); ev.push({ t: 'env', env: { ...G.env } }); look(G, ev); },
    kill: (u, how) => kill(G, u, null, ev, how),
    boom: (x, y, r, dmg) => boom(G, x, y, r, dmg, null, ev),
    emit: (e) => ev.push(e),
  };
}
const snap = (u) => structuredClone(u);
export function nearestFree(G, x, y, r = 4) {
  for (let k = 0; k <= r; k++)
    for (let j = y - k; j <= y + k; j++)
      for (let i = x - k; i <= x + k; i++)
        if (cheb(i, j, x, y) === k && !R.blocksMove(tile(G, i, j)) && !unitAt(G, i, j)) return [i, j];
  return null;
}
const missionOf = (G) => MISSIONS.find((m) => m.id === G.mission);
const spend = (u, n) => { u.ap = Math.max(0, u.ap - n); };

// --- shared consequences ---------------------------------------------------------
/** Recompute what the crew sees and tell the view who appeared or vanished. Returns newly seen enemies. */
export function look(G, ev) {
  const vis = R.crewVision(G), now = [], show = [], hide = [];
  for (let i = 0; i < vis.length; i++) if (vis[i]) G.explored[i] = 1;
  for (const u of G.units) {
    if (u.side !== 'E' || u.dead || u.gone) continue;
    if (vis[idx(G, u.x, u.y)]) { now.push(u.id); if (!G.seen.includes(u.id)) show.push({ id: u.id, x: u.x, y: u.y, dir: u.dir, state: u.state }); }
    else if (G.seen.includes(u.id)) hide.push({ id: u.id, x: u.x, y: u.y });
  }
  G.seen = now;
  ev.push({ t: 'fog', vis, show, hide });
  for (const s of show) {
    const u = G.units.find((q) => q.id === s.id);
    if (!G.met[u.kind]) { G.met[u.kind] = 1; ev.push({ t: 'met', kind: u.kind, id: u.id }); }
  }
  return show;
}
function setTile(G, x, y, k, ev, how) {
  const t = tile(G, x, y);
  if (!t) return;
  const was = t.k;
  t.k = k;
  if (k === 'floor') { delete t.hp; delete t.p; t.rubble = was === 'wall' || was === 'tall' ? 2 : 1; }
  G.ver = R.nextVer();
  ev.push({ t: 'tile', x, y, k, was, how });
}
function hurtTile(G, x, y, dmg, ev, how) {
  const t = tile(G, x, y);
  if (!t) return false;
  if (t.k === 'glass') { setTile(G, x, y, 'floor', ev, 'glass'); G.flags.glass = (G.flags.glass || 0) + 1; return false; }
  if (t.k === 'barrel') { setTile(G, x, y, 'floor', ev, 'barrel'); return true; }
  if (!t.hp) return false;
  t.hp -= dmg;
  if (t.hp <= 0) { if (t.bees) G.flags.bees = true; setTile(G, x, y, 'floor', ev, how || t.k); }
  return false;
}
function openDoor(G, x, y, ev) {
  const t = tile(G, x, y);
  if (t.open) return;
  t.open = true; t.locked = false; G.ver = R.nextVer();
  ev.push({ t: 'door', x, y, open: true });
}
export function noise(G, x, y, r, ev) {
  if (r < 4) return;
  ev.push({ t: 'noise', x, y, r });
  if (G.flags.coach) return; // nobody comes running during the lesson
  for (const e of G.units) {
    if (e.side !== 'E' || !active(e) || e.state === 'alert' || dist(e.x, e.y, x, y) > r) continue;
    suspect(G, e, x, y, ev);
  }
}
function suspect(G, e, x, y, ev) {
  const was = e.state;
  e.state = 'sus'; e.goal = [x, y]; e.wait = 3;
  if (!e.still) e.dir = R.dirTo(e.x, e.y, x, y);
  if (was !== 'sus') ev.push({ t: 'sus', id: e.id, dir: e.dir, seen: G.seen.includes(e.id) });
}
export function alertFoe(G, e, ev, quiet) {
  if (e.state === 'alert') return;
  e.state = 'alert'; e.since = G.turn; e.goal = null;
  G.contact = true;
  ev.push({ t: 'alert', id: e.id, seen: G.seen.includes(e.id), quiet });
}
function raiseAlarm(G, ev, why) {
  if (G.alarm || G.flags.coach) return; // the lesson has no alarm
  G.alarm = true;
  for (const e of G.units) if (e.side === 'E' && active(e)) alertFoe(G, e, ev, true);
  ev.push({ t: 'alarm', why });
  missionOf(G).onAlarm?.(G, api(G, ev));
}
export function learn(G, u) { G.know[u.id] = { x: u.x, y: u.y, turn: G.turn }; }

/** Enemies notice Magpies in front of them. Called after anything moves. */
export function detect(G, ev) {
  let fresh = 0;
  for (const e of G.units) {
    if (e.side !== 'E' || !active(e)) continue;
    for (const p of G.units) {
      if (p.side !== 'P' || !active(p) || !R.canSpot(G, e, p)) continue;
      if (e.state === 'alert') { learn(G, p); continue; }
      if (e.still) { alertFoe(G, e, ev); learn(G, p); fresh++; continue; }
      e.dir = R.dirTo(e.x, e.y, p.x, p.y);
      ev.push({ t: 'face', id: e.id, dir: e.dir });
      alertFoe(G, e, ev); learn(G, p); fresh++;
      break;
    }
  }
  return fresh;
}

export function hurt(G, u, dmg, src, ev, how) {
  if (u.dead || u.gone || u.down) return;
  if (u.mirrorUp && dmg > 0) { u.mirrorUp = false; ev.push({ t: 'mirror', id: u.id }); return; }
  if (u.visitor && G.side === 'E') dmg = Math.min(dmg, Math.max(1, u.hp - 5)); // the lesson needs him alive for the next step
  u.hp -= dmg;
  if (src && G.stats[src.id]) G.stats[src.id].dmg += dmg;
  if (G.stats[u.id]) G.stats[u.id].taken += dmg;
  ev.push({ t: 'hurt', id: u.id, dmg, hp: Math.max(0, u.hp), max: u.max, how });
  if (u.hp <= 0) kill(G, u, src, ev, how);
  else if (u.side === 'E' && u.state !== 'alert') { alertFoe(G, u, ev); if (src && src.side === 'P' && !src.cloak) learn(G, src); }
}
function kill(G, u, src, ev, how) {
  u.hp = 0;
  dropItems(G, u, ev);
  if (u.side === 'P' && how !== 'fall') {
    u.down = true; u.bleed = 4; u.ap = 0; u.cloak = false; G.log.downs++;
    ev.push({ t: 'down', id: u.id, x: u.x, y: u.y });
  } else {
    if (u.side === 'P') { u.gone = true; G.log.downs++; } else { u.dead = true; u.deadTurn = G.turn; }
    if (src && G.stats[src.id]) { G.stats[src.id].kills++; G.log.kills++; }
    ev.push({ t: 'die', id: u.id, how, by: src?.id, x: u.x, y: u.y });
    missionOf(G).onDeath?.(G, api(G, ev), u, how);
  }
  delete G.know[u.id];
}
function dropItems(G, u, ev) {
  for (const it of G.items) if (it.carrier === u.id) { it.carrier = null; it.x = u.x; it.y = u.y; ev.push({ t: 'drop', id: it.id, x: u.x, y: u.y }); }
}
function push(G, u, fx, fy, src, ev) {
  if (u.still || u.boss || u.dead || u.down || u.kind === 'ox') return;
  const dx = Math.sign(Math.round((u.x - fx) / Math.max(1, dist(u.x, u.y, fx, fy)))), dy = Math.sign(Math.round((u.y - fy) / Math.max(1, dist(u.x, u.y, fx, fy))));
  const nx = u.x + dx, ny = u.y + dy, t = tile(G, nx, ny);
  if (!t || t.k === 'void' || t.k === 'water') {
    u.x = nx; u.y = ny;
    ev.push({ t: 'push', id: u.id, x: nx, y: ny, fall: true });
    G.flags.thrown = (G.flags.thrown || 0) + 1;
    kill(G, u, src, ev, 'fall');
  } else if (!R.blocksMove(t) && !unitAt(G, nx, ny)) {
    u.x = nx; u.y = ny;
    ev.push({ t: 'push', id: u.id, x: nx, y: ny });
  }
}

export function boom(G, x, y, r, dmg, src, ev, opts = {}) {
  const q = [[x, y, r, dmg]];
  while (q.length) {
    const [bx, by, br, bd] = q.shift();
    const area = R.blastTiles(G, bx, by, br).filter(([i, j]) => !opts.spare || !opts.spare(i, j) || bx !== x || by !== y);
    ev.push({ t: 'boom', x: bx, y: by, r: br });
    const hitUnits = [];
    for (const [i, j] of area) {
      const u = G.units.find((o) => o.x === i && o.y === j && active(o));
      if (u) hitUnits.push(u);
      if (hurtTile(G, i, j, 14, ev, 'boom')) q.push([i, j, 1.9, [8, 12]]);
      for (const p of G.props) if (p.x === i && p.y === j && p.hp && !p.done) hurtProp(G, p, 8, ev);
    }
    for (const u of hitUnits) {
      const near = dist(u.x, u.y, bx, by) <= 1.1;
      const d = Math.round(roll(G, bd[0], bd[1]) * (near ? 1 : 0.65));
      hurt(G, u, Math.max(1, d - Math.floor(u.armour / 2)), src, ev, 'boom');
      if (active(u)) push(G, u, bx, by, src, ev);
    }
    noise(G, bx, by, 16, ev);
  }
  look(G, ev);
}
export function hurtProp(G, p, dmg, ev) {
  p.hp = Math.max(0, p.hp - dmg);
  ev.push({ t: 'prop', id: p.id, hp: p.hp, max: p.hpMax, dmg });
  if (p.hp === 0 && !p.broken) { p.broken = true; missionOf(G).onBreak?.(G, api(G, ev), p); }
}

// --- opportunity fire ---------------------------------------------------------------
/** Everyone on the other side with AP in hand gets a chance to shoot at a mover. */
function react(G, m, ev) {
  let hit = false;
  for (const w of G.units) {
    if (w.side === m.side || !active(w) || !active(m) || w.pinned || m.cloak) continue;
    if (w.side === 'E' ? w.state !== 'alert' : !w.opp || (m.state !== 'alert')) continue;
    const W = WEAPONS[w.w.id], mode = W.modes.snap;
    if (!mode || w.ap < mode.ap || w.w.ammo < 1) continue;
    if ((w.rx[m.id] ?? -9) > G.steps - 3) continue;
    if (!R.canSee(G, w, m.x, m.y)) continue;
    const o = R.shotOdds(G, w, m, 'snap', w, { reaction: true });
    if (!o || o.pct < (w.side === 'P' ? 35 : 28)) continue;
    w.rx[m.id] = G.steps;
    ev.push({ t: 'opp', id: w.id, at: m.id, pct: o.pct });
    fire(G, w, m, 'snap', ev, { reaction: true });
    hit = true;
  }
  return hit;
}

// --- firing ----------------------------------------------------------------------------
function trace(G, a, tx, ty) {
  // A miss carries on past the target and hits whatever is behind it.
  const an = Math.atan2(ty - a.y, tx - a.x) + (rnd(G) < 0.5 ? -1 : 1) * (0.06 + rnd(G) * 0.12);
  let x = a.x, y = a.y;
  for (let s = 0.5; s < 22; s += 0.25) {
    x = a.x + Math.cos(an) * s; y = a.y + Math.sin(an) * s;
    const i = Math.round(x), j = Math.round(y), t = tile(G, i, j);
    if (!t || (i === a.x && j === a.y)) { if (!t) break; continue; }
    if (t.k === 'glass' || t.k === 'barrel' || R.blocksSight(t)) return { x, y, tx: i, ty: j };
  }
  return { x, y };
}
export function fire(G, a, tgt, mode, ev, opts = {}) {
  const W = WEAPONS[a.w.id], m = W.modes[mode], st = G.stats[a.id];
  const o = R.shotOdds(G, a, tgt, mode, a, opts);
  spend(a, m.ap);
  a.w.ammo -= m.shots || 1;
  if (!a.still) a.dir = R.dirTo(a.x, a.y, tgt.x, tgt.y);
  uncloak(a, ev);
  const rounds = [];
  let killed = false;
  const shots = Math.min(m.shots || 1, a.w.ammo + (m.shots || 1));
  // Clear any glass in the way first so the shot itself is honest.
  for (const [i, j] of R.lineTiles(G, a.x, a.y, tgt.x, tgt.y, dist(a.x, a.y, tgt.x, tgt.y) - 0.3)) if (tile(G, i, j).k === 'glass') hurtTile(G, i, j, 1, ev);
  let total = 0, anyHit = false;
  for (let s = 0; s < shots && !killed; s++) {
    const hit = rnd(G) * 100 < o.pct;
    if (hit) {
      const d = R.finalDmg(roll(G, W.dmg[0], W.dmg[1]), a, tgt, o, W);
      total += d; anyHit = true;
      killed = total >= tgt.hp && !tgt.mirrorUp;
      rounds.push({ hit: true, dmg: d });
    } else { const e = trace(G, a, tgt.x, tgt.y); rounds.push({ hit: false, ex: e.x, ey: e.y, tx: e.tx, ty: e.ty }); }
  }
  ev.push({ t: 'shot', id: a.id, at: tgt.id, x: tgt.x, y: tgt.y, mode, weapon: a.w.id, rounds, pct: o.pct, reaction: !!opts.reaction, dir: a.dir, ap: a.ap, ammo: a.w.ammo, killed,
    flank: o.flank || o.unaware });
  if (st) { st.shots += rounds.length; st.hits += rounds.filter((r) => r.hit).length; }
  for (const r of rounds) if (r.hit) hurt(G, tgt, r.dmg, a, ev, 'shot');
  if (anyHit) a.focus = 0; else if (o.pct >= 45) a.focus = Math.min(30, a.focus + 10);
  a.steady = false;
  if (anyHit && W.push && active(tgt)) push(G, tgt, a.x, a.y, a, ev);
  if (m.shots && active(tgt) && !tgt.pinned) { tgt.pinned = true; ev.push({ t: 'pin', id: tgt.id }); }
  if (anyHit && W.chain) arc(G, a, tgt, W, ev);
  if (tgt.side === 'E' && active(tgt) && tgt.state !== 'alert') { alertFoe(G, tgt, ev); }
  let ex = false;
  for (const r of rounds) if (!r.hit && r.tx != null) {
    if (tile(G, r.tx, r.ty).k === 'barrel') { hurtTile(G, r.tx, r.ty, 1, ev); boom(G, r.tx, r.ty, 1.9, [8, 12], a, ev); ex = true; } else hurtTile(G, r.tx, r.ty, 5, ev);
  }
  if (a.side === 'P' && tgt.side === 'E') G.contact = true;
  noise(G, a.x, a.y, W.noise, ev);
  if (!ex) look(G, ev);
}
function arc(G, a, first, W, ev) {
  const hitIds = [first.id];
  let from = first;
  for (let k = 0; k < W.chain; k++) {
    const n = G.units.filter((u) => u.side !== a.side && active(u) && !hitIds.includes(u.id) && dist(u.x, u.y, from.x, from.y) <= 3.3 && R.clear(G, from.x, from.y, u.x, u.y))
      .sort((p, q) => dist(p.x, p.y, from.x, from.y) - dist(q.x, q.y, from.x, from.y))[0];
    if (!n) break;
    ev.push({ t: 'arc', from: [from.x, from.y], to: [n.x, n.y], id: n.id });
    hurt(G, n, Math.max(1, Math.round(roll(G, W.dmg[0], W.dmg[1]) * (n.machine ? 1.4 : 0.7))), a, ev, 'arc');
    hitIds.push(n.id); from = n;
  }
}
function uncloak(u, ev) { if (u.cloak) { u.cloak = false; ev.push({ t: 'cloak', id: u.id, on: false }); } }

// --- actions -----------------------------------------------------------------------------
export function moveUnit(G, u, path, ev, o = {}) {
  let moved = 0;
  for (const [x, y] of path) {
    const t = tile(G, x, y), diag = x !== u.x && y !== u.y;
    if (R.blocksMove(t)) break;
    const door = t.k === 'door' && !t.open;
    const c = (diag ? AP.diag : AP.move) + (door ? AP.door : 0);
    if (u.ap < c) break;
    const inTheWay = unitAt(G, x, y);
    if (inTheWay && (inTheWay.side !== u.side && !inTheWay.down)) { ev.push({ t: 'bump', id: u.id, x, y }); look(G, ev); break; }
    u.dir = R.dirTo(u.x, u.y, x, y);
    if (door) {
      openDoor(G, x, y, ev);
      const f = look(G, ev);
      if (u.side === 'P' && f.length) { spend(u, AP.door); ev.push({ t: 'face', id: u.id, dir: u.dir }); detect(G, ev); break; }
    }
    G.steps = (G.steps || 0) + 1;
    u.x = x; u.y = y; spend(u, c); moved++;
    if (G.stats[u.id]) G.stats[u.id].steps++;
    const seen = u.side === 'P' || R.crewVision(G)[idx(G, x, y)] === 1;
    ev.push({ t: 'step', id: u.id, x, y, dir: u.dir, ap: u.ap, seen });
    if (u.side === 'P') pickups(G, u, ev);
    const fresh = look(G, ev);
    if (u.side === 'E') stepMines(G, u, ev);
    if (!active(u)) break;
    const noticed = detect(G, ev);
    const shot = react(G, u, ev);
    if (!active(u) || u.x !== x || u.y !== y) break;
    if (u.side === 'P' && (fresh.length || shot || noticed)) { if (moved < path.length) ev.push({ t: 'halt', id: u.id, why: shot ? 'fire' : noticed ? 'spotted' : 'contact' }); break; }
    if (o.stop && o.stop(noticed, shot)) break;
  }
  return moved;
}
function pickups(G, u, ev) {
  if (u.down) return;
  for (const it of G.items) if (!it.carrier && !it.taken && it.x === u.x && it.y === u.y) {
    if (it.shiny) it.taken = true; else it.carrier = u.id;
    if (it.flag) G.flags[it.flag] = true;
    ev.push({ t: 'pick', id: it.id, by: u.id, name: it.name, shiny: it.shiny });
    missionOf(G).onPick?.(G, api(G, ev), it, u);
  }
}
function stepMines(G, u, ev) {
  const m = G.mines.find((q) => cheb(q.x, q.y, u.x, u.y) <= 1 && R.clear(G, q.x, q.y, u.x, u.y));
  if (!m) return;
  G.mines = G.mines.filter((q) => q !== m);
  ev.push({ t: 'mine', x: m.x, y: m.y, go: true });
  for (const e of G.units) if (active(e) && e.side === 'E' && dist(e.x, e.y, m.x, m.y) <= 1.9) {
    hurt(G, e, roll(G, 9, 13) + (e.machine ? 5 : 0), G.units.find((q) => q.id === m.by), ev, 'arc');
    if (active(e)) { e.pinned = true; e.ap = Math.max(0, e.ap - 6); ev.push({ t: 'pin', id: e.id }); }
  }
  noise(G, m.x, m.y, 9, ev);
}

/** Props this unit could use right now, near or (for Silver) remotely. */
export function usable(G, u) {
  return G.props.filter((p) => !p.done && !p.off && p.verb && cheb(u.x, u.y, p.x, p.y) <= 1 && (!p.needs || G.flags[p.needs]) && (!p.only || p.only(G)));
}
const adjacentWalls = (G, u) => [0, 2, 4, 6].map((d) => ({ d, x: u.x + R.DIRS[d][0], y: u.y + R.DIRS[d][1] }))
  .filter(({ x, y }) => { const t = tile(G, x, y); return t && ((['wall', 'tall', 'glass', 'low'].includes(t.k) && (t.hp || t.k === 'glass')) || (t.k === 'door' && !t.open)); });
/** Locked doors next to a unit. Anyone can force one, slowly and loudly. */
export const lockedDoors = (G, u) => [0, 2, 4, 6].map((d) => ({ x: u.x + R.DIRS[d][0], y: u.y + R.DIRS[d][1] })).filter(({ x, y }) => { const t = tile(G, x, y); return t?.k === 'door' && t.locked; });
export const breachable = adjacentWalls;
export const canTakedown = (u, t) => t.side === 'E' && !t.machine && !t.boss && t.state !== 'alert' && cheb(u.x, u.y, t.x, t.y) === 1;

const fail = (why) => ({ ok: false, why, ev: [] });
/** The single entry point for player input. */
export function act(G, A) {
  if (G.status !== 'active') return fail('The mission is over.');
  if (A.type === 'end') return endTurn(G);
  if (A.type === 'leave') return leave(G);
  const u = G.units.find((q) => q.id === A.unit);
  if (!u || !active(u) || u.side !== G.side) return fail('They can’t act right now.');
  const ev = [];
  const need = (n) => (u.ap < n ? fail(`Needs ${n} AP. ${u.name} has ${u.ap}.`) : null);
  let e;
  switch (A.type) {
    case 'move': {
      const r = R.reach(G, u, u.ap, true), p = R.pathTo(G, r, A.x, A.y);
      if (!p || !p.length || (r.block[idx(G, A.x, A.y)])) return fail('Can’t get there this turn.');
      moveUnit(G, u, p, ev);
      break;
    }
    case 'face': {
      if (A.dir === u.dir) return fail('Already facing that way.');
      if ((e = need(AP.face))) return e;
      spend(u, AP.face); u.dir = A.dir; ev.push({ t: 'face', id: u.id, dir: u.dir, ap: u.ap }); look(G, ev); detect(G, ev);
      break;
    }
    case 'fire': {
      const W = WEAPONS[u.w.id], m = W.modes[A.mode];
      if (!m) return fail('This weapon can’t do that.');
      if ((e = need(m.ap))) return e;
      if (u.w.ammo < (m.shots || 1)) return fail('Needs a reload.');
      if (A.mode === 'lob' || A.mode === 'line') return special(G, u, A, W, m, ev);
      const t = G.units.find((q) => q.id === A.at);
      if (t && active(t) && G.seen.includes(t.id)) {
        if (!R.shotOdds(G, u, t, A.mode)) return fail('No line of fire.');
        fire(G, u, t, A.mode, ev);
      } else if (A.x != null && tile(G, A.x, A.y)?.k === 'barrel') {
        if (!R.clear(G, u.x, u.y, A.x, A.y)) return fail('No line of fire.');
        spend(u, m.ap); u.w.ammo -= m.shots || 1; u.dir = R.dirTo(u.x, u.y, A.x, A.y); uncloak(u, ev);
        ev.push({ t: 'shot', id: u.id, x: A.x, y: A.y, mode: A.mode, weapon: u.w.id, rounds: [{ hit: true, dmg: 0 }], dir: u.dir, ap: u.ap, ammo: u.w.ammo });
        hurtTile(G, A.x, A.y, 1, ev); boom(G, A.x, A.y, 1.9, [8, 12], u, ev);
      } else return fail('Nothing to shoot there.');
      break;
    }
    case 'melee': {
      const t = G.units.find((q) => q.id === A.at);
      if (!t || !active(t) || cheb(u.x, u.y, t.x, t.y) > 1) return fail('Too far away.');
      if (u.guest) return fail('Dr Vale does botany, not violence.');
      if ((e = need(AP.melee))) return e;
      spend(u, AP.melee); u.dir = R.dirTo(u.x, u.y, t.x, t.y);
      const silent = canTakedown(u, t);
      ev.push({ t: 'melee', id: u.id, at: t.id, dir: u.dir, ap: u.ap, silent });
      uncloak(u, ev);
      if (silent) { G.stats[u.id].dmg += t.hp; kill(G, t, u, ev, 'takedown'); G.flags.takedowns = (G.flags.takedowns || 0) + 1; } else hurt(G, t, Math.max(1, roll(G, 6, 9) - Math.floor(t.armour / 2)), u, ev, 'melee');
      look(G, ev); detect(G, ev);
      break;
    }
    case 'reload': {
      const W = WEAPONS[u.w.id];
      if (!W.mag || u.w.ammo >= W.mag) return fail('Already full.');
      if ((e = need(AP.reload))) return e;
      spend(u, AP.reload); u.w.ammo = W.mag; ev.push({ t: 'reload', id: u.id, ap: u.ap, ammo: u.w.ammo });
      break;
    }
    case 'use': {
      const p = usable(G, u).find((q) => q.id === A.prop);
      if (!p) return fail('Can’t reach that.');
      if ((e = need(p.ap))) return e;
      spend(u, p.ap); useProp(G, u, p, ev);
      break;
    }
    case 'force': {
      const d = lockedDoors(G, u).find((q) => q.x === A.x && q.y === A.y);
      if (!d) return fail('No lock there.');
      if ((e = need(AP.force))) return e;
      spend(u, AP.force); u.dir = R.dirTo(u.x, u.y, d.x, d.y);
      ev.push({ t: 'force', id: u.id, dir: u.dir, ap: u.ap }); openDoor(G, d.x, d.y, ev); noise(G, d.x, d.y, 7, ev); look(G, ev); detect(G, ev);
      break;
    }
    case 'gear': { const r = useGear(G, u, A, ev, need); if (r) return r; break; }
    case 'ability': { const r = useAbility(G, u, A, ev, need); if (r) return r; break; }
    case 'opp': u.opp = !u.opp; ev.push({ t: 'oppset', id: u.id, on: u.opp }); break;
    default: return fail('Unknown action.');
  }
  settle(G, ev);
  return { ok: true, ev };
}
function useProp(G, u, p, ev) {
  p.done = !p.repeat;
  u.dir = R.dirTo(u.x, u.y, p.x, p.y);
  if (p.flag) G.flags[p.flag] = true;
  ev.push({ t: 'use', id: u.id, prop: p.id, name: p.name, ap: u.ap, dir: u.dir });
  if (p.unlock) for (const [x, y] of p.unlock) openDoor(G, x, y, ev);
  missionOf(G).onUse?.(G, api(G, ev), p, u);
  look(G, ev);
}
function special(G, u, A, W, m, ev) {
  const d = dist(u.x, u.y, A.x, A.y);
  if (A.x === u.x && A.y === u.y) return fail('Not at your own feet.');
  if (A.mode === 'lob') {
    if (d > W.range + 0.3) return fail('Out of range.');
    if (!R.clear(G, u.x, u.y, A.x, A.y)) return fail('Can’t see that spot.');
  }
  spend(u, m.ap); u.w.ammo--; u.dir = R.dirTo(u.x, u.y, A.x, A.y); uncloak(u, ev);
  const st = G.stats[u.id]; st.shots++; st.hits++;
  if (A.mode === 'lob') {
    ev.push({ t: 'throw', id: u.id, x: A.x, y: A.y, gear: 'shell', dir: u.dir, ap: u.ap, ammo: u.w.ammo });
    boom(G, A.x, A.y, W.blast, W.dmg, u, ev);
  } else {
    const line = R.lineTiles(G, u.x, u.y, A.x, A.y, W.range), end = line[line.length - 1] || [A.x, A.y];
    ev.push({ t: 'beam', id: u.id, x: end[0], y: end[1], dir: u.dir, ap: u.ap, ammo: u.w.ammo });
    for (const [x, y] of line) {
      if (hurtTile(G, x, y, 40, ev, 'cut')) boom(G, x, y, 1.9, [8, 12], u, ev);
      const t = G.units.find((q) => q.x === x && q.y === y && active(q));
      if (t) hurt(G, t, R.finalDmg(roll(G, W.dmg[0], W.dmg[1]), u, t, { flank: false, unaware: false }, { id: 'hymnal' }), u, ev, 'beam');
    }
    noise(G, u.x, u.y, W.noise, ev);
    look(G, ev);
  }
  detect(G, ev); settle(G, ev);
  return { ok: true, ev };
}
function useGear(G, u, A, ev, need) {
  const i = u.gear.indexOf(A.gear), g = GEAR[A.gear];
  if (i < 0) return fail('None left.');
  const done = () => { u.gear.splice(i, 1); };
  let e;
  if (g.throw) {
    if ((e = need(AP.throw))) return e;
    if (dist(u.x, u.y, A.x, A.y) > g.range + 0.3) return fail('Out of range.');
    if (!R.clear(G, u.x, u.y, A.x, A.y)) return fail('Can’t see that spot.');
    if (R.blocksSight(tile(G, A.x, A.y))) return fail('Pick an open tile.');
    throwGear(G, u, A.gear, A.x, A.y, ev); done();
  } else if (A.gear === 'medkit') {
    const t = G.units.find((q) => q.id === (A.at || u.id));
    if (!t || t.side !== 'P' || t.gone || cheb(u.x, u.y, t.x, t.y) > 1) return fail('Too far away.');
    if (!t.down && t.hp >= t.max) return fail(`${t.name} is fine.`);
    if ((e = need(AP.heal))) return e;
    spend(u, AP.heal); done();
    const was = t.down;
    t.down = false; t.hp = Math.min(t.max, was ? 12 : t.hp + 14);
    ev.push({ t: 'heal', id: t.id, by: u.id, hp: t.hp, max: t.max, up: was, ap: u.ap }); look(G, ev);
  } else if (A.gear === 'breach') {
    const w = adjacentWalls(G, u).find((q) => q.d === A.dir);
    if (!w) return fail('Stand next to a wall you can break.');
    if ((e = need(AP.breach))) return e;
    spend(u, AP.breach); done(); u.dir = A.dir;
    const [dx, dy] = R.DIRS[A.dir];
    ev.push({ t: 'breach', id: u.id, x: w.x, y: w.y, dir: A.dir, ap: u.ap });
    const side = [[0, 0], [dy, dx], [-dy, -dx]];
    ev.push({ t: 'boom', x: w.x, y: w.y, r: 1.6 });
    for (const [sx, sy] of side) smash(G, w.x + sx, w.y + sy, ev);
    for (let k = 1; k <= 2; k++) for (const [sx, sy] of side) {
      const t = unitAt(G, w.x + dx * k + sx, w.y + dy * k + sy);
      if (t && active(t) && (k === 1 || R.clear(G, w.x, w.y, t.x, t.y))) { hurt(G, t, roll(G, 7, 11), u, ev, 'boom'); if (active(t)) { t.pinned = true; ev.push({ t: 'pin', id: t.id }); } }
    }
    noise(G, w.x, w.y, 16, ev); look(G, ev);
  } else if (A.gear === 'mine') {
    if ((e = need(AP.mine))) return e;
    const x = A.x ?? u.x, y = A.y ?? u.y;
    if (cheb(u.x, u.y, x, y) > 1 || R.blocksMove(tile(G, x, y))) return fail('Place it next to you.');
    if (G.mines.some((q) => q.x === x && q.y === y)) return fail('There’s one there already.');
    spend(u, AP.mine); done(); G.mines.push({ x, y, by: u.id }); ev.push({ t: 'mine', x, y, id: u.id, ap: u.ap });
  }
  detect(G, ev);
  return null;
}
function smash(G, x, y, ev) {
  const t = tile(G, x, y);
  if (!t) return;
  if (t.k === 'door') { t.locked = false; setTile(G, x, y, 'floor', ev, 'door'); } else if (t.k === 'barrel') { hurtTile(G, x, y, 1, ev); boom(G, x, y, 1.9, [8, 12], null, ev); } else if (t.hp || t.k === 'glass') { if (t.k !== 'glass') t.hp = 0.1; hurtTile(G, x, y, 99, ev, t.k); }
}
export function throwGear(G, u, gear, x, y, ev) {
  const g = GEAR[gear];
  spend(u, AP.throw); u.dir = R.dirTo(u.x, u.y, x, y); uncloak(u, ev);
  ev.push({ t: 'throw', id: u.id, x, y, gear, dir: u.dir, ap: u.ap, seen: G.seen.includes(u.id) || u.side === 'P' });
  if (gear === 'frag') boom(G, x, y, g.radius, g.dmg, u, ev);
  if (gear === 'smoke') {
    const tiles = R.blastTiles(G, x, y, g.radius);
    for (const [i, j] of tiles) if (!R.blocksSight(tile(G, i, j))) G.smoke[idx(G, i, j)] = G.turn + 2;
    G.smokeN = Object.keys(G.smoke).length; G.ver = R.nextVer();
    ev.push({ t: 'smoke', x, y, tiles }); look(G, ev);
  }
  if (gear === 'dazzler') {
    ev.push({ t: 'flash', x, y, r: g.radius });
    for (const t of G.units) if (active(t) && dist(t.x, t.y, x, y) <= g.radius && R.clear(G, x, y, t.x, t.y)) {
      t.pinned = true; t.dazed = 2; t.ap = Math.max(0, t.ap - 6); ev.push({ t: 'pin', id: t.id, dazed: true });
    }
    noise(G, x, y, 8, ev);
  }
  if (gear === 'music') {
    ev.push({ t: 'music', x, y });
    for (const e of G.units) if (e.side === 'E' && active(e) && !e.still && e.state !== 'alert' && dist(e.x, e.y, x, y) <= 10) suspect(G, e, x, y, ev);
  }
}
/** What an ability could be used on, for highlighting. */
export function abilityTargets(G, u) {
  const A = ABILITIES[u.ability];
  if (!A) return [];
  if (A.target === 'self') return [{ id: u.id, x: u.x, y: u.y }];
  if (A.target === 'ally') return G.units.filter((t) => t.side === 'P' && active(t) && t !== u && dist(t.x, t.y, u.x, u.y) <= A.range).map((t) => ({ id: t.id, x: t.x, y: t.y }));
  if (A.target === 'wall') return adjacentWalls(G, u).map((w) => ({ dir: w.d, x: w.x, y: w.y }));
  const out = G.units.filter((t) => t.side === 'E' && t.machine && !t.boss && active(t) && G.seen.includes(t.id) && dist(t.x, t.y, u.x, u.y) <= A.range && R.clear(G, u.x, u.y, t.x, t.y)).map((t) => ({ id: t.id, x: t.x, y: t.y }));
  for (const p of G.props) if (p.hackable && !p.done && !p.off && (!p.needs || G.flags[p.needs]) && (!p.only || p.only(G)) && dist(p.x, p.y, u.x, u.y) <= A.range && G.explored[idx(G, p.x, p.y)]) out.push({ prop: p.id, x: p.x, y: p.y });
  G.tiles.forEach((t, i) => { const x = i % G.w, y = (i / G.w) | 0; if (t.k === 'door' && t.locked && G.explored[i] && dist(x, y, u.x, u.y) <= A.range) out.push({ door: 1, x, y }); });
  return out;
}
function useAbility(G, u, A, ev, need) {
  const B = ABILITIES[u.ability];
  if (!B) return fail('No ability.');
  if (u.cd > 0) return fail(`Ready in ${u.cd} turn${u.cd > 1 ? 's' : ''}.`);
  let e = need(B.ap);
  if (e) return e;
  const t = abilityTargets(G, u).find((q) => (A.at ? q.id === A.at : A.prop ? q.prop === A.prop : A.dir != null ? q.dir === A.dir : A.x != null ? q.x === A.x && q.y === A.y : B.target === 'self'));
  if (!t) return fail('No valid target.');
  spend(u, B.ap); u.cd = B.cd;
  ev.push({ t: 'ability', id: u.id, ability: u.ability, at: t.id, x: t.x, y: t.y, ap: u.ap });
  if (u.ability === 'rally') { const q = G.units.find((z) => z.id === t.id); q.ap += 8; ev.push({ t: 'ap', id: q.id, ap: q.ap, plus: 8 }); }
  if (u.ability === 'vanish') { u.cloak = true; ev.push({ t: 'cloak', id: u.id, on: true }); delete G.know[u.id]; }
  if (u.ability === 'breath') u.steady = true;
  if (u.ability === 'kick') {
    u.dir = t.dir; smash(G, t.x, t.y, ev);
    const b = unitAt(G, t.x + R.DIRS[t.dir][0], t.y + R.DIRS[t.dir][1]);
    if (b && b.side === 'E' && active(b)) { hurt(G, b, roll(G, 6, 9), u, ev, 'melee'); if (active(b)) push(G, b, u.x, u.y, u, ev); }
    noise(G, t.x, t.y, 10, ev); look(G, ev);
  }
  if (u.ability === 'hack') {
    if (t.id) {
      const m = G.units.find((q) => q.id === t.id);
      Object.assign(m, { side: 'P', state: 'crew', turned: 3, opp: true, ability: null, cd: 0, gear: [], ap: 0, rx: {}, cloak: false });
      G.stats[m.id] = { shots: 0, hits: 0, kills: 0, dmg: 0, taken: 0, steps: 0 };
      ev.push({ t: 'turned', id: m.id, side: 'P' }); look(G, ev);
    } else if (t.prop) useProp(G, u, G.props.find((q) => q.id === t.prop), ev);
    else { openDoor(G, t.x, t.y, ev); look(G, ev); }
  }
  detect(G, ev);
  return null;
}

// --- turn flow ---------------------------------------------------------------------------------
function endTurn(G) {
  const ev = [], M = missionOf(G);
  shutDoors(G, ev);
  G.side = 'E';
  ev.push({ t: 'turn', side: 'E', turn: G.turn });
  const a = api(G, ev);
  M.onFoeTurn?.(G, a);
  settle(G, ev);
  for (const e of G.units) if (e.side === 'E' && active(e)) {
    e.ap = e.apMax - (e.pinned ? 4 : 0) - (e.dazed ? 4 : 0); if (e.pinned) { e.pinned = false; ev.push({ t: 'unpin', id: e.id }); }
    e.rx = {};
  }
  if (G.status === 'active') foePhase(G, ev, () => settle(G, ev));
  for (const e of G.units) if (e.dazed) e.dazed--;
  if (G.status === 'active' && !G.alarm && G.units.some((e) => e.side === 'E' && active(e) && e.state === 'alert')) raiseAlarm(G, ev, 'radio');
  if (G.status === 'active') beginCrew(G, ev);
  settle(G, ev);
  return { ok: true, ev };
}
function beginCrew(G, ev) {
  shutDoors(G, ev);
  G.turn++; G.side = 'P';
  for (const u of G.units) {
    if (u.side !== 'P' || u.gone || u.dead) continue;
    if (u.down) { u.bleed--; if (u.bleed <= 0) { u.gone = true; ev.push({ t: 'lost', id: u.id }); } else ev.push({ t: 'bleed', id: u.id, n: u.bleed }); continue; }
    if (u.turned && --u.turned === 0) { Object.assign(u, { side: 'E', state: 'alert', ap: 0 }); delete u.turned; ev.push({ t: 'turned', id: u.id, side: 'E' }); continue; }
    u.ap = u.apMax - (u.pinned ? 4 : 0); u.rx = {};
    if (u.pinned) { u.pinned = false; ev.push({ t: 'unpin', id: u.id }); }
    if (u.cd) u.cd--;
    if (u.mirror) u.mirrorUp = true;
    if (u.cloak) { u.cloak = false; ev.push({ t: 'cloak', id: u.id, on: false }); }
  }
  let puff = false;
  for (const k of Object.keys(G.smoke)) if (G.smoke[k] <= G.turn - 1) { delete G.smoke[k]; puff = true; }
  G.smokeN = Object.keys(G.smoke).length;
  if (puff) { G.ver = R.nextVer(); ev.push({ t: 'smokeclear', left: Object.keys(G.smoke).map(Number) }); }
  ev.push({ t: 'turn', side: 'P', turn: G.turn });
  missionOf(G).onCrewTurn?.(G, api(G, ev));
  look(G, ev);
}
function shutDoors(G, ev) {
  G.tiles.forEach((t, i) => {
    if (t.k !== 'door' || !t.open) return;
    const x = i % G.w, y = (i / G.w) | 0;
    if (G.units.some((u) => u.x === x && u.y === y && !u.gone && !u.dead)) return;
    t.open = false; G.ver = R.nextVer(); ev.push({ t: 'door', x, y, open: false });
  });
}
export const inExit = (G, u) => G.exit.some(([x, y]) => x === u.x && y === u.y);
export const requiredDone = (G) => { const M = missionOf(G); return G.objectives.every((o) => o.optional || M.objectives.find((q) => q.id === o.id).exit || o.status === 'done'); };
export function canLeave(G) {
  const crew = G.units.filter((u) => u.side === 'P' && active(u) && !u.turned && !u.machine);
  const M = missionOf(G);
  if (!G.exit.length || !requiredDone(G) || !crew.length) return false;
  const inn = crew.filter((u) => inExit(G, u));
  if (!inn.length) return false;
  for (const it of G.items) if (it.must && (it.tier || 0) <= G.tier && (!it.carrier || !inn.some((u) => u.id === it.carrier))) return false;
  if (M.mustLeave?.(G).some((id) => !inn.some((u) => u.id === id))) return false;
  return inn.length === crew.length ? 'all' : 'some';
}
function leave(G) {
  if (!canLeave(G)) return fail('Not everything you need is at the exit yet.');
  const ev = [];
  for (const u of G.units) if (u.side === 'P' && !u.machine && !inExit(G, u) && !u.gone) { u.gone = true; G.log.left = (G.log.left || 0) + 1; }
  finish(G, ev, true);
  return { ok: true, ev };
}
function finish(G, ev, won, why) {
  if (G.status !== 'active') return;
  const M = missionOf(G);
  G.status = won ? 'won' : 'lost';
  for (const o of G.objectives) {
    const d = M.objectives.find((q) => q.id === o.id);
    if (won && d.exit) o.status = 'done';
    if (won && o.status === 'open' && d.keep) o.status = 'done';
    if (o.status === 'open') o.status = 'failed';
  }
  ev.push({ t: 'end', won, why });
}
/** Re-evaluate objectives and win/lose after every action. */
export function settle(G, ev) {
  if (G.status !== 'active') return;
  const M = missionOf(G);
  M.tick?.(G, api(G, ev));
  for (const o of G.objectives) {
    if (o.status !== 'open') continue;
    const d = M.objectives.find((q) => q.id === o.id);
    if (d.failed?.(G)) { o.status = 'failed'; ev.push({ t: 'objective', id: o.id, status: 'failed', text: d.text, optional: o.optional }); if (!o.optional) return finish(G, ev, false, d.lose || 'A required objective failed.'); } else if (d.done?.(G)) { o.status = 'done'; ev.push({ t: 'objective', id: o.id, status: 'done', text: d.text, optional: o.optional }); }
  }
  const crew = G.units.filter((u) => u.side === 'P' && active(u) && !u.turned && !u.guest);
  if (!crew.length) return finish(G, ev, false, 'The whole crew is down.');
  const why = M.lose?.(G);
  if (why) return finish(G, ev, false, why);
  if (!G.exit.length ? requiredDone(G) : canLeave(G) === 'all') finish(G, ev, true);
}
