// Tactical AI. Enemies only act on what they have seen or heard (G.know),
// never on true positions. The same scorer drives the auto-player used in tests.
import { AP, WEAPONS, GEAR } from './data.js';
import * as R from './rules.js';
import * as E from './game.js';

const { idx, tile, active, dist, cheb, rnd, unitAt } = R;

const STYLE = {
  line: { want: 6, brave: 1, keep: 6 },
  push: { want: 3, brave: 0.45, keep: 0 },
  snipe: { want: 12, brave: 1.5, keep: 8 },
  rush: { want: 1, brave: 0.12, keep: 0 },
  static: { want: 8, brave: 1, keep: 6 },
};

/** AP distance from a point to everywhere, ignoring units. */
function field(G, x, y) {
  return R.reach({ ...G, units: [] }, { x, y, side: '-' }, 400).cost;
}

export function foePhase(G, ev, settle) {
  const foes = G.units.filter((u) => u.side === 'E' && active(u));
  // Closest first, so the front rank clears the way for the ones behind.
  const near = (u) => Math.min(...G.units.filter((p) => p.side === 'P' && active(p)).map((p) => dist(p.x, p.y, u.x, u.y)), 99);
  foes.sort((a, b) => near(a) - near(b));
  for (const e of foes) {
    if (G.status !== 'active') return;
    if (!active(e) || e.side !== 'E') continue;
    if (e.stroll) { e.state = 'alert'; E.moveUnit(G, e, e.stroll, ev); delete e.stroll; } // guided first mission
    else if (e.state === 'alert') fight(G, e, ev);
    else if (e.state === 'sus') investigate(G, e, ev);
    else patrol(G, e, ev);
    settle();
  }
}

// --- calm ------------------------------------------------------------------------
function walk(G, e, x, y, budget, ev) {
  const f = field(G, x, y), r = R.reach(G, e, Math.min(e.ap, budget));
  let best = null, bc = f[idx(G, e.x, e.y)];
  if (bc < 0) bc = 9999;
  for (let i = 0; i < r.cost.length; i++) if (r.cost[i] > 0 && !r.block[i] && f[i] >= 0 && f[i] < bc) { bc = f[i]; best = i; }
  if (best == null) return false;
  const was = e.state;
  E.moveUnit(G, e, R.pathTo(G, r, best % G.w, (best / G.w) | 0), ev, { stop: (n) => n > 0 && e.state !== was });
  return true;
}
function patrol(G, e, ev) {
  bodies(G, e, ev);
  if (e.state === 'sus') return investigate(G, e, ev);
  if (e.route) {
    const [x, y] = e.route[e.leg % e.route.length];
    if (dist(e.x, e.y, x, y) < 1.5) e.leg++;
    const [nx, ny] = e.route[e.leg % e.route.length];
    walk(G, e, nx, ny, 8, ev);
  } else {
    if (dist(e.x, e.y, e.home[0], e.home[1]) > 0.5 && !e.still) walk(G, e, e.home[0], e.home[1], 10, ev);
    else if (e.look) { e.leg++; turn(G, e, e.look[e.leg % e.look.length], ev); } else if (e.dir !== e.home[2]) turn(G, e, e.home[2], ev);
  }
  if (e.state === 'alert') return;
  E.detect(G, ev);
}
function turn(G, e, dir, ev) { if (e.dir !== dir) { e.dir = dir; ev.push({ t: 'face', id: e.id, dir }); } }
function bodies(G, e, ev) {
  for (const b of G.units) if (b.dead && b.side === 'E' && !b.found && !b.machine && b.hp === 0 && tile(G, b.x, b.y)?.k === 'floor' && R.canSee(G, e, b.x, b.y)) {
    b.found = true; e.state = 'sus'; e.goal = [b.x, b.y]; e.wait = 3; ev.push({ t: 'sus', id: e.id, dir: e.dir, seen: G.seen.includes(e.id), body: true });
    return;
  }
}
function investigate(G, e, ev) {
  if (!e.goal || e.still) { e.state = 'idle'; return; }
  const [x, y] = e.goal;
  if (dist(e.x, e.y, x, y) > 2) walk(G, e, x, y, 12, ev);
  if (e.state !== 'sus') return;
  if (dist(e.x, e.y, x, y) <= 2.3) turn(G, e, (e.dir + 2) % 8, ev);
  E.detect(G, ev);
  if (e.state === 'sus' && --e.wait <= 0) { e.state = 'idle'; e.goal = null; ev.push({ t: 'calm', id: e.id, seen: G.seen.includes(e.id) }); }
}

