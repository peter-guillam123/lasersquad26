// The guided first mission, as plain logic. lesson(G, ui) looks at the real game and
// says exactly one thing to do next. It never touches the page, so a test can follow
// its instructions literally and check that they lead to a win.
import * as R from '../core/rules.js';
import { AP, WEAPONS } from '../core/data.js';
import { canTakedown, inExit, usable } from '../core/game.js';

const { active, cheb, dist } = R;
const crew = (G) => G.units.filter((u) => u.side === 'P' && !u.gone && !u.dead);
const up = (G) => crew(G).filter(active);
const by = (G, id) => G.units.find((u) => u.id === id);
const foe = (G, tag) => G.units.find((u) => u.tag === tag);
const gone = (G, tag) => { const u = foe(G, tag); return !u || u.dead; };
const seen = (G, u) => !!u && active(u) && G.seen.includes(u.id);
const names = (l) => l.map((u) => u.name).join(l.length > 2 ? ', ' : ' and ');
const CASE = [6, 9], EXIT = [22, 2], DOOR = [14, 11], ITEM = [6, 5];

/** The full walk to a square, and how far along it this person can get this turn. */
function walk(G, u, x, y) {
  const all = R.reach(G, u, 500, true), now = R.reach(G, u, u.ap, true), i = R.idx(G, x, y);
  if (all.cost[i] < 0) return null;
  const path = R.pathTo(G, all, x, y); let to = null;
  for (const [a, b] of path) { const k = R.idx(G, a, b); if (now.cost[k] > 0 && !now.block[k]) to = [a, b]; }
  return { cost: all.cost[i], to, there: !!to && to[0] === x && to[1] === y };
}
const nearest = (G, x, y, from = up(G)) => from.map((u) => [u, u.x === x && u.y === y ? 0 : walk(G, u, x, y)?.cost ?? 999]).sort((a, b) => a[1] - b[1])[0]?.[0];

// --- the kinds of instruction -------------------------------------------------------
const card = (u, o) => ({ ...o, say: `Click ${u.name}’s card.`, hl: `[data-u="${u.id}"]`, want: { select: u.id } });
const endTurn = (G, o, why) => { const rest = up(G).filter((u) => u.ap >= 6 && u.id !== o.who && !inExit(G, u)); return { ...o, say: 'Click End turn.', more: why + (rest.length && G.turn > 1 ? ` ${names(rest)} can still move first if you like.` : ''), hl: '#b-end', want: { type: 'end' }, marks: [] }; };
function move(G, ui, u, x, y, o) {
  const w = walk(G, u, x, y); o = { ...o, who: u.id };
  if (!w?.to) return endTurn(G, o, `${u.name} does not have enough AP to go further this turn.`);
  const on = (o.also || []).find((m) => m.x === w.to[0] && m.y === w.to[1]);
  const marks = [{ x: w.to[0], y: w.to[1], label: on ? `${on.label}: move here` : 'Move here', main: true }, ...(o.also || []).filter((m) => m !== on)];
  if (ui.sel !== u.id) return { ...card(u, o), marks };
  return { ...o, say: 'Click the yellow square.', more: w.there ? o.more : `${o.more} It is too far for one turn, so this is the first part of the way.`, marks, path: [u.id, ...w.to], want: { type: 'move', unit: u.id, x: w.to[0], y: w.to[1] } };
}
/** Stand behind someone who has not seen you, then use Takedown. */
function sneak(G, ui, u, e, x, y, o) {
  if (!canTakedown(u, e)) return move(G, ui, u, x, y, { ...o, also: seen(G, e) ? [{ x: e.x, y: e.y, label: 'Guard', tall: true }] : [] });
  o = { ...o, who: u.id, marks: [{ x: e.x, y: e.y, label: 'Guard', tall: true }] };
  if (u.ap < AP.melee) return endTurn(G, o, `A takedown costs ${AP.melee} AP and ${u.name} has ${u.ap}.`);
  if (ui.sel !== u.id) return card(u, o);
  if (ui.tgt !== e.id) return { ...o, say: 'Click the guard.', marks: [{ x: e.x, y: e.y, label: 'Click him', tall: true, main: true }], want: { target: e.id } };
  return { ...o, say: 'Click Takedown.', hl: '.act[data-b="melee"]', want: { type: 'melee', unit: u.id, at: e.id } };
}
const shot = (G, u, e) => Object.entries(WEAPONS[u.w.id].modes).filter(([m, d]) => m !== 'lob' && m !== 'line' && d.ap <= u.ap && u.w.ammo >= (d.shots || 1)).map(([m]) => [m, R.shotOdds(G, u, e, m)]).filter(([, q]) => q).sort((a, b) => b[1].pct - a[1].pct)[0];
function shoot(G, ui, e, o) {
  const can = up(G).filter((u) => shot(G, u, e)), u = can.find((q) => q.id === ui.sel) || can.sort((a, b) => shot(G, b, e)[1].pct - shot(G, a, e)[1].pct)[0];
  if (!u) return null;
  o = { ...o, who: u.id, marks: [{ x: e.x, y: e.y, label: 'Guard', tall: true }] };
  if (ui.sel !== u.id) return card(u, o);
  if (ui.tgt !== e.id) return { ...o, say: 'Click the guard.', marks: [{ x: e.x, y: e.y, label: 'Click him', tall: true, main: true }], want: { target: e.id } };
  return { ...o, say: 'Click one of the shot buttons.', more: 'The big number is the chance to hit. An aimed shot is more accurate than a snap shot, but costs more AP.', hl: '.act.fire:not(:disabled)', want: { type: 'fire', unit: u.id, at: e.id, mode: shot(G, u, e)[0] } };
}
const info = (o) => ({ ...o, next: ['Next'], want: { next: true } });

