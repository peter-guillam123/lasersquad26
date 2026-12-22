// A competent but unimaginative auto-player. It uses only the public action API,
// so if it can finish a mission, a person can.
import { AP, WEAPONS, ABILITIES } from './data.js';
import * as R from './rules.js';
import { act, usable, canTakedown, abilityTargets, inExit, breachable, lockedDoors } from './game.js';
import { bestAttack, danger } from './ai.js';
import { MISSIONS } from './missions.js';

const { idx, tile, active, dist, cheb, unitAt } = R;
const fieldTo = (G, x, y) => R.reach({ ...G, units: [], tiles: G.tiles.map((t) => (t.locked ? { ...t, locked: false } : t)) }, { x, y, side: '-' }, 500).cost;

export function playTurn(G, log) {
  const events = [];
  const go = (a) => { const r = act(G, a); if (r.ok) { events.push(...r.ev); log?.push(a); } return r.ok; };
  const M = MISSIONS.find((m) => m.id === G.mission);
  for (let pass = 0; pass < 2; pass++)
    for (const u of crew(G)) for (let k = 0; k < 12 && G.status === 'active' && active(u) && u.ap > 1; k++) if (!step(G, M, u, go, pass)) break;
  if (G.status === 'active') go({ type: 'end' });
  return events;
}
const crew = (G) => G.units.filter((u) => u.side === 'P' && active(u));
const foes = (G) => G.units.filter((u) => u.side === 'E' && active(u) && G.seen.includes(u.id));

function goalOf(G, M, u) {
  const n = M.next(G);
  if (n.prop) { const p = G.props.find((q) => q.id === n.prop); return { x: p.x, y: p.y, prop: p }; }
  if (n.item) { const i = G.items.find((q) => q.id === n.item); return i.carrier ? null : { x: i.x, y: i.y, on: true }; }
  if (n.exit) { const free = G.exit.filter(([x, y]) => { const o = unitAt(G, x, y); return !o || o === u; }).sort((a, b) => dist(a[0], a[1], u.x, u.y) - dist(b[0], b[1], u.x, u.y))[0]; return free && { x: free[0], y: free[1], on: true, exit: true }; }
  if (n.area) return { x: n.area[0], y: n.area[1] };
  if (n.guard) return { x: n.guard[0], y: n.guard[1], guard: true };
  if (n.hunt) { const e = G.units.find((q) => q.side === 'E' && !q.dead); return e && { x: e.x, y: e.y }; }
  return null;
}