// --- combat ------------------------------------------------------------------------
function targetsFor(G, e) {
  const out = [];
  for (const p of G.units) {
    if (p.side !== 'P' || !active(p) || p.cloak) continue;
    const k = G.know[p.id];
    if (!k) continue;
    const real = k.x === p.x && k.y === p.y;
    out.push({ u: p, at: real ? p : { ...p, x: k.x, y: k.y }, real, age: G.turn - k.turn });
  }
  return out;
}
/** Expected value of attacking from a tile with some AP left. Returns {v, plan}. */
export function bestAttack(G, e, from, ap, targets, eager = 1) {
  const W = WEAPONS[e.w.id];
  let best = { v: 0 };
  for (const t of targets) {
    if (W.melee) {
      if (cheb(from.x, from.y, t.at.x, t.at.y) !== 1 || ap < AP.melee) continue;
      const n = Math.floor(ap / AP.melee), d = ((W.dmg[0] + W.dmg[1]) / 2 - t.at.armour / 2) * n;
      const v = d + (d >= t.at.hp ? 14 : 0);
      if (v > best.v) best = { v, mode: 'melee', t, n };
      continue;
    }
    for (const mode in W.modes) {
      const m = W.modes[mode];
      if (m.ap > ap || e.w.ammo < (m.shots || 1) || mode === 'lob' || mode === 'line') continue;
      const o = R.shotOdds(G, e, t.at, mode, from);
      if (!o) continue;
      const avg = R.finalDmg((o.dmg[0] + o.dmg[1]) / 2, e, t.at, o, W);
      const n = Math.max(1, Math.floor(ap / m.ap)), exp = (o.pct / 100) * avg * o.shots * n;
      let v = Math.min(exp, t.at.hp + 4) + (exp >= t.at.hp ? 10 : 0) + (1 - t.at.hp / t.at.max) * 3 + (o.flank ? 2 : 0) + (m.shots ? 1.2 : 0);
      if (o.pct < 25) v *= 0.4;
      v *= eager;
      if (v > best.v) best = { v, mode, t, n, pct: o.pct };
    }
  }
  return best;
}
/** How exposed a tile is to a set of threats: 0 is hidden. */
export function danger(G, x, y, threats) {
  let d = 0;
  for (const t of threats) {
    const r = dist(t.x, t.y, x, y);
    if (r > G.env.sight) continue;
    const c = R.coverFrom(G, x, y, t.x, t.y);
    if (c === 3) continue;
    d += [1, 0.62, 0.36][c] * (r < 4 ? 1.25 : r > 9 ? 0.75 : 1);
  }
  return d;
}