// --- the steps, in order ------------------------------------------------------------
// firm: read from the game itself, so undoing a move also takes the lesson back.
export const STEPS = [
  { id: 'goal', view: () => info({ title: 'Your goal', say: 'Steal the case. It is in this locked room.', more: 'This mission shows you how to play, one step at a time.', marks: [{ x: CASE[0], y: CASE[1], label: 'The case', main: true }] }) },
  { id: 'exit', view: () => info({ title: 'Your goal', say: 'Then get all three of your people to the exit.', more: 'The green squares are the exit. The mission is won when everyone is standing on them.', marks: [{ x: EXIT[0], y: EXIT[1], label: 'The exit', main: true }] }) },
  { id: 'camera', done: (G, ui) => ui.moved > 1.5, view: () => ({ ...info({ title: 'Moving the view', say: 'Drag the ground to move the view.', more: 'Scroll to zoom in and out. Press Q or E to turn.' }), marks: [], home: true }) },
  { id: 'crew', done: (G, ui) => ui.sel === 'secret', view: (G) => ({ ...card(by(G, 'secret'), { title: 'Your people' }), more: 'You control three people: Gold, Secret and Joy. In your turn you can use all of them, in any order.', marks: [], home: true }) },
  { id: 'sight', view: (G) => { const e = foe(G, 'first'); return info({ title: 'What a guard can see', say: 'This guard has his back to you, so he has not seen you.', more: 'The yellow stripes show the squares he can see. If you step on one, he will notice you.', marks: [{ x: e.x, y: e.y, label: 'Guard', tall: true, main: true }] }); } },
  { id: 'behind', firm: (G) => gone(G, 'first') || cheb(by(G, 'secret').x, by(G, 'secret').y, foe(G, 'first').x, foe(G, 'first').y) === 1, view: (G, ui) => move(G, ui, by(G, 'secret'), 12, 15, { title: 'Move behind the guard', more: 'Moving uses action points (AP): 2 for each square, 3 for a diagonal. The card shows how many Secret has left. You get them all back next turn.', also: [{ x: foe(G, 'first').x, y: foe(G, 'first').y, label: 'Guard', tall: true }] }) },
  { id: 'takedown', firm: (G) => gone(G, 'first'), view: (G, ui) => sneak(G, ui, by(G, 'secret'), foe(G, 'first'), 12, 15, { title: 'Takedown', more: 'You can use Takedown when you are next to a guard who has not seen you. It always works, and nobody hears it.' }) },
  { id: 'opp', view: () => info({ title: 'Opportunity fire', say: 'If you leave AP unused, your people can shoot during the enemy’s turn.', more: 'When an enemy moves where one of your people can see, that person fires by themselves. Each shot uses some of their leftover AP.', marks: [] }) },
  { id: 'watch', firm: (G) => G.turn > 1 || (by(G, 'gold').x === 9 && by(G, 'gold').y === 15), view: (G, ui) => move(G, ui, by(G, 'gold'), 9, 15, { title: 'Get ready for a guard', more: 'A guard is about to come out of the door. From the yellow square, Gold can see the door and still has enough AP to shoot.', also: [{ x: DOOR[0], y: DOOR[1], label: 'Door' }] }) },
  { id: 'facing', view: (G) => info({ title: 'Facing', say: 'People only see what is in front of them.', more: 'The arrow at a person’s feet shows which way they face. Gold is facing the door. To turn someone, click Turn and then a square. It costs 1 AP.', marks: [{ x: by(G, 'gold').x, y: by(G, 'gold').y, label: 'Gold', tall: true, main: true }, { x: DOOR[0], y: DOOR[1], label: 'Door' }] }) },
  { id: 'end', firm: (G) => G.turn > 1, view: (G) => ({ ...endTurn(G, { title: 'End your turn' }, 'The enemy moves next. The number next to the eye on each card is how many automatic shots that person can fire.'), marks: [{ x: DOOR[0], y: DOOR[1], label: 'Watch this door' }] }) },
  { id: 'after', view: (G) => info({ title: 'That was opportunity fire', say: 'The guard moved where your people could see him, so they fired.', more: 'Enemies can do the same to you. Red stripes show squares where an enemy is ready to shoot you if you move.', marks: seen(G, foe(G, 'visitor')) ? [{ x: foe(G, 'visitor').x, y: foe(G, 'visitor').y, label: 'Guard', tall: true, main: true }] : [] }) },
  { id: 'shoot', firm: (G) => G.turn > 1 && gone(G, 'visitor'), when: (G) => seen(G, foe(G, 'visitor')), view: (G, ui) => shoot(G, ui, foe(G, 'visitor'), { title: 'Shoot the guard', more: 'He is hurt but still standing. Finish him off.' }) || endTurn(G, { title: 'Shoot the guard' }, 'Nobody has a shot left this turn. You get your AP back next turn.') },
  { id: 'cover', view: () => info({ title: 'Cover', say: 'Stand next to crates and walls. They make you harder to hit.', more: 'When you point at a square, blue panels show which sides are protected. This square is protected from the north.', marks: [{ x: 16, y: 14, label: 'Protected square', main: true, high: 1.9 }], cover: [16, 14] }) },
  { id: 'undo', view: (G) => info({ title: 'Mistakes', say: 'Undo takes back your last move.', more: `Rewind takes back the whole turn. You can use Rewind ${G.rewinds} times in this mission. From here on you can move whoever you like, and this panel will keep telling you what to do next.`, marks: [], hl: '#b-undo, #b-rewind' }) },
  { id: 'second', when: (G) => !G.flags.unlocked && seen(G, foe(G, 'second')) && foe(G, 'second').state !== 'alert', view: (G) => { const e = foe(G, 'second'); return info({ title: 'Another guard', say: 'This guard has not seen you either.', more: 'Your people stop walking when they first see an enemy, so that you can decide what to do. For now, stay behind him and carry on.', marks: [{ x: e.x, y: e.y, label: 'Guard', tall: true, main: true }] }); } },
  { id: 'computer', firm: (G) => !!G.flags.unlocked, view: (G, ui) => {
    const at = up(G).filter((u) => usable(G, u).some((p) => p.id === 'D')), u = at.find((q) => q.id === ui.sel) || at[0], o = { title: 'Unlock the strongroom', more: 'The case is behind a locked door. This computer opens it.' };
    if (!u) { const w = active(by(G, 'secret')) ? by(G, 'secret') : nearest(G, 13, 10), t = R.tile(G, w.x, w.y); return move(G, ui, w, 13, 10, { ...o, more: 'The case is behind a locked door. The computer that opens it is inside the building, so go in through this door.', also: t.in ? [{ x: 12, y: 10, label: 'Computer' }] : [{ x: DOOR[0], y: DOOR[1], label: 'Door' }] }); }
    const m = { ...o, who: u.id, marks: [{ x: 12, y: 10, label: 'Computer', tall: true }] };
    if (u.ap < AP.interact) return endTurn(G, m, `Using the computer costs ${AP.interact} AP and ${u.name} has ${u.ap}.`);
    return ui.sel !== u.id ? card(u, m) : { ...m, say: 'Click Unlock the strongroom.', hl: '.act[data-b="use"]', want: { type: 'use', unit: u.id, prop: 'D' } }; } },
  { id: 'defeat2', firm: (G) => gone(G, 'second'), view: (G, ui) => sneak(G, ui, active(by(G, 'secret')) ? by(G, 'secret') : nearest(G, 13, 7), foe(G, 'second'), 13, 7, { title: 'Defeat the second guard', more: 'Do the same as before: stand behind him and use Takedown. You could also shoot him. A shot does double damage to someone who has not seen you.' }) },
  { id: 'alarm', view: () => info({ title: 'The alarm', say: 'If a guard sees you, defeat him before you end your turn.', more: 'If you do not, he raises the alarm and every guard comes for you. The alarm is switched off in this mission, but not in the others.', marks: [] }) },
  { id: 'case', firm: (G) => G.items.some((i) => i.id === 'V' && i.carrier), view: (G, ui) => { const i = G.items.find((q) => q.id === 'V'); return move(G, ui, nearest(G, i.x, i.y), i.x, i.y, { title: 'Take the case', more: 'The strongroom is open. Walk onto the case to pick it up.', also: [{ x: i.x, y: i.y, label: 'The case' }] }); } },
  { id: 'buttons', view: () => info({ title: 'Items and abilities', say: 'These buttons are the selected person’s ability and items.', more: 'The green button is an ability only they have. The others are items such as grenades and medkits. Point at a button to read what it does.', marks: [], hl: '#bar .acts' }) },
  { id: 'item', when: (G) => !G.flags.shiny && !gone(G, 'last'), view: () => ({ ...info({ title: 'Optional aim', say: 'There is a hidden item in the next room. Do you want it?', more: 'You do not need it to win. It unlocks a new weapon. Every mission has one hidden item.', marks: [{ x: ITEM[0], y: ITEM[1], label: 'Hidden item', main: true }] }), next: ['Get it', 'Skip it'] }) },
  { id: 'fetch', when: (G, ui) => ui.want && !G.flags.shiny && !gone(G, 'last'), view: (G, ui) => move(G, ui, nearest(G, ...ITEM), ...ITEM, { title: 'Get the hidden item', more: 'Walk onto the item to pick it up.', also: [{ x: ITEM[0], y: ITEM[1], label: 'Hidden item' }] }) },
  { id: 'defeat3', firm: (G) => gone(G, 'last'), view: (G, ui) => sneak(G, ui, nearest(G, 19, 6), foe(G, 'last'), 19, 6, { title: 'Defeat the last guard', more: 'He is outside, near the exit, with his back to you. You can use Takedown again, or shoot him.' }) },
  { id: 'leave', view: (G, ui) => {
    const left = up(G).filter((u) => !inExit(G, u)), free = G.exit.filter(([x, y]) => !crew(G).some((u) => u.x === x && u.y === y)), spot = (u) => [...free].sort((a, b) => b[1] - a[1] || dist(...a, u.x, u.y) - dist(...b, u.x, u.y))[0], o = { title: 'Go to the exit', more: `Everyone must be standing on the green squares. Still to come: ${names(left)}.`, also: [{ x: EXIT[0], y: EXIT[1], label: 'The exit' }] };
    if (!left.length) return endTurn(G, o, 'Everyone is there.');
    const can = left.filter((u) => walk(G, u, ...spot(u))?.to), u = can.find((q) => q.id === ui.sel) || can[0]; if (!u) return endTurn(G, o, 'Nobody can go further this turn.');
    return move(G, ui, u, ...spot(u), o); } },
];
const FREE = STEPS.findIndex((s) => s.id === 'undo');
const at = (id) => STEPS.findIndex((s) => s.id === id);

