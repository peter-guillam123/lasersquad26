// Pure rules: grid queries, line of sight, vision, pathfinding, hit chances.
// Nothing in here mutates game state.
import { AP, WEAPONS } from './data.js';

export const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const DLEN = DIRS.map(([x, y]) => Math.hypot(x, y));

let ver = 1;
/** Every change to the map gets a fresh version so cached vision is never stale. */
export const nextVer = () => ++ver;

// --- random ---------------------------------------------------------------
export function rnd(G) {
  G.rng = (G.rng + 0x6d2b79f5) | 0;
  let t = G.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const roll = (G, a, b) => a + Math.floor(rnd(G) * (b - a + 1));

// --- tiles ------------------------------------------------------------------
export const idx = (G, x, y) => y * G.w + x;
export const inb = (G, x, y) => x >= 0 && y >= 0 && x < G.w && y < G.h;
export const tile = (G, x, y) => (inb(G, x, y) ? G.tiles[y * G.w + x] : null);
const SOLID = { wall: 1, glass: 1, low: 1, tall: 1, barrel: 1, void: 1, water: 1 };
export const blocksMove = (t) => !t || !!SOLID[t.k] || (t.k === 'door' && !!t.locked);
export const blocksSight = (t) => !t || t.k === 'wall' || t.k === 'tall' || (t.k === 'door' && !t.open);
export const isLow = (t) => t.k === 'low' || t.k === 'barrel';
export const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const unitAt = (G, x, y) => G.units.find((u) => u.x === x && u.y === y && !u.dead && !u.gone);
export const active = (u) => !u.dead && !u.down && !u.gone;
export const dirTo = (ax, ay, bx, by) => (Math.round(Math.atan2(by - ay, bx - ax) / (Math.PI / 4)) + 8) % 8;

// --- line of sight ------------------------------------------------------------
/** Walk one ray. Returns 0 blocked, 1 clear, 2 clear but crosses cover hugging the target. */
function ray(G, x0, y0, x1, y1, ax, ay, bx, by, smoky) {
  const dx = x1 - x0, dy = y1 - y0;
  let cx = Math.floor(x0), cy = Math.floor(y0);
  const ex = Math.floor(x1), ey = Math.floor(y1);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity;
  let tx = dx ? (dx > 0 ? cx + 1 - x0 : x0 - cx) * tdx : Infinity;
  let ty = dy ? (dy > 0 ? cy + 1 - y0 : y0 - cy) * tdy : Infinity;
  let res = 1;
  const tiles = G.tiles, w = G.w, h = G.h;
  for (let guard = 0; guard < 200; guard++) {
    if (cx === ex && cy === ey) return res;
    if (Math.abs(tx - ty) < 1e-9) {
      // Exactly through a corner: only blocked when both shoulders are solid.
      const a = tiles[cy * w + cx + sx], b = tiles[(cy + sy) * w + cx];
      if (blocksSight(a) && blocksSight(b)) return 0;
      tx += tdx; ty += tdy; cx += sx; cy += sy;
    } else if (tx < ty) { tx += tdx; cx += sx; } else { ty += tdy; cy += sy; }
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return 0;
    if (cx === bx && cy === by) return res;
    if (cx === ax && cy === ay) continue;
    const t = tiles[cy * w + cx];
    if (blocksSight(t)) return 0;
    if (smoky && G.smoke[cy * w + cx]) return 0;
    if ((t.k === 'low' || t.k === 'barrel') && Math.abs(cx - bx) <= 1 && Math.abs(cy - by) <= 1) res = 2;
  }
  return 0;
}

/** Three parallel rays. n = how many are clear (0..3), low = how many cross cover beside b. Symmetric in n. */
export function sight(G, ax, ay, bx, by) {
  if (ax === bx && ay === by) return { n: 3, low: 0 };
  const smoky = G.smokeN > 0;
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
  if (smoky && L > 1.6 && (G.smoke[idx(G, ax, ay)] || G.smoke[idx(G, bx, by)])) return { n: 0, low: 0 };
  const ox = (-dy / L) * 0.3, oy = (dx / L) * 0.3;
  let n = 0, low = 0;
  for (let i = -1; i <= 1; i++) {
    const r = ray(G, ax + 0.5 + ox * i, ay + 0.5 + oy * i, bx + 0.5 + ox * i, by + 0.5 + oy * i, ax, ay, bx, by, smoky);
    if (r) { n++; if (r === 2) low++; }
  }
  return { n, low };
}
export function clear(G, ax, ay, bx, by) {
  if (ax === bx && ay === by) return true;
  return sight(G, ax, ay, bx, by).n > 0;
}

// --- vision -------------------------------------------------------------------
export function sightRange(G, u) {
  const base = G.env.sight;
  if (u.side === 'E' && u.state !== 'alert') return Math.min(base, u.state === 'sus' ? 10 : 8);
  return base;
}
/** Is (x,y) inside the unit's field of view, ignoring walls? Facing matters. */
export function inArc(G, u, x, y) {
  const dx = x - u.x, dy = y - u.y, L = Math.hypot(dx, dy);
  if (L > sightRange(G, u) + 0.3) return false;
  if (L < 1.6 && !(u.side === 'E' && u.state !== 'alert')) return true;
  if (L === 0) return true;
  const [fx, fy] = DIRS[u.dir];
  const dot = (dx * fx + dy * fy) / (L * DLEN[u.dir]);
  return dot >= (u.side === 'E' && u.state === 'idle' ? 0.49 : -0.09);
}
const cache = new Map();
/** Tiles a unit can see, as a Uint8Array. */
export function visionOf(G, u) {
  const key = `${G.ver}|${u.x},${u.y},${u.dir}|${sightRange(G, u)}|${u.side}${u.side === 'E' ? u.state : ''}`;
  let v = cache.get(key);
  if (v) return v;
  if (cache.size > 600) cache.clear();
  v = new Uint8Array(G.w * G.h);
  const R = Math.ceil(sightRange(G, u));
  for (let y = Math.max(0, u.y - R); y <= Math.min(G.h - 1, u.y + R); y++)
    for (let x = Math.max(0, u.x - R); x <= Math.min(G.w - 1, u.x + R); x++)
      if (inArc(G, u, x, y) && clear(G, u.x, u.y, x, y)) v[y * G.w + x] = 1;
  cache.set(key, v);
  return v;
}
export const canSee = (G, u, x, y) => inArc(G, u, x, y) && clear(G, u.x, u.y, x, y);
/** Can u see this unit? Cloaked Magpies are only spotted by someone standing on their toes. */
export const canSpot = (G, u, t) => !(t.cloak && dist(u.x, u.y, t.x, t.y) > 1.5) && canSee(G, u, t.x, t.y);

/** Everything the crew can see right now, including the lighthouse beam. */
export function crewVision(G) {
  const v = new Uint8Array(G.w * G.h);
  for (const u of G.units) {
    if (u.side !== 'P' || !active(u)) continue;
    const s = visionOf(G, u);
    for (let i = 0; i < v.length; i++) if (s[i]) v[i] = 1;
  }
  if (G.env.beam != null) for (let i = 0; i < v.length; i++) if (inBeam(G, i % G.w, (i / G.w) | 0)) v[i] = 1;
  return v;
}
export function inBeam(G, x, y) {
  const b = G.env;
  if (b.beam == null) return false;
  const t = tile(G, x, y);
  if (!t || t.in) return false;
  const a = Math.atan2(y - b.by, x - b.bx);
  let d = a - (b.beam * Math.PI) / 2;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) <= Math.PI / 4 + 0.001;
}