function step(G, M, u, go, pass) {
  const seen = foes(G), hot = seen.filter((e) => e.state === 'alert');
  // Pick people up.
  for (const t of G.units) if (t.side === 'P' && t.down && !t.gone && u.gear.includes('medkit') && u.ap >= AP.heal && cheb(u.x, u.y, t.x, t.y) <= 1) return go({ type: 'gear', unit: u.id, gear: 'medkit', at: t.id });
  const fallen = G.units.find((t) => t.side === 'P' && t.down && !t.gone);
  if (fallen && u.gear.includes('medkit') && !hot.length && walkTo(G, u, go, fallen.x, fallen.y, 0)) return true;
  if (u.hp < u.max * 0.45 && u.gear.includes('medkit') && u.ap >= AP.heal && (!hot.length || u.hp < 9)) return go({ type: 'gear', unit: u.id, gear: 'medkit' });
  const p = usable(G, u).find((q) => q.id === M.next(G).prop);
  if (p && u.ap >= p.ap) return go({ type: 'use', unit: u.id, prop: p.id });
  const W = WEAPONS[u.w.id];
  if (u.w.ammo < 1 && W.mag && u.ap >= AP.reload) return go({ type: 'reload', unit: u.id });
  for (const e of seen) if (!u.guest && u.ap >= AP.melee && canTakedown(u, e)) return go({ type: 'melee', unit: u.id, at: e.id });
  if (u.ability === 'hack' && !u.cd && u.ap >= 6) { const t = abilityTargets(G, u).filter((q) => q.id || q.prop === M.next(G).prop)[0]; if (t) return go({ type: 'ability', unit: u.id, at: t.id, prop: t.prop }); }

  if (seen.length && !u.guest) {
    if (u.gear.includes('frag') && u.ap >= AP.throw) for (const e of hot) {
      const n = hot.filter((q) => dist(q.x, q.y, e.x, e.y) <= 1.9).length, mine = crew(G).some((q) => dist(q.x, q.y, e.x, e.y) <= 2.3);
      if ((n >= 2 || e.shield) && !mine && dist(u.x, u.y, e.x, e.y) <= 8 && R.clear(G, u.x, u.y, e.x, e.y)) return go({ type: 'gear', unit: u.id, gear: 'frag', x: e.x, y: e.y });
    }
    const tg = seen.map((e) => ({ u: e, at: e, real: true })), r = R.reach(G, u, u.ap, true), here = idx(G, u.x, u.y);
    let best = null;
    for (let i = 0; i < r.cost.length; i++) {
      if (r.cost[i] < 0 || (i !== here && r.block[i])) continue;
      const x = i % G.w, y = (i / G.w) | 0, a = bestAttack(G, u, { x, y }, u.ap - r.cost[i], tg);
      if (!a.t) continue;
      const s = a.v - danger(G, x, y, hot) * 6 - r.cost[i] * 0.1;
      if (!best || s > best.s) best = { s, i, a };
    }
    if (best && best.a.v > 2) {
      if (best.i !== here && r.cost[best.i] > 0) return go({ type: 'move', unit: u.id, x: best.i % G.w, y: (best.i / G.w) | 0 });
      if (u.ability === 'breath' && !u.cd && u.ap >= 2 + W.modes[best.a.mode].ap) go({ type: 'ability', unit: u.id });
      if (go({ type: 'fire', unit: u.id, mode: best.a.mode, at: best.a.t.u.id })) return true;
    }
  }
  if (u.w.ammo <= W.mag / 3 && W.mag && u.ap >= AP.reload && !hot.length) return go({ type: 'reload', unit: u.id });
  const goal = goalOf(G, M, u);
  if (!goal || (goal.exit && inExit(G, u))) return false;
  if (goal.guard && dist(u.x, u.y, goal.x, goal.y) < 4.5) return pass === 1 && settleIn(G, u, go);
  if (u.guest && hot.length && !goal.exit) return false;
  const rush = !hot.length && !G.alarm || goal.exit && !hot.length;
  return walkTo(G, u, go, goal.x, goal.y, rush ? 0 : u.guest ? 0 : W.modes.snap?.ap || 0);
}
function settleIn(G, u, go) {
  const near = G.units.filter((e) => e.side === 'E' && active(e)).sort((a, b) => dist(a.x, a.y, u.x, u.y) - dist(b.x, b.y, u.x, u.y))[0];
  if (!near || u.faced === G.turn) return false;
  u.faced = G.turn;
  const d = R.dirTo(u.x, u.y, near.x, near.y);
  return d !== u.dir && go({ type: 'face', unit: u.id, dir: d });
}
function walkTo(G, u, go, x, y, keep) {
  const f = fieldTo(G, x, y), at = idx(G, u.x, u.y), r = R.reach(G, u, u.ap - keep, true);
  const score = (i) => {
    if (f[i] >= 0) return f[i];
    let b = 9999; // goal itself is solid: measure from its neighbours
    return b;
  };
  let here = score(at), best = null;
  for (let i = 0; i < r.cost.length; i++) if (r.cost[i] > 0 && !r.block[i] && score(i) < here) { here = score(i); best = i; }
  if (best != null && go({ type: 'move', unit: u.id, x: best % G.w, y: (best / G.w) | 0 })) return true;
  // Stuck behind a locked door or a wall: let Joy or Silver deal with it.
  if (u.ability === 'kick' && !u.cd && u.ap >= 6) { const w = breachable(G, u).find((q) => tile(G, q.x, q.y).k === 'door'); if (w) return go({ type: 'ability', unit: u.id, dir: w.d }); }
  if (u.ability === 'hack' && !u.cd && u.ap >= 6) { const d = abilityTargets(G, u).filter((q) => q.door).sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0]; if (d) return go({ type: 'ability', unit: u.id, x: d.x, y: d.y }); }
  const lock = !u.guest && u.ap >= AP.force && lockedDoors(G, u)[0];
  if (lock) return go({ type: 'force', unit: u.id, x: lock.x, y: lock.y });
  return false;
}
