// In-mission interface: crew tags, action bar, target card, floating labels, tips.
import { icon } from './icons.js';
import * as R from '../core/rules.js';
import { AP, WEAPONS, GEAR, ABILITIES, CREW, FOES, MODE_NAMES, MODE_HINTS, TIERS } from '../core/data.js';
import { usable, canTakedown, lockedDoors, canLeave, breachable } from '../core/game.js';
import { upcomingWave } from '../core/missions.js';
import { sfx } from '../audio.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const VOICE = { mudlark: ['Mudlark', 'Handler', '#f2b632'], vale: ['Dr Vale', 'Botanist', '#9be564'] };
const TIPS = {
  oppBad: ['An enemy used opportunity fire', 'Enemies with AP left shoot when you move where they can see. Red stripes show those squares. To stop it, use a smoke grenade, a dazzler, or burst fire on the enemy.'],
  oppGood: ['Your people used opportunity fire', 'Anyone with enough AP left for a snap shot fires when an enemy moves where they can see. The number next to the eye on each card shows how many shots they have.'],
  down: ['One of your people is down', 'Use a medkit on them within four turns and they get back up. If not, they miss the rest of this mission. They are always back for the next one.'],
  alarm: ['The alarm went off', 'This happens when an enemy who has seen you is still standing at the end of their turn. Now every enemy knows where to look for you.'],
};

