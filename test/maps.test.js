import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS } from '../src/core/missions.js';
import { newGame } from '../src/core/game.js';
import { blocksMove, tile, reach, idx } from '../src/core/rules.js';

for (const M of MISSIONS) {
  test(`${M.id}: map is well formed`, () => {
    const w = M.map[0].length;
    M.map.forEach((r, y) => assert.equal(r.length, w, `row ${y} is ${r.length}, expected ${w}`));
    for (const row of M.map) for (const c of row) assert.ok(M.legend[c] || M.marks[c], `unknown map character "${c}"`);
  });
  for (const tier of [0, 1, 2]) for (const drop of [0, 1]) {
    test(`${M.id}: tier ${tier}, drop ${drop}: everything can be reached`, () => {
      const { G } = newGame({ mission: M.id, tier, drop, seed: 1 });
      for (const t of G.tiles) if (t.locked) t.locked = false;
      const u = G.units.find((q) => q.side === 'P');
      const { cost } = reach({ ...G, units: [] }, u, 900);
      const can = (x, y) => cost[idx(G, x, y)] >= 0;
      for (const q of G.units) {
        assert.ok(!blocksMove(tile(G, q.x, q.y)), `${q.name} stands in something solid at ${q.x},${q.y}`);
        assert.ok(can(q.x, q.y), `${q.name} at ${q.x},${q.y} is cut off`);
        for (const [x, y] of q.route || []) assert.ok(can(x, y), `patrol point ${x},${y} is unreachable`);
      }
      assert.equal(new Set(G.units.map((q) => `${q.x},${q.y}`)).size, G.units.length, 'two units share a tile');
      for (const i of G.items) assert.ok(can(i.x, i.y), `${i.name} is unreachable`);
      for (const p of G.props) assert.ok([-1, 0, 1].some((a) => [-1, 0, 1].some((b) => tile(G, p.x + a, p.y + b) && can(p.x + a, p.y + b))), `${p.name} is unreachable`);
      for (const [x, y] of G.exit) assert.ok(can(x, y), 'exit is unreachable');
    });
  }
}
