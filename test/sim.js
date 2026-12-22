// Plays every mission many times and prints win rates. `npm run sim -- 40`
import { MISSIONS } from '../src/core/missions.js';
import { newGame } from '../src/core/game.js';
import { playTurn } from '../src/core/bot.js';

export function run(mission, tier, drop, seed, cap = 45) {
  const { G } = newGame({ mission, tier, drop, seed });
  let why = 'timeout';
  while (G.status === 'active' && G.turn < cap) { const ev = playTurn(G); const e = ev.find((q) => q.t === 'end'); if (e) why = e.won ? 'won' : e.why; }
  return { G, won: G.status === 'won', why, turns: G.turn, downs: G.log.downs };
}
if (process.argv[1].endsWith('sim.js')) {
  const n = +(process.argv[2] || 20), only = process.argv[3];
  for (const M of MISSIONS) if (!only || only === M.id) for (const tier of [0, 1, 2]) {
    let w = 0, t = 0, d = 0, opp = 0; const why = {}, open = {}, t0 = Date.now();
    for (let s = 0; s < n; s++) {
      const r = run(M.id, tier, s % 2, 1000 + s);
      if (r.won) { w++; t += r.turns; } else { why[r.why] = (why[r.why] || 0) + 1; for (const o of r.G.objectives) if (!o.optional && o.status !== 'done') open[o.id] = (open[o.id] || 0) + 1; }
      d += r.downs;
    }
    console.log(M.id.padEnd(8), 'tier', tier, 'win', `${Math.round((w / n) * 100)}%`.padStart(4), 'turns', (t / (w || 1)).toFixed(1), 'downs', (d / n).toFixed(1), JSON.stringify(why), JSON.stringify(open), `${((Date.now() - t0) / n).toFixed(0)}ms`);
  }
}
