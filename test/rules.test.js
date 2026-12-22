import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../src/core/missions.js';
import { newGame, act, addFoe } from '../src/core/game.js';
import { sight, dirTo } from '../src/core/rules.js';
import { playTurn } from '../src/core/bot.js';
import { run } from './sim.js';

const start = (mission, tier = 1) => { const { G } = newGame({ mission, tier, seed: 7 }); return G; };
const lone = () => { // one Magpie, one bailiff, open snow
  const G = start('cold'); G.units = G.units.filter((u) => u.id === 'gold');
  const g = G.units[0]; g.x = 5; g.y = 12; g.dir = 0;
  const e = addFoe(G, 'guard', 14, 12, { dir: 4, state: 'alert' }); G.seen = [e.id];
  return { G, g, e };
};

test('line of sight is symmetric on every map', () => {
  for (const M of MISSIONS) {
    const G = start(M.id);
    for (let i = 0; i < 3000; i++) {
      const p = [0, 0, 0, 0].map((_, k) => Math.floor(Math.random() * (k % 2 ? G.h : G.w)));
      assert.equal(sight(G, ...p).n > 0, sight(G, p[2], p[3], p[0], p[1]).n > 0, `${M.id} ${p}`);
    }
  }
});
test('opportunity fire: an alert enemy with AP shoots at a mover', () => {
  const { G, g } = lone();
  const r = act(G, { type: 'move', unit: g.id, x: 7, y: 12 });
  assert.ok(r.ev.some((e) => e.t === 'opp'));
  assert.ok(r.ev.some((e) => e.t === 'shot' && e.reaction));
});
test('opportunity fire: none from pinned, spent or turned-away enemies', () => {
  for (const change of [{ pinned: true }, { ap: 3 }, { dir: 0 }]) {
    const { G, g, e } = lone(); Object.assign(e, change);
    assert.ok(!act(G, { type: 'move', unit: g.id, x: 7, y: 12 }).ev.some((q) => q.t === 'opp'), JSON.stringify(change));
  }
});
test('opportunity fire: the crew reacts on the enemy turn, and holds when told to', () => {
  for (const on of [true, false]) {
    const { G, g } = lone(); g.opp = on; G.know.gold = { x: g.x, y: g.y, turn: 1 };
    const mine = act(G, { type: 'end' }).ev.filter((q) => q.t === 'opp' && q.id === 'gold').length;
    if (!on) assert.equal(mine, 0);
  }
  let fired = 0;
  for (let s = 0; s < 20; s++) { const { G } = newGame({ mission: 'lamp', tier: 1, seed: s }); for (let i = 0; i < 6 && G.status === 'active'; i++) fired += playTurn(G).filter((q) => q.t === 'opp' && !q.id.startsWith('e')).length; }
  assert.ok(fired > 20, `only ${fired} reactions in 20 games`);
});
test('takedown is silent and needs an unaware target', () => {
  const { G, g, e } = lone(); Object.assign(e, { x: 6, y: 12, state: 'idle', dir: 0 });
  const r = act(G, { type: 'melee', unit: g.id, at: e.id });
  assert.ok(e.dead); assert.ok(!r.ev.some((q) => q.t === 'noise')); assert.ok(!G.alarm);
});
test('state survives a JSON round trip mid-mission', () => {
  const { G } = newGame({ mission: 'orchard', tier: 2, seed: 3 });
  playTurn(G);
  const H = JSON.parse(JSON.stringify(G));
  playTurn(G); playTurn(H);
  assert.deepEqual(H.units, JSON.parse(JSON.stringify(G.units)));
});
test('directions', () => { assert.equal(dirTo(0, 0, 3, 0), 0); assert.equal(dirTo(0, 0, 0, -3), 6); });

for (const M of MISSIONS) for (const tier of [0, 1, 2]) test(`${M.id} can be won at tier ${tier}`, { concurrency: true }, () => {
  let wins = 0;
  for (let s = 0; s < 6 && !wins; s++) wins += run(M.id, tier, s % 2, 50 + s).won;
  assert.ok(wins, 'the auto-player never won');
});

test('the guided mission always demonstrates opportunity fire, and nobody in the crew gets hurt by it', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { G } = newGame({ mission: 'cold', tier: 0, seed: seed * 77 }); G.flags.coach = true;
    const go = (id, x, y) => { const u = G.units.find((q) => q.id === id); for (let k = 0; k < 5 && (u.x !== x || u.y !== y); k++) act(G, { type: 'move', unit: id, x, y }); };
    const h = G.units.find((u) => u.kind === 'guard' && u.home[0] === 12 && u.home[1] === 14);
    go('secret', 12, 15); assert.ok(act(G, { type: 'melee', unit: 'secret', at: h.id }).ok); go('gold', 9, 15);
    G.flags.visitor = true; const { ev } = act(G, { type: 'end' });
    assert.ok(ev.some((e) => e.t === 'opp'), `seed ${seed}: no opportunity fire`);
    assert.ok(!ev.some((e) => e.t === 'hurt' && G.units.find((u) => u.id === e.id)?.side === 'P'), `seed ${seed}: crew hurt`);
    assert.ok(!G.alarm);
  }
});