function fight(G, e, ev) {
  const S = STYLE[e.role] || STYLE.line;
  for (let guard = 0; guard < 6 && active(e) && e.ap > 1 && G.status === 'active'; guard++) {
    E.detect(G, ev);
    const all = targetsFor(G, e), W = WEAPONS[e.w.id];
    // Forget ghosts we can plainly see are not there.
    for (const t of all) if (!t.real && R.canSee(G, e, t.at.x, t.at.y)) delete G.know[t.u.id];
    const targets = all.filter((t) => G.know[t.u.id] && t.age <= 3);
    const live = targets.filter((t) => t.real);

    // Attack an objective if one is assigned and nobody better is in view.
    const site = G.props.find((p) => p.hp > 0 && p.siege && (!e.goal || e.goal === p.id || true));
    if (tryGrenade(G, e, live, ev)) continue;

    if (e.still) {
      const b = bestAttack(G, e, e, e.ap, live);
      if (!b.t || !R.inArc(G, e, b.t.at.x, b.t.at.y)) {
        const near = live[0] || targets[0];
        if (near) turn(G, e, R.dirTo(e.x, e.y, near.at.x, near.at.y), ev);
        if (!b.t) return;
      }
      if (e.ap - WEAPONS[e.w.id].modes[b.mode].ap < 0) return;
      E.fire(G, e, b.t.u, b.mode, ev);
      continue;
    }

    const r = R.reach(G, e, e.ap), here = idx(G, e.x, e.y);
    const threats = targets.map((t) => t.at);
    const aim = targets.length ? targets.slice().sort((a, b) => dist(a.at.x, a.at.y, e.x, e.y) - dist(b.at.x, b.at.y, e.x, e.y))[0].at : null;
    let post = aim ? [aim.x, aim.y] : null;
    if (site && (!aim || e.goal === site.id)) post = [site.x, site.y];
    if (!post && e.hold) post = [e.home[0], e.home[1]];
    if (!post) post = huntPoint(G, e);
    const f = post ? E_field(G, post[0], post[1]) : null;
    let best = null;
    for (let i = 0; i < r.cost.length; i++) {
      if (r.cost[i] < 0 || (i !== here && r.block[i])) continue;
      const x = i % G.w, y = (i / G.w) | 0, left = e.ap - r.cost[i], from = { x, y };
      const a = bestAttack(G, e, from, left, live);
      let s = a.v - danger(G, x, y, threats) * 5 * S.brave - r.cost[i] * 0.06;
      if (site && !W.melee && (e.goal === site.id || !live.length)) {
        const d = dist(x, y, site.x, site.y);
        if (d <= 9 && left >= 6 && R.clear(G, x, y, site.x, site.y)) { s += 9; if (a.v < 7) a.site = site; }
      } else if (site && W.melee && cheb(x, y, site.x, site.y) === 1 && left >= 6 && !a.t) { s += 9; a.site = site; }
      if (f && f[i] >= 0) s -= f[i] * (a.t ? 0.05 : W.melee ? 0.9 : 0.42);
      if (aim) s -= Math.abs(dist(x, y, aim.x, aim.y) - S.want) * (a.t ? 0.12 : 0.05);
      if (!a.t && left >= S.keep && S.keep) s += 1.5;
      for (let d = 0; d < 8; d += 2) if (tile(G, x + R.DIRS[d][0], y + R.DIRS[d][1])?.k === 'barrel') s -= 3;
      if (e.hold) s -= dist(x, y, e.home[0], e.home[1]) * 0.8;
      s += rnd(G) * 1.2;
      if (!best || s > best.s) best = { s, i, a };
    }
    if (best && best.i !== here) {
      const n = E.moveUnit(G, e, R.pathTo(G, r, best.i % G.w, (best.i / G.w) | 0), ev, { stop: (seen, shot) => !live.length && G.units.some((p) => p.side === 'P' && active(p) && R.canSpot(G, e, p)) });
      if (!active(e)) return;
      if (!n) return;
      if (idx(G, e.x, e.y) !== best.i) continue; // interrupted: think again
    }
    const b = bestAttack(G, e, e, e.ap, live);
    if (b.t && active(b.t.u)) {
      if (b.mode === 'melee') bite(G, e, b.t.u, ev);
      else {
        if (!R.inArc(G, e, b.t.u.x, b.t.u.y)) turn(G, e, R.dirTo(e.x, e.y, b.t.u.x, b.t.u.y), ev);
        E.fire(G, e, b.t.u, b.mode, ev);
      }
      continue;
    }
    if (best?.a.site && best.a.site.hp > 0 && e.ap >= 6) { hitSite(G, e, best.a.site, ev); continue; }
    if (aim) turn(G, e, R.dirTo(e.x, e.y, aim.x, aim.y), ev);
    return;
  }
}
const E_field = field;
function huntPoint(G, e) {
  // No leads: drift towards wherever the crew was last heard of, else somewhere central.
  if (G.lastSeen) return G.lastSeen;
  return e.home ? [e.home[0], e.home[1]] : null;
}
function bite(G, e, t, ev) {
  e.ap -= AP.melee; e.dir = R.dirTo(e.x, e.y, t.x, t.y);
  ev.push({ t: 'melee', id: e.id, at: t.id, dir: e.dir, ap: e.ap });
  const W = WEAPONS[e.w.id];
  if (rnd(G) < 0.85) E.hurt(G, t, Math.max(1, R.roll(G, W.dmg[0], W.dmg[1]) - Math.floor(t.armour / 2)), e, ev, 'melee');
  else ev.push({ t: 'miss', id: t.id });
}
function hitSite(G, e, p, ev) {
  e.ap -= 6; e.dir = R.dirTo(e.x, e.y, p.x, p.y);
  ev.push({ t: 'shot', id: e.id, x: p.x, y: p.y, mode: 'snap', weapon: e.w.id, rounds: [{ hit: true, dmg: 4 }], dir: e.dir, ap: e.ap, site: true });
  E.hurtProp(G, p, R.roll(G, 2, 4), ev);
}
function tryGrenade(G, e, live, ev) {
  if (!e.gear.length || e.ap < AP.throw || !live.length) return false;
  const g = e.gear[0], D = GEAR[g];
  if (g === 'smoke') return false;
  let best = null;
  for (const t of live) {
    if (dist(e.x, e.y, t.at.x, t.at.y) > D.range || dist(e.x, e.y, t.at.x, t.at.y) < 3 || !R.clear(G, e.x, e.y, t.at.x, t.at.y)) continue;
    const near = live.filter((o) => dist(o.at.x, o.at.y, t.at.x, t.at.y) <= D.radius).length;
    const own = G.units.filter((o) => o.side === 'E' && active(o) && dist(o.x, o.y, t.at.x, t.at.y) <= D.radius).length;
    const dug = R.coverFrom(G, t.at.x, t.at.y, e.x, e.y) === 2 ? 1 : 0;
    const s = near + dug - own * 2;
    if (s >= 2 && (!best || s > best.s)) best = { s, t };
  }
  if (!best || rnd(G) < 0.25) return false;
  e.gear.shift();
  E.throwGear(G, e, g, best.t.at.x, best.t.at.y, ev);
  return true;
}