/** Things that can go wrong, which matter more than the next step. */
function trouble(G, ui) {
  const hurt = crew(G).find((u) => u.down), kit = hurt && nearest(G, hurt.x, hurt.y, up(G).filter((u) => u.gear.includes('medkit')));
  if (kit) {
    const o = { title: `${hurt.name} is down`, more: `Use a medkit within ${hurt.bleed} turns, or ${hurt.name} is out of this mission.`, who: kit.id, marks: [{ x: hurt.x, y: hurt.y, label: hurt.name, tall: true }] };
    if (cheb(kit.x, kit.y, hurt.x, hurt.y) > 1) { const spots = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const w = (x || y) && walk(G, kit, hurt.x + x, hurt.y + y); if (w && !G.units.some((q) => active(q) && q.x === hurt.x + x && q.y === hurt.y + y)) spots.push([w.cost, hurt.x + x, hurt.y + y]); } spots.sort((a, b) => a[0] - b[0]); if (spots[0]) return move(G, ui, kit, spots[0][1], spots[0][2], { ...o, also: o.marks }); } else {
      if (kit.ap < AP.heal) return endTurn(G, o, `A medkit costs ${AP.heal} AP and ${kit.name} has ${kit.ap}.`);
      if (ui.sel !== kit.id) return card(kit, o);
      if (ui.mode?.gear !== 'medkit') return { ...o, say: 'Click Medkit.', hl: '.act[data-b="medkit"]', want: { tool: 'medkit' } };
      return { ...o, say: `Click ${hurt.name}.`, marks: [{ x: hurt.x, y: hurt.y, label: 'Click here', main: true }], want: { type: 'gear', unit: kit.id, gear: 'medkit', at: hurt.id } };
    }
  }
  const e = G.units.filter((u) => u.side === 'E' && u.state === 'alert' && seen(G, u))[0];
  return e ? shoot(G, ui, e, { title: 'A guard has seen you', more: 'Shoot him before you do anything else.' }) : null;
}

