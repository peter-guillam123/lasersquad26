// Plays the guided mission by doing exactly what the panel says and nothing else.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act } from '../src/core/game.js';
import { lesson, refuse, STEPS } from '../src/ui/lesson.js';

export function follow(seed, wantItem, onStep) {
  const { G } = newGame({ mission: 'cold', tier: 0, seed, guide: true }), ui = { sel: 'gold', tgt: null, mode: null, moved: 0, want: false, ack: new Set() }, trail = [], evs = [];
  for (let k = 0; k < 220 && G.status === 'active'; k++) {
    const v = lesson(G, ui); assert.ok(v, 'the panel went blank'); if (trail.at(-1) !== v.id) trail.push(v.id); onStep?.(v, G, ui);
    const w = v.want; assert.ok(v.say && v.title && w, `${v.id} has no instruction`);
    if (w.next) { if (v.id === 'item') ui.want = wantItem; ui.ack.add(v.id); continue; }
    if (w.select) { ui.sel = w.select; ui.tgt = null; continue; }
    if (w.target) { ui.tgt = w.target; continue; }
    if (w.tool) { ui.mode = { kind: 'gear', gear: w.tool }; continue; }
    assert.equal(refuse(v, w), null, `${v.id} refuses its own instruction`);
    const r = act(G, w); assert.ok(r.ok, `${v.id}: ${JSON.stringify(w)} ${r.why}`); evs.push(...r.ev); ui.tgt = null; ui.mode = null;
  }
  return { G, trail, evs, ui };
}

test('following the panel word for word wins the mission, on any dice', () => {
  for (let s = 1; s <= 60; s++) {
    const { G, trail, evs } = follow(s * 7919, s % 2 === 0);
    assert.equal(G.status, 'won', `seed ${s}: ${G.status} on turn ${G.turn}, ${trail.join(' > ')}`);
    assert.ok(G.turn <= 14, `seed ${s} took ${G.turn} turns`); assert.equal(!!G.flags.shiny, s % 2 === 0);
    assert.ok(evs.some((e) => e.t === 'opp' && ['gold', 'joy', 'secret'].includes(e.id)), `seed ${s}: opportunity fire never happened`);
    for (const id of ['goal', 'exit', 'camera', 'crew', 'sight', 'behind', 'takedown', 'opp', 'watch', 'facing', 'end', 'after', 'shoot', 'cover', 'undo', 'second', 'computer', 'defeat2', 'alarm', 'case', 'buttons', 'item', 'defeat3', 'leave']) assert.ok(trail.includes(id), `seed ${s} never showed "${id}": ${trail.join(' > ')}`);
  }
});

test('early steps refuse anything else, and say what to do instead', () => {
  const { G } = newGame({ mission: 'cold', tier: 0, seed: 5, guide: true }), ui = { sel: 'secret', moved: 9, ack: new Set(['goal', 'exit', 'sight', 'crew']) };
  const v = lesson(G, ui); assert.equal(v.id, 'behind'); assert.equal(refuse(v, { type: 'move', unit: 'secret', x: 5, y: 17 }), 'Click the yellow square.'); assert.ok(refuse(v, { type: 'end' }));
});

test('undoing a move takes the lesson back a step', () => {
  const { G } = newGame({ mission: 'cold', tier: 0, seed: 5, guide: true }), ui = { sel: 'secret', moved: 9, ack: new Set(['goal', 'exit', 'sight', 'crew']) }, before = JSON.stringify(G);
  act(G, lesson(G, ui).want); assert.equal(lesson(G, ui).id, 'takedown'); assert.equal(lesson(JSON.parse(before), ui).id, 'behind');
});

test('every instruction is short and plain', () => {
  const seen = new Map(); for (let s = 1; s < 9; s++) follow(s * 31, true, (v) => seen.set(v.say + (v.more || ''), v));
  for (const v of seen.values()) { assert.ok(v.say.length < 95, v.say); assert.ok((v.more || '').length < 260, `${v.more.length}: ${v.more}`); }
  assert.ok(STEPS.length < 26);
});