export class Hud {
  constructor(root, o) {
    this.o = o; this.root = root; this.tags = new Map(); this.pops = []; this.radioQ = [];
    root.innerHTML = `
      <div class="floaters" id="floaters"></div>
      <section class="goals" id="goals" aria-label="Objectives"></section>
      <div class="topbar"><div class="turnbox" id="turnbox"></div><div class="tools">
        <button id="b-undo" class="tool" title="Undo move (Z)">${icon('undo')}<span>Undo</span></button>
        <button id="b-rewind" class="tool" title="Rewind to the start of this turn">${icon('rewind')}<span id="rw-n">Rewind</span></button>
        <button id="b-threat" class="tool" title="Show or hide the squares enemies can see (C)">${icon('eye')}<span>Enemy view</span></button>
        <button id="b-left" class="tool cam" title="Turn camera (Q)">${icon('left')}</button><button id="b-right" class="tool cam" title="Turn camera (E)">${icon('right')}</button><button id="b-top" class="tool cam" title="Straight down view (T)">${icon('top')}</button>
        <button id="b-menu" class="tool" title="Pause (Esc)">${icon('menu')}</button></div></div>
      <div class="banner" id="banner" aria-live="polite"></div><div class="toast" id="toast" role="status"></div>
      <div class="radio" id="radio" aria-live="polite"></div>
      <section class="coach" id="coach" aria-live="polite" aria-label="Guide"></section>
      <div class="dock"><div class="crew" id="crew"></div><div class="bar" id="bar"></div><div class="endbox" id="endbox"></div></div>
      <div class="sheet" id="ask" hidden></div>`;
    const b = (id, f) => $(id, root).addEventListener('click', f);
    b('#b-undo', () => this.b.undo()); b('#b-rewind', () => this.b.rewind()); b('#b-threat', () => this.b.toggleThreats()); b('#b-left', () => this.b.turnCam(1)); b('#b-right', () => this.b.turnCam(-1)); b('#b-top', () => this.b.topDown()); b('#b-menu', () => this.o.onPause());
    root.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && e.target.closest('button')) sfx('over'); });
  }
  attach(b) { this.b = b; this.clearTags(); this.root.hidden = false; for (const i of ['#banner', '#toast', '#radio', '#coach']) $(i, this.root).className = $(i, this.root).className.split(' ')[0]; this.render(); }
  detach() { this.root.hidden = true; this.clearTags(); this.radioQ = []; }
  blocked() { return !$('#ask', this.root).hidden || this.o.blocked(); }
  busy(on) { this.root.classList.toggle('busy', on); if (!on) this.render(); }
  crewChanged() { this.render(); }

  // --- static panels ------------------------------------------------------------------
  render() {
    const b = this.b; if (!b || b.dead) return; const G = b.G, u = b.unit();
    this.goals(); this.crew(); this.bar(u); this.end();
    $('#b-undo', this.root).disabled = !b.undoState || b.busy; $('#b-rewind', this.root).disabled = G.rewinds < 1 || b.busy; $('#rw-n', this.root).textContent = `Rewind ${G.rewinds}`; $('#b-threat', this.root).classList.toggle('on', b.threats);
    this.turnbox();
  }
  turnbox() {
    const G = this.b.G, w = upcomingWave(G), x = []; const foe = this.b.foeTurn;
    if (G.flags.limit) x.push(`${Math.max(0, G.flags.limit - G.turn + 1)} turns to the city`);
    if (G.mission === 'lamp') { x.push(`Upload ${Math.round(G.flags.sent)}%${G.flags.tripped ? ', no power' : ''}`); const s = G.props.find((p) => p.id === 'U'); x.push(`Transmitter ${s.hp}/${s.hpMax}`); if (w) x.push(`Next boat: ${w.side}, ${w.in === 0 ? 'this turn' : `${w.in} turn${w.in > 1 ? 's' : ''}`}`); }
    if (G.env.tunnel) x.push('In the tunnel');
    if (!G.alarm && G.mission !== 'lamp') x.push('Alarm not raised');
    $('#turnbox', this.root).innerHTML = `<b class="${foe ? 'foe' : ''}">${foe ? 'Enemy turn' : `Turn ${G.turn}`}</b>${x.map((t) => `<span>${t}</span>`).join('')}`;
  }
  goals() {
    const G = this.b.G, M = this.b.M, li = (o) => { const d = M.objectives.find((q) => q.id === o.id); return `<li class="${o.status} ${o.optional ? 'opt' : ''}"><i>${o.status === 'done' ? icon('tick') : o.status === 'failed' ? icon('cross') : ''}</i>${d.text}</li>`; };
    const need = G.objectives.filter((o) => !o.optional), opt = G.objectives.filter((o) => o.optional);
    $('#goals', this.root).innerHTML = `<h2>${M.name}</h2><ul>${need.map(li).join('')}</ul><h3>Optional aims</h3><ul>${opt.map(li).join('')}</ul>`;
  }
  crew() {
    const b = this.b, G = b.G, box = $('#crew', this.root);
    box.innerHTML = G.units.filter((u) => u.side === 'P').map((u) => {
      const C = CREW[u.kind], snap = WEAPONS[u.w.id].modes.snap?.ap, n = snap && u.w.ammo ? Math.floor(u.ap / snap) : 0, it = G.items.find((i) => i.carrier === u.id), col = `#${(C?.colour ?? 0x63f0c8).toString(16).padStart(6, '0')}`;
      const st = u.gone ? 'Out' : u.down ? `Down, ${u.bleed} turns` : u.turned ? `Yours for ${u.turned}` : u.cloak ? 'Vanished' : u.pinned ? 'Pinned' : it ? `Has the ${it.name.toLowerCase()}` : C?.role || 'Turned machine';
      return `<button class="tag ${u.id === b.sel ? 'on' : ''} ${u.down || u.gone ? 'out' : ''} ${u.ap < 2 ? 'spent' : ''}" data-u="${u.id}" style="--c:${col}" ${u.down || u.gone || u.dead ? 'disabled' : ''}>
        <span class="face">${this.o.portrait(u.kind)}</span><span class="who"><b>${u.name}</b><small>${st}</small>
        <span class="hp"><i style="width:${(u.hp / u.max) * 100}%"></i></span></span>
        <span class="nums"><b>${u.ap}</b><small>AP</small>${snap ? `<em class="${u.opp && n ? 'ready' : ''}" data-opp="${u.id}" role="button" tabindex="-1" title="${u.opp ? 'Opportunity fire is on. Click to turn it off.' : 'Opportunity fire is off. Click to turn it on.'}">${icon(u.opp ? 'eye' : 'hold')}${u.opp ? n : ''}</em>` : ''}</span></button>`;
    }).join('');
    box.querySelectorAll('[data-u]').forEach((q) => q.addEventListener('click', (e) => { const o = e.target.closest('[data-opp]'); if (o) { b.do({ type: 'opp', unit: o.dataset.opp }); return; } b.select(q.dataset.u, true); }));
  }
  live(id) { const f = this.b.figs.get(id), t = $(`#crew [data-u="${id}"]`, this.root); if (!t || !f) return; $('.hp i', t).style.width = `${(f.disp.hp / f.disp.max) * 100}%`; $('.nums b', t).textContent = f.disp.ap; }
  end() {
    const b = this.b, G = b.G, lv = canLeave(G), ready = b.crew().filter((u) => R.active(u) && u.opp && u.w.ammo > 0 && WEAPONS[u.w.id].modes.snap && u.ap >= WEAPONS[u.w.id].modes.snap.ap).length;
    $('#endbox', this.root).innerHTML = `${lv === 'some' ? `<button id="b-leave" class="leave">${icon('leave')}Leave now</button>` : ''}<button id="b-end" class="endturn" ${G.side !== 'P' ? 'disabled' : ''}><b>End turn</b><small>${ready ? `${ready} can react` : 'Nobody can react'}</small></button>`;
    $('#b-end', this.root).addEventListener('click', () => this.askEnd()); $('#b-leave', this.root)?.addEventListener('click', () => this.ask('Leave without everyone?', 'Anyone who is not on the green squares is left behind for this mission. They will be back for the next one.', 'Leave now', () => b.do({ type: 'leave' })));
  }
  askEnd() {
    const b = this.b; if (b.busy) return; const idle = b.crew().filter((u) => R.active(u) && !u.guest && !u.turned && u.ap === u.apMax);
    if (idle.length && this.o.settings.confirmEnd && b.G.mission !== 'lamp' && !this.coaching) this.ask('End the turn?', `${idle.map((u) => u.name).join(' and ')} ${idle.length > 1 ? 'haven’t' : 'hasn’t'} done anything yet. They will still use opportunity fire.`, 'End turn', () => b.endTurn()); else b.endTurn();
  }
  ask(t, d, ok, f) { const a = $('#ask', this.root); a.hidden = false; a.innerHTML = `<div class="card"><h2>${t}</h2><p>${d}</p><div class="row"><button class="ghost" id="ask-no">Not yet</button><button class="go" id="ask-yes">${ok}</button></div></div>`; $('#ask-yes').focus(); $('#ask-no').onclick = () => { a.hidden = true; }; $('#ask-yes').onclick = () => { a.hidden = true; f(); }; }

  bar(u) {
    const b = this.b, box = $('#bar', this.root), G = b.G; this.hot = {};
    if (!u || !R.active(u) || b.busy || G.side !== 'P') { box.innerHTML = ''; return; }
    const W = WEAPONS[u.w.id], t = b.tgt && b.unit(b.tgt); let keyN = 1;
    const btn = (o) => { const k = o.key ?? (keyN < 10 ? String(keyN++) : ''); if (k && !o.off) this.hot[k] = o.f; const id = `x${Math.random().toString(36).slice(2, 8)}`; (this.fns ||= {})[id] = o.f; return `<button class="act ${o.cls || ''} ${o.on ? 'on' : ''}" data-b="${o.i}" data-f="${id}" ${o.off ? 'disabled' : ''} title="${o.title || ''}"><kbd>${k}</kbd>${icon(o.i)}<b>${o.n}</b><small>${o.s || ''}</small></button>`; };
    this.fns = {}; let h = '';
    if (t && R.active(t) && G.seen.includes(t.id)) {
      const F = FOES[t.kind], adj = R.cheb(u.x, u.y, t.x, t.y) === 1; let note = '', parts = null; const modes = Object.entries(W.modes).filter(([m]) => m !== 'lob' && m !== 'line');
      h += modes.map(([m, d]) => { const o = R.shotOdds(G, u, t, m); if (!o) { note = 'No line of fire from here.'; return ''; } parts ||= o; const [lo, hi] = R.dmgRange(u, t, o), dry = u.w.ammo < (d.shots || 1); return btn({ i: m, n: `${o.pct}%`, s: `${MODE_NAMES[m]} · ${d.ap} AP`, cls: 'fire', title: MODE_HINTS[m], off: u.ap < d.ap || dry, f: () => b.do({ type: 'fire', unit: u.id, mode: m, at: t.id }) }).replace('</button>', `<span class="more">${d.shots ? `${d.shots}× ` : ''}${lo}–${hi} damage<br>${dry ? 'Reload first' : u.ap < d.ap ? 'Not enough AP' : `${R.killChance(u, t, o)}% to defeat`}</span></button>`); }).join('');
      if (W.modes.lob) h += btn({ i: 'lob', n: 'Lob', s: `${W.modes.lob.ap} AP`, off: u.ap < W.modes.lob.ap || u.w.ammo < 1, f: () => b.do({ type: 'fire', unit: u.id, mode: 'lob', x: t.x, y: t.y }) }); if (W.modes.line) h += btn({ i: 'line', n: 'Cut', s: `${W.modes.line.ap} AP`, off: u.ap < W.modes.line.ap || u.w.ammo < 1, f: () => b.do({ type: 'fire', unit: u.id, mode: 'line', x: t.x, y: t.y }) });
      if (adj && !u.guest) h += btn({ i: 'melee', n: canTakedown(u, t) ? 'Takedown' : 'Strike', s: `${AP.melee} AP`, cls: canTakedown(u, t) ? 'gold' : '', title: canTakedown(u, t) ? 'Defeats him at once. Makes no noise.' : '6 to 9 damage, minus armour.', off: u.ap < AP.melee, f: () => b.do({ type: 'melee', unit: u.id, at: t.id }) });
      const st = t.state === 'alert' ? (t.pinned ? 'Pinned' : WEAPONS[t.w.id].modes.snap && t.ap >= WEAPONS[t.w.id].modes.snap.ap ? 'Can shoot if you move' : 'Has seen you') : t.state === 'sus' ? 'Looking around' : 'Unaware';
      const why = parts ? parts.parts.slice(1).map(([n, v]) => `<li class="${v < 0 ? 'neg' : 'pos'}">${n} ${v > 0 ? '+' : '−'}${Math.abs(v)}</li>`).join('') : '';
      const hint = t.shield && parts && !parts.flank && !parts.unaware ? 'His shield stops most shots from the front. Attack from the side or behind, or use explosives.' : note || (canTakedown(u, t) ? 'He has not seen you, so a takedown will always work.' : F.blurb);
      box.innerHTML = `<div class="target"><div class="th"><b>${t.name}</b><span>${st}</span><span class="thp"><i style="width:${(t.hp / t.max) * 100}%"></i></span><span>${t.hp}/${t.max} HP${t.armour ? `, armour ${t.armour}` : ''}</span><button class="x" id="t-x" aria-label="Close">${icon('cross')}</button></div><ul>${why}</ul><p>${hint}</p><div class="acts">${h}</div></div>`;
      $('#t-x').onclick = () => { b.tgt = null; b.refresh(); };
    } else if (b.mode) {
      const m = b.mode, D = m.kind === 'gear' ? GEAR[m.gear] : m.kind === 'ability' ? ABILITIES[u.ability] : m.kind === 'fire' ? { name: MODE_NAMES[m.mode], blurb: MODE_HINTS[m.mode] } : m.kind === 'face' ? { name: 'Turn', blurb: 'Click a square to face it.' } : { name: 'Use', blurb: 'Click what to use.' }, free = m.kind === 'face' || (m.kind === 'gear' && D.throw) || m.kind === 'fire', none = !free && !b.modeTiles().length;
      box.innerHTML = `<div class="target place"><div class="th"><b>${D.name}</b><span>${none ? 'Nothing in reach' : free ? 'Click a square' : 'Click a highlighted square'}</span><button class="x" id="t-x" aria-label="Cancel">${icon('cross')}</button></div><p>${D.blurb}</p></div>`; $('#t-x').onclick = () => b.setMode(null);
    } else {
      const uses = usable(G, u), lock = lockedDoors(G, u)[0], A = ABILITIES[u.ability], dry = W.mag && u.w.ammo < W.mag;
      for (const p of uses) h += btn({ key: 'f', i: 'use', n: p.verb, s: `${p.ap} AP`, cls: 'gold wide', off: u.ap < p.ap, f: () => b.do({ type: 'use', unit: u.id, prop: p.id }) });
      if (lock) h += btn({ i: 'force', n: 'Force lock', s: `${AP.force} AP, noisy`, off: u.ap < AP.force, f: () => b.do({ type: 'force', unit: u.id, x: lock.x, y: lock.y }) });
      for (const m of ['lob', 'line']) if (W.modes[m]) h += btn({ i: m, n: MODE_NAMES[m], s: `${W.modes[m].ap} AP`, title: MODE_HINTS[m], off: u.ap < W.modes[m].ap || u.w.ammo < 1, f: () => b.setMode({ kind: 'fire', mode: m }) });
      if (A) h += btn({ i: u.ability, n: A.name, s: u.cd ? `Ready in ${u.cd}` : `${A.ap} AP`, cls: 'abil', title: A.blurb, off: u.cd > 0 || u.ap < A.ap, f: () => (A.target === 'self' ? b.do({ type: 'ability', unit: u.id }) : b.setMode({ kind: 'ability' })) });
      const count = {}; for (const g of u.gear) count[g] = (count[g] || 0) + 1;
      for (const g in count) { const c = { medkit: AP.heal, breach: AP.breach, mine: AP.mine }[g] || AP.throw; h += btn({ i: g, n: GEAR[g].name.replace(' grenade', '').replace(' charge', ''), s: `${c} AP${count[g] > 1 ? ` · ×${count[g]}` : ''}`, title: GEAR[g].blurb, off: u.ap < c, f: () => b.setMode({ kind: 'gear', gear: g }) }); }
      h += btn({ key: 'v', i: 'turn', n: 'Turn', s: `${AP.face} AP`, title: 'Turn to face a square. You can also right-click it.', off: u.ap < AP.face, f: () => b.setMode({ kind: 'face' }) });
      if (W.mag) h += btn({ key: 'r', i: 'reload', n: `${u.w.ammo}/${W.mag}`, s: dry ? `Reload · ${AP.reload} AP` : 'Loaded', cls: u.w.ammo < 1 ? 'warn' : '', off: !dry || u.ap < AP.reload, f: () => b.do({ type: 'reload', unit: u.id }) });
      const foes = b.foes().filter((e) => R.sight(G, u.x, u.y, e.x, e.y).n);
      box.innerHTML = `<div class="who2"><b>${W.kind || W.name}</b><span>${foes.length ? 'Click an enemy to attack, or a square to move.' : 'Click a square to move.'}</span></div><div class="acts">${h}</div>`;
    }
    box.querySelectorAll('[data-f]').forEach((q) => q.addEventListener('click', () => this.fns[q.dataset.f]()));
  }
  key(k) { this.hot?.[k]?.(); }
  confirm(f) { const c = $('#bar', this.root), old = $('#tapgo', this.root); old?.remove(); const b = el('<button id="tapgo" class="tapgo">Tap again, or here, to confirm</button>'); b.onclick = () => { b.remove(); f(); }; c.prepend(b); }

  // --- floating labels --------------------------------------------------------------------
  clearTags() { $('#floaters', this.root).innerHTML = ''; this.tags.clear(); this.pops = []; this.pathEl = null; this.oddsMap = null; }
  frame() {
    const b = this.b; if (!b || b.dead) return; const box = $('#floaters', this.root), S = b.stage;
    for (const [id, f] of b.figs) {
      let t = this.tags.get(id); const show = f.root.visible && !f.dead && !f.fell;
      if (!show) { if (t) t.style.display = 'none'; continue; }
      if (!t) { t = el('<div class="ut"><em></em><span class="b"><i></i></span><s></s></div>'); box.append(t); this.tags.set(id, t); }
      const p = S.project(f.root.position.x, f.h + 0.28, f.root.position.z); t.style.display = p.ok ? '' : 'none'; t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
      const k = `${f.side}${f.disp.hp}${f.disp.state}${f.disp.pinned}${id === b.sel}${id === b.tgt}${this.oddsMap?.get(id) ?? ''}`; if (t.k === k) continue; t.k = k;
      t.className = `ut ${f.side === 'P' ? 'p' : 'e'} ${id === b.sel ? 'sel' : ''} ${id === b.tgt ? 'tgt' : ''}`; t.querySelector('.b i').style.width = `${(f.disp.hp / f.disp.max) * 100}%`;
      const o = this.oddsMap?.get(id); t.querySelector('em').textContent = o != null ? `${o}%` : ''; t.querySelector('s').textContent = f.side === 'E' ? (f.disp.pinned ? 'pinned' : f.disp.state === 'sus' ? 'looking around' : f.disp.state === 'idle' ? 'unaware' : '') : f.disp.pinned ? 'pinned' : '';
    }
    for (const [id, g] of b.ghosts) { const k = `g${id}`; let t = this.tags.get(k); if (!t) { t = el('<div class="ghost" title="Last seen here">?</div>'); box.append(t); this.tags.set(k, t); } const p = S.project(g.x, 0.5, g.y); t.style.display = p.ok ? '' : 'none'; t.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`; }
    for (const k of this.tags.keys()) if (k[0] === 'g' && k.length < 6 && !b.ghosts.has(k.slice(1)) && !b.figs.has(k)) { this.tags.get(k).remove(); this.tags.delete(k); }
    const now = performance.now(); this.pops = this.pops.filter((q) => { const a = (now - q.t) / 1100; if (a >= 1) { q.el.remove(); return false; } const p = S.project(q.f.root.position.x, q.f.h + 0.35, q.f.root.position.z); q.el.style.transform = `translate(${p.x}px,${p.y - 14 - a * 38 - q.n * 24}px) translate(-50%,-100%) scale(${a < 0.12 ? 0.6 + a * 4 : 1.08 - a * 0.1})`; q.el.style.opacity = a > 0.7 ? (1 - a) / 0.3 : 1; return true; });
    if (this.pathAt && this.pathEl) { const p = S.project(this.pathAt.x, 0.2, this.pathAt.y); this.pathEl.style.transform = `translate(${p.x}px,${p.y + 20}px) translate(-50%,0)`; }
    this.drawMarks(box, b.guide ? b.guide.marks : b.goal && !this.coaching ? [{ ...b.goal, tall: true, main: true, soft: true }] : []);
  }
  /** Labels on things in the world. The main one sticks to the edge of the screen, with an arrow, when it is out of view. */
  drawMarks(box, list) {
    const els = this.mk ||= [], S = this.b.stage, W = innerWidth, H = innerHeight, small = W < 720; while (els.length < list.length) els.push(el('<div class="mk"><span></span><i></i></div>'));
    this.mainAt = null;
    els.forEach((e, i) => {
      const m = list[i]; if (!m) { e.style.display = 'none'; return; } if (!e.isConnected) box.append(e); e.style.display = ''; const t = e.firstChild; if (t.textContent !== m.label) t.textContent = m.label;
      const p = S.project(m.x, m.high ?? (m.tall ? (m.soft ? 1.95 : 2.5) : 0.75), m.y), x0 = small ? 60 : 90, x1 = W - x0, y0 = small ? 80 : 84, y1 = H - (small ? 250 : 170), off = p.x < x0 - 40 || p.x > x1 + 40 || p.y < y0 || p.y > y1; e.className = `mk ${m.main ? 'main' : ''} ${m.soft ? 'soft' : ''} ${off ? 'off' : ''}`;
      if (m.main) this.mainAt = p; else if (this.mainAt && Math.abs(this.mainAt.x - p.x) < 110 && Math.abs(this.mainAt.y - p.y) < 34) { e.style.display = 'none'; return; }
      if (off && !m.main) { e.style.display = 'none'; return; } if (!off) { e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; e.lastChild.style.transform = ''; return; }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = Math.atan2(p.y - cy, p.x - cx), k = Math.min((x1 - cx) / Math.abs(Math.cos(a) || 1e-6), (y1 - cy) / Math.abs(Math.sin(a) || 1e-6)); e.style.transform = `translate(${cx + Math.cos(a) * k}px,${cy + Math.sin(a) * k}px) translate(-50%,-50%)`; e.lastChild.style.transform = `rotate(${a}rad)`;
    });
  }
  pop(f, text, tone = '', lift = 0) { if (!f) return; const e = el(`<div class="pop ${tone}"></div>`); e.textContent = text; $('#floaters', this.root).append(e); const now = performance.now(), n = lift + this.pops.filter((q) => q.f === f && now - q.t < 420).length; this.pops.push({ f, el: e, t: now, n }); }
  path(p) {
    this.pathAt = p; if (!this.pathEl?.isConnected) { this.pathEl = el('<div class="pathtip"></div>'); $('#floaters', this.root).append(this.pathEl); } const e = this.pathEl;
    if (!p || (p.note != null && !p.note)) { e.style.display = 'none'; return; } e.style.display = '';
    e.innerHTML = p.note != null ? `<b class="${p.bad ? 'bad' : ''}">${p.note}</b>` : `<b>${p.cost} AP</b><span>${p.left} left</span>${p.opp ? `<span class="ok">${p.opp} automatic shot${p.opp > 1 ? 's' : ''}</span>` : '<span class="mid">no automatic shots</span>'}${p.seen ? '<b class="bad">Enemy will shoot</b>' : p.sight ? '<b class="warn">Enemy will see you</b>' : ''}`;
  }
  /** Hit chances on enemies, from here or from the tile under the pointer. */
  odds(o) {
    this.oddsMap = null; if (!o) return; const b = this.b, u = b.unit(), W = WEAPONS[u.w.id], mode = W.modes.snap ? 'snap' : null; if (!mode) return; this.oddsMap = new Map();
    for (const e of b.foes()) { if (o.only && e.id !== o.only) continue; const s = R.shotOdds(b.G, u, e, W.modes.aimed && o.only ? 'aimed' : mode, o.from.id ? u : { x: o.from.x, y: o.from.y }); if (s) this.oddsMap.set(e.id, s.pct); }
  }

  // --- messages ------------------------------------------------------------------------------
  toast(t) { const e = $('#toast', this.root); e.textContent = t; e.className = 'toast show'; clearTimeout(this.tt); this.tt = setTimeout(() => { e.className = 'toast'; }, 2400); }
  banner(t, s = '', tone = '') { const e = $('#banner', this.root); e.innerHTML = `<b>${t}</b><span>${s || ''}</span>`; e.className = `banner ${tone}`; void e.offsetWidth; e.classList.add('show'); clearTimeout(this.bt); this.bt = setTimeout(() => e.classList.remove('show'), 1700); }
  turn(side, n) { this.turnbox(); this.banner(side === 'E' ? 'Enemy turn' : `Turn ${n}`, side === 'E' ? 'Click to speed up' : '', side === 'E' ? 'bad thin' : 'thin'); }
  objective(e) { this.banner(e.status === 'done' ? (e.optional ? 'Optional aim done' : 'Objective done') : e.optional ? 'Optional aim failed' : 'Objective failed', e.text, e.status === 'done' ? 'good' : 'bad'); this.goals(); }
  upload() { this.turnbox(); }
  site(p, e) { this.turnbox(); this.toast(`${p.name} hit. ${e.hp} left.`); }
  // One panel, one message at a time, so nothing ever stacks up over the game.
  radio(who, text) { if (this.coaching) return; const [n, r, c] = VOICE[who]; this.say({ h: `<b style="--c:${c}">${n}<small>${r}</small></b>`, text, s: 2.6 + text.length * 0.05, radio: 1 }); }
  tip(k) { const T = TIPS[k], s = this.o.settings; if (!T || s.tips[k] || !s.showTips || this.coaching) return; s.tips[k] = 1; this.o.save(); this.say({ h: `<b>${T[0]}</b>`, text: T[1], s: 13 }); }
  met(k) { if (!this.o.settings.showTips || this.coaching) return; const F = FOES[k]; this.say({ pic: this.o.portrait(k), h: `<b>New enemy: ${F.name}</b>`, text: F.blurb, s: 9 }); }
  say(m) { this.radioQ.push(m); if (!this.radioOn) this.nextRadio(); }
  nextRadio() {
    const m = this.radioQ.shift(), e = $('#radio', this.root); clearTimeout(this.rt); if (!m) { this.radioOn = false; e.classList.remove('show'); return; } this.radioOn = true; if (m.radio) sfx('radio');
    e.innerHTML = `${m.pic ? `<span class="face">${m.pic}</span>` : ''}<div>${m.h}<p></p></div><button class="x" aria-label="Close">${icon('cross')}</button>`; e.querySelector('p').textContent = m.text; e.classList.add('show'); e.querySelector('button').onclick = () => this.nextRadio(); this.rt = setTimeout(() => this.nextRadio(), m.s * 1000);
  }
}