/** ui: { sel, tgt, mode, moved, want, ack: Set of finished step ids } */
export function lesson(G, ui) {
  if (G.status !== 'active') return null;
  let from = -1; STEPS.forEach((s, i) => { if (s.firm?.(G)) from = i; });
  for (let i = from + 1; i < STEPS.length; i++) {
    const s = STEPS[i]; if (ui.ack.has(s.id)) continue;
    if (s.done?.(G, ui)) { ui.ack.add(s.id); continue; }
    if (s.when && !s.when(G, ui)) continue;
    const bad = i > at('shoot') ? trouble(G, ui) : null, v = bad || s.view(G, ui);
    return { ...v, id: bad ? 'trouble' : s.id, n: bad ? 0 : i + 1, of: STEPS.length, strict: i <= FREE, marks: v.marks || [] };
  }
  return null;
}
/** During the first part, only the thing asked for works. Returns a reason, or nothing if it is fine. */
export function refuse(v, a) {
  if (!v?.strict) return null; const w = v.want;
  if (w.next) return 'Read the yellow panel, then click Next.';
  if (v.id === 'shoot' && ['fire', 'melee', 'reload', 'face', 'move', 'target', 'select'].includes(a.type)) return null;
  if (w.type === a.type && (a.type === 'end' || (a.unit === w.unit && (a.type !== 'move' || (a.x === w.x && a.y === w.y)) && (a.type !== 'melee' || a.at === w.at)))) return null;
  if (a.type === 'select' && (w.select ? a.unit === w.select : true)) return null;
  if (a.type === 'target' && (w.target === a.unit || w.at === a.unit)) return null;
  return v.say;
}