// --- movement -------------------------------------------------------------------
/** Dijkstra over AP cost. `known` hides enemies the crew has not seen, so paths never leak them. */
export function reach(G, u, maxAp, known = false) {
  const N = G.w * G.h;
  const cost = new Int16Array(N).fill(-1), prev = new Int16Array(N).fill(-1);
  const block = new Uint8Array(N); // 1 = cannot enter, 2 = can pass but not stop
  for (const o of G.units) {
    if (o === u || o.dead || o.gone) continue;
    if (known && o.side !== u.side && !G.seen.includes(o.id)) continue;
    block[idx(G, o.x, o.y)] = o.side === u.side || o.down ? 2 : 1;
  }
  const buckets = [[idx(G, u.x, u.y)]];
  cost[idx(G, u.x, u.y)] = 0;
  for (let c = 0; c <= maxAp && c < buckets.length; c++) {
    const b = buckets[c];
    if (!b) continue;
    for (let q = 0; q < b.length; q++) {
      const i = b[q];
      if (cost[i] !== c) continue;
      const x = i % G.w, y = (i / G.w) | 0;
      for (let d = 0; d < 8; d++) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
        const t = tile(G, nx, ny);
        if (blocksMove(t)) continue;
        const j = ny * G.w + nx;
        if (block[j] === 1) continue;
        if (d & 1 && (blocksMove(tile(G, nx, y)) || blocksMove(tile(G, x, ny)) || t.k === 'door' || G.tiles[i].k === 'door')) continue;
        const nc = c + (d & 1 ? AP.diag : AP.move) + (t.k === 'door' && !t.open ? AP.door : 0);
        if (nc > maxAp || (cost[j] >= 0 && cost[j] <= nc)) continue;
        cost[j] = nc; prev[j] = i;
        (buckets[nc] ||= []).push(j);
      }
    }
  }
  return { cost, prev, block };
}
export function pathTo(G, R, x, y) {
  let i = idx(G, x, y);
  if (R.cost[i] < 0) return null;
  const p = [];
  while (R.prev[i] >= 0) { p.push([i % G.w, (i / G.w) | 0]); i = R.prev[i]; }
  return p.reverse();
}

