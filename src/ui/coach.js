// The guided first mission. Each step watches the real game and moves on when the
// player has actually done the thing, or has clearly got past it.
import * as R from '../core/rules.js';
const alive = (b, f) => b.G.units.some((u) => u.side === 'E' && !u.dead && f(u));
const lookout = (b) => b.G.units.find((u) => u.kind === 'guard' && u.home[0] === 12 && u.home[1] === 14);
const has = (b, f) => !!b.G.flags[f];
const TOUCH = globalThis.matchMedia?.('(pointer: coarse)').matches;
const say = (d) => (TOUCH ? d.replace('scroll or pinch to zoom, and use Q and E or the arrows top right', 'pinch to zoom, and use the arrows top right').replace(/Hover over/g, 'Tap').replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap') : d);
export const STEPS = [
  { t: 'Have a look round', d: 'Drag to move the view, scroll or pinch to zoom, and use Q and E or the arrows top right to turn it.', next: 1, done: (b) => (b.moved || 0) > 0.6 },
  { t: 'Pick Secret', d: 'There’s a bailiff by the barrel with his back to you. Secret is your quiet one. Click the tag at the bottom, or the person.', hl: '[data-u="secret"]', done: (b) => b.sel === 'secret' || !lookout(b) || lookout(b).dead },
  { t: 'Sneak up behind him', d: 'Click the marked tile. Every step costs AP. Blue ground leaves enough AP to react later, amber doesn’t. Yellow stripes are what he can see. If someone new comes into view you’ll stop short, so you can think again. Just click once more.', tile: (b) => { const h = lookout(b); return h && [[12, 15], [11, 15], [13, 15]].find(([x, y]) => !R.unitAt(b.G, x, y)); }, done: (b) => { const h = lookout(b); return !h || h.dead || b.G.units.some((u) => u.side === 'P' && R.cheb(u.x, u.y, h.x, h.y) === 1); } },
  { t: 'Take him down', d: 'Click the bailiff, then Takedown. It’s silent, and it always works on someone who hasn’t noticed you.', unit: (b) => lookout(b), done: (b) => !lookout(b) || lookout(b).dead },
  { t: 'Set up opportunity fire', d: 'Pick Gold and move to the marked tile, which looks straight at the depot door. Then leave it there: any AP a person has left over is used to shoot at enemies who cross their view on the enemy turn. A snap shot costs Gold 6.', tile: () => [9, 15], next: 1, done: (b) => b.G.turn > 1 || b.G.units.some((u) => u.id === 'gold' && b.G.stats.gold.steps > 0 && u.ap >= 6 && R.canSee(b.G, u, 14, 12)) },
  { t: 'End the turn', d: 'The eye on each tag shows how many reaction shots they have ready. Someone’s about to come out of the depot door, so watch what happens.', hl: '#b-end', enter: (b) => { if (!has(b, 'visited')) b.G.flags.visitor = true; }, done: (b) => b.G.turn > 1 && has(b, 'visited') },
  { t: 'Finish it', d: 'Click him to see your options. Each button shows the chance to hit, the damage, and the chance it drops him. The list above says why.', skip: (b) => !b.foes().length, unit: (b) => b.foes()[0], done: (b) => !b.foes().length },
  { t: 'Into the depot', d: 'Hover over a tile next to a wall or crate: the pale panels are cover. Go through the door and work the terminal marked in gold.', next: 1, done: (b) => has(b, 'unlocked') },
  { t: 'Take the case', d: 'The strongroom door is open now. Walk over the case to pick it up. Joy’s Battering ram also goes straight through walls, if you prefer.', done: (b) => has(b, 'case') },
  { t: 'Drive away', d: 'Get all three onto the green tiles in the north-east. There’s something shiny in the storeroom next to the strongroom, if you fancy it. Undo and Rewind are top right if anything goes wrong.', next: 1, done: () => false },
];
export class Coach {
  constructor(b, o) { this.b = b; this.o = o; this.i = -1; this.el = document.querySelector('#coach'); b.G.flags.coach = true; b.hud.coaching = true; this.timer = setInterval(() => this.check(), 250); this.go(); }
  go() { this.i++; while (STEPS[this.i]?.skip?.(this.b)) this.i++; const s = STEPS[this.i]; if (!s) return this.stop(); s.enter?.(this.b); this.el.innerHTML = `<div><b>${s.t}</b><p>${say(s.d)}</p></div><div class="row"><button id="c-skip" class="ghost">Turn off guide</button>${s.next ? '<button id="c-next" class="go">Got it</button>' : ''}</div><i style="width:${((this.i + 1) / STEPS.length) * 100}%"></i>`; this.el.classList.add('show'); this.el.querySelector('#c-skip').onclick = () => this.stop(); const n = this.el.querySelector('#c-next'); if (n) n.onclick = () => this.go(); this.mark(); if (this.b.coachAt && this.i > 1) this.b.stage.look3(this.b.coachAt.x, this.b.coachAt.y, {}); }
  mark() {
    document.querySelectorAll('.coachhl').forEach((e) => e.classList.remove('coachhl')); const s = STEPS[this.i]; if (!s) return; if (s.hl) document.querySelector(s.hl)?.classList.add('coachhl');
    const p = s.tile?.(this.b), u = s.unit?.(this.b), at = p ? { x: p[0], y: p[1] } : u && { x: u.x, y: u.y }; this.b.coachAt = at; if (at && !this.b.busy) { this.b.goal = at; this.b.pin.visible = true; this.b.pin.position.set(at.x, 1.8, at.y); }
  }
  check() { if (this.b.dead) return this.stop(); if (this.b.busy) return; this.mark(); if (STEPS[this.i]?.done(this.b)) this.go(); }
  stop() { clearInterval(this.timer); this.b.hud.coaching = false; this.el.classList.remove('show'); document.querySelectorAll('.coachhl').forEach((e) => e.classList.remove('coachhl')); this.b.coachAt = null; if (!this.b.dead) { this.b.refresh(); delete this.b.G.flags.coach; } this.i = 99; }
}