// --- shooting --------------------------------------------------------------------
export function facingAway(t, fx, fy) {
  const dx = fx - t.x, dy = fy - t.y, L = Math.hypot(dx, dy) || 1;
  const [a, b] = DIRS[t.dir];
  return (dx * a + dy * b) / (L * DLEN[t.dir]) < -0.2;
}
/**
 * Full breakdown of a shot. `from` lets the UI and the AI ask "what if I stood there?".
 * Returns null when there is no line of fire.
 */
export function shotOdds(G, a, b, mode, from = a, opts = {}) {
  const W = WEAPONS[a.w.id], m = W.modes[mode];
  if (!m) return null;
  const s = sight(G, from.x, from.y, b.x, b.y);
  if (!s.n) return null;
  const d = dist(from.x, from.y, b.x, b.y);
  if (d > G.env.sight + 0.5 || (W.range && d > W.range + 0.3)) return null;
  const parts = [['Weapon', m.acc]];
  let p = m.acc;
  const add = (n, v) => { if (v) { p += v; parts.push([n, v]); } };
  const unaware = b.side === 'E' && b.state !== 'alert' && !b.still;
  const flank = !b.still || !unaware ? facingAway(b, from.x, from.y) : true;
  if (mode === 'line') return { pct: 100, parts, flank, unaware, dmg: W.dmg, shots: 1, d };
  add('Skill', a.aim);
  if (d > W.opt) add('Distance', -Math.round((d - W.opt) * W.fall));
  if (W.near && d < W.near) add('Too close', -22);
  if (!a.steady) {
    let c = s.n === 3 ? 0 : s.n === 2 ? 15 : 30;
    const lo = d >= 1.6 ? (s.low >= 2 ? 30 : s.low === 1 ? 15 : 0) : 0;
    c = Math.min(45, c + lo);
    add('Cover', -c);
  } else add('Steady aim', 20);
  if (unaware) add('Unaware', 20); else if (flank) add('From behind', 15);
  if (a.dazed) add('Dazzled', -30);
  if (a.side === 'E' && G.env.beam != null && inBeam(G, from.x, from.y)) add('In the beam', -15);
  if (a.focus && a.side === 'P') add('After a miss', a.focus);
  if (opts.reaction) add('Quick shot', -8);
  if (b.stroll) add('In the open', 20);
  return { pct: Math.max(5, Math.min(100, Math.round(p))), parts, flank, unaware, dmg: W.dmg, shots: m.shots || 1, d };
}
/** Damage range after armour, shields and flanking. */
export function dmgRange(a, b, o) {
  const W = WEAPONS[a.w.id];
  const f = (v) => finalDmg(v, a, b, o, W);
  return [f(o.dmg[0]), f(o.dmg[1])];
}
export function finalDmg(v, a, b, o, W) {
  if (W.chain && a.side === 'P' && b.machine) v *= 2;
  if (o.unaware) return Math.round(v * 2);
  if (o.flank) return Math.round(v * 1.5);
  if (b.shield && W.id !== 'hymnal' && !W.pierce) return Math.max(1, Math.round((v - b.armour) * 0.3));
  return Math.max(1, v - b.armour);
}
/** Exact chance that this attack drops the target. */
export function killChance(a, b, o) {
  let odds = new Map([[0, 1]]);
  const [lo, hi] = o.dmg, p = o.pct / 100, W = WEAPONS[a.w.id];
  for (let s = 0; s < o.shots; s++) {
    const nx = new Map();
    for (const [d, q] of odds) {
      nx.set(d, (nx.get(d) || 0) + q * (1 - p));
      for (let v = lo; v <= hi; v++) {
        const k = d + finalDmg(v, a, b, o, W);
        nx.set(k, (nx.get(k) || 0) + (q * p) / (hi - lo + 1));
      }
    }
    odds = nx;
  }
  let k = 0;
  for (const [d, q] of odds) if (d >= b.hp) k += q;
  return Math.round(k * 100);
}
/** Cover value of a tile against a threat, for the UI shields and the AI. 0 none, 1 half, 2 strong. */
export function coverFrom(G, x, y, tx, ty) {
  const s = sight(G, tx, ty, x, y);
  if (!s.n) return 3;
  const c = (s.n === 3 ? 0 : s.n === 2 ? 15 : 30) + (s.low >= 2 ? 30 : s.low ? 15 : 0);
  return c >= 30 ? 2 : c >= 15 ? 1 : 0;
}
/** Tiles caught in a blast centred on (x,y). */
export function blastTiles(G, x, y, r) {
  const out = [];
  for (let j = Math.floor(y - r); j <= y + r; j++)
    for (let i = Math.floor(x - r); i <= x + r; i++) {
      if (!inb(G, i, j) || dist(i, j, x, y) > r + 0.05) continue;
      if (cheb(i, j, x, y) <= 1 ? blastOpen(G, x, y, i, j) : clear(G, x, y, i, j)) out.push([i, j]);
    }
  return out;
}
function blastOpen(G, x, y, i, j) {
  if (i === x || j === y) return true;
  return !(blocksSight(tile(G, i, y)) && blocksSight(tile(G, x, j)));
}
/** Tiles crossed by a cutter beam aimed at (tx,ty), out to its full range. */
export function lineTiles(G, ax, ay, tx, ty, range) {
  const dx = tx - ax, dy = ty - ay, L = Math.hypot(dx, dy) || 1, out = [];
  let last = -1;
  for (let s = 0.5; s <= range; s += 0.2) {
    const x = Math.round(ax + (dx / L) * s), y = Math.round(ay + (dy / L) * s);
    if (!inb(G, x, y)) break;
    const i = idx(G, x, y);
    if (i === last || (x === ax && y === ay)) continue;
    last = i;
    if (G.tiles[i].k === 'wall' && !G.tiles[i].hp) break; // indestructible
    out.push([x, y]);
  }
  return out;
}
