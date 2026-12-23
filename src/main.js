import './ui/style.css';
import { Stage, Fog } from './view/stage.js';
import { Battle } from './view/battle.js';
import { Hideout, portraits } from './view/hideout.js';
import { Hud } from './ui/hud.js';
import { Coach } from './ui/coach.js';
import { icon } from './ui/icons.js';
import { MISSIONS } from './core/missions.js';
import { newGame } from './core/game.js';
import { CREW, WEAPONS, ARMOUR, GEAR, TIERS, ABILITIES, FOES, MODE_NAMES } from './core/data.js';
import { blocksSight, isLow } from './core/rules.js';
import * as audio from './audio.js';

const $ = (s) => document.querySelector(s), ui = $('#ui'), KEY = 'magpie-protocol-1';
const fresh = () => ({ done: {}, shiny: {}, kits: {}, tier: 0, mid: null, settings: { music: 0.5, sfx: 0.8, quality: 'auto', foeSpeed: 1.3, cine: true, confirmEnd: true, showTips: true, allOpen: false, tips: {}, met: {} } });
let P = fresh();
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) P = { ...P, ...s, settings: { ...P.settings, ...s.settings } }; } catch { /* storage may be unavailable */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* play on without saving */ } };
Object.assign(audio.vol, { music: P.settings.music, sfx: P.settings.sfx });

let stage, hud, battle = null, hide = null, coach = null, pics = {}, run = null, onBack = null;
const pic = (k) => (pics[k] ? `<img src="${pics[k]}" alt="" width="64" height="64">` : '');
const M = (id) => MISSIONS.find((m) => m.id === id);
const open = (i) => P.settings.allOpen || i === 0 || !!P.done[MISSIONS[i - 1].id] || !!P.done[MISSIONS[i].id];
const owned = (d) => !d.unlock || P.shiny[d.unlock];
const purse = (m, t) => Math.round(m.purse * TIERS[t].purse / 5) * 5;
const cost = (k) => WEAPONS[k.weapon].cost + ARMOUR[k.armour].cost + k.gear.reduce((a, g) => a + (g ? GEAR[g].cost : 0), 0);
const kit = (id) => structuredClone(P.kits[id] || CREW[id].kit);

function screen(html, cls = '') { ui.className = `screen ${cls}`; ui.innerHTML = html; ui.hidden = false; ui.scrollTop = 0; ui.querySelectorAll('button').forEach((b) => { b.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && audio.sfx('over')); b.addEventListener('click', () => audio.sfx('tap')); }); }
const on = (s, f) => ui.querySelectorAll(s).forEach((b) => b.addEventListener('click', () => f(b.dataset)));
function backdrop(v, id) { if (battle) { coach?.stop(); coach = null; battle.dispose(); battle = null; hud.detach(); } if (!hide) hide = new Hideout(stage, [], P.kits); hide.view(v, id); }

// --- title ------------------------------------------------------------------------------
function title() {
  backdrop('title'); audio.play('title'); audio.setTension(0); const started = Object.keys(P.done).length > 0, mid = P.mid && M(P.mid.G.mission); onBack = null;
  screen(`<div class="title"><h1>Magpie<br>Protocol</h1><p class="lede">A turn-based squad game. Lead a crew of five thieves who steal back what was taken.</p>
    <nav>${mid ? `<button class="tagbtn go" id="t-resume"><b>Resume ${mid.name}</b><small>Turn ${P.mid.G.turn}</small></button>` : ''}
    ${started ? `<button class="tagbtn ${mid ? '' : 'go'}" id="t-board"><b>Choose a mission</b><small>${Object.keys(P.done).length} of ${MISSIONS.length} done</small></button>` : `<button class="tagbtn ${mid ? '' : 'go'}" id="t-learn"><b>Learn to play</b><small>The first mission, step by step. About 10 minutes.</small></button><button class="tagbtn" id="t-board"><b>Choose a mission</b><small>Skip the lesson</small></button>`}
    <div class="minor"><button id="t-man">How to play</button><button id="t-set">Settings</button></div></nav></div>`, 'on-title');
  on('#t-resume', resume); on('#t-board', () => board()); on('#t-learn', () => launch({ mission: 'cold', tier: 0, drop: 0, kits: {}, guide: true })); on('#t-man', () => manual(title)); on('#t-set', () => settings(title));
}

// --- planning table -----------------------------------------------------------------------
function board(sel) {
  backdrop('board'); audio.play('title'); audio.setTension(0); onBack = title; const cur = sel || MISSIONS.find((m, i) => open(i) && !P.done[m.id])?.id || MISSIONS[0].id;
  screen(`<header class="bar1"><button class="back" id="back">${icon('left')}Title</button><h1>Choose a mission</h1><span class="shinies" title="Hidden items found">${MISSIONS.map((m) => `<i class="${P.shiny[m.id] ? 'got' : ''}">${icon('star')}</i>`).join('')}</span></header>
    <div class="jobs">${MISSIONS.map((m, i) => { const d = P.done[m.id], o = open(i); return `<button class="job ${m.theme} ${m.id === cur ? 'on' : ''}" data-m="${m.id}" ${o ? '' : 'disabled'}><canvas data-map="${m.id}" width="300" height="190"></canvas><span class="jt"><b>${m.name}</b><small>${m.place}</small><span>${o ? m.hook : `Finish ${MISSIONS[i - 1].name} first`}</span><em>${d ? `${icon('tick')}Done on ${TIERS[d.tier].name}, ${d.turns} turns` : o ? 'Not done yet' : `${icon('lock')}Locked`}</em></span></button>`; }).join('')}</div>`, 'on-board');
  ui.querySelectorAll('canvas[data-map]').forEach((c) => drawMap(c, M(c.dataset.map))); on('#back', title); on('.job', (d) => brief(d.m));
}
function drawMap(c, m, o = {}) {
  const g = c.getContext('2d'), w = m.map[0].length, h = m.map.length, s = Math.min(c.width / w, c.height / h), ox = (c.width - w * s) / 2, oy = (c.height - h * s) / 2, pal = { snow: ['#22345c', '#8fa9d8', '#dfe9f7'], orchard: ['#1c3a34', '#4fae7c', '#dff2e6'], train: ['#33222c', '#c98548', '#ffd9a0'], storm: ['#12343c', '#5b8f92', '#f0d58a'] }[m.theme];
  g.fillStyle = pal[0]; g.fillRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(0,0,0,.25)';
  const at = (x, y, f, k = 1) => { g.fillStyle = f; g.fillRect(ox + x * s + (s * (1 - k)) / 2, oy + y * s + (s * (1 - k)) / 2, s * k + 0.4, s * k + 0.4); };
  m.map.forEach((r, y) => [...r].forEach((ch, x) => { const mk = m.marks[ch], t = m.legend[ch] || (mk?.tile && m.legend[mk.tile]) || m.legend['.']; if (t.k === 'void') return; if (t.k === 'water') { at(x, y, '#0a2028'); return; } at(x, y, m.indoor.some(([a, b, q, z]) => x >= a && x <= q && y >= b && y <= z) ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.05)'); if (t.k === 'wall') at(x, y, pal[2]); else if (t.k === 'glass') at(x, y, '#8fe6ff', 0.6); else if (t.k === 'door') at(x, y, '#ffb04a', 0.8); else if (t.k === 'barrel') at(x, y, '#ff5a40', 0.6); else if (t.k === 'low' || t.k === 'tall') at(x, y, pal[1], t.k === 'tall' ? 0.85 : 0.6); if (ch === 'e') at(x, y, '#4ff0c0'); }));
  if (o.full) { g.font = `700 ${Math.max(13, s * 1.5)}px "Barlow Condensed"`; g.textAlign = 'center'; g.textBaseline = 'middle'; [1, 2].forEach((n) => { const p = []; m.map.forEach((r, y) => [...r].forEach((ch, x) => ch === String(n) && p.push([x, y]))); if (!p.length) return; const x = ox + (p.reduce((a, q) => a + q[0], 0) / p.length + 0.5) * s, y = oy + (p.reduce((a, q) => a + q[1], 0) / p.length + 0.5) * s; g.fillStyle = o.drop === n - 1 ? '#f2b632' : 'rgba(10,12,20,.8)'; g.beginPath(); g.arc(x, y, Math.max(11, s * 1.05), 0, 7); g.fill(); g.fillStyle = o.drop === n - 1 ? '#10131c' : '#fff'; g.fillText('AB'[n - 1], x, y + 1); }); }
}

// --- briefing --------------------------------------------------------------------------------
function brief(id, st = { tier: P.tier, drop: 0 }) {
  backdrop('board'); const m = M(id), T = TIERS[st.tier]; onBack = () => board(id); const prize = m.prize === 'gilt' ? 'gold outfits' : (WEAPONS[m.prize]?.kind || ARMOUR[m.prize].name).toLowerCase();
  screen(`<header class="bar1"><button class="back" id="back">${icon('left')}Missions</button><h1>${m.name}</h1><span>${m.place}</span></header><div class="brief"><section class="sheetp"><p class="big">${m.brief[0]}</p><p>${m.brief[1]}</p><p class="advice">${m.tip}</p>
    <h2>Where to start</h2><canvas id="bmap" width="720" height="${Math.round((720 * m.map.length) / m.map[0].length)}"></canvas><div class="two">${m.drops.map((d, i) => `<button class="opt ${st.drop === i ? 'on' : ''}" data-drop="${i}"><b>${'AB'[i]}. ${d.name}</b><small>${d.note}</small></button>`).join('')}</div></section>
    <section class="sheetp"><h2>Difficulty</h2><div class="three">${TIERS.map((t) => `<button class="opt ${st.tier === t.id ? 'on' : ''}" data-tier="${t.id}"><b>${t.name}</b><small>${t.blurb}</small></button>`).join('')}</div>
    <h2>Objectives</h2><ul class="objs">${m.objectives.filter((o) => !o.optional).map((o) => { const k = (o.tier || 0) > st.tier; return `<li class="${k ? 'off' : ''}"><i>${k ? '' : icon('tick')}</i>${o.text}${o.tier ? `<small>${TIERS[o.tier].name}${o.tier < 2 ? ' and up' : ''}</small>` : ''}</li>`; }).join('')}</ul>
    <h2>Optional aims</h2><ul class="objs opt">${m.objectives.filter((o) => o.optional).map((o) => `<li class="${P.done[id]?.opts?.[o.id] ? 'done' : ''}"><i>${P.done[id]?.opts?.[o.id] ? icon('star') : ''}</i>${o.text}${o.id === 'shiny' ? `<small>${P.shiny[id] ? 'Found' : `Unlocks ${prize}`}</small>` : ''}</li>`).join('')}</ul>
    <div class="row end"><button class="tagbtn" id="arm"><b>Choose weapons and items</b><small>${purse(m, st.tier)} to spend</small></button><button class="tagbtn go" id="go"><b>Start mission</b><small>With the current weapons and items</small></button></div>${id === 'cold' ? '<label class="chk"><input type="checkbox" id="guide" checked> Show me how to play, step by step</label>' : ''}</section></div>`, 'on-brief');
  drawMap($('#bmap'), m, { full: true, drop: st.drop }); on('#back', () => board(id)); const again = (o) => { const y = ui.scrollTop, g = $('#guide')?.checked; brief(id, { ...st, ...o }); ui.scrollTop = y; if ($('#guide') && g != null) $('#guide').checked = g; };
  on('[data-drop]', (d) => again({ drop: +d.drop })); on('[data-tier]', (d) => { P.tier = +d.tier; save(); again({ tier: +d.tier }); });
  const guide = $('#guide'); if (guide && P.done.cold) guide.checked = false; const cfg = () => ({ mission: id, ...st, guide: !!$('#guide')?.checked });
  on('#arm', () => armoury(cfg())); on('#go', () => { const c = cfg(), total = m.crew.reduce((a, q) => a + cost(kit(q)), 0); if (total > purse(m, st.tier)) return armoury(c); launch(c); });
}

// --- armoury --------------------------------------------------------------------------------------
function armoury(cfg, who) {
  const m = M(cfg.mission), kits = cfg.kits || Object.fromEntries(m.crew.map((c) => [c, kit(c)])); cfg.kits = kits; who ||= m.crew[0]; backdrop('crew', who); onBack = () => brief(cfg.mission, cfg);
  const total = m.crew.reduce((a, c) => a + cost(kits[c]), 0), cash = purse(m, cfg.tier), left = cash - total, k = kits[who], C = CREW[who], A = ABILITIES[C.ability], bar = (n, v) => `<span class="st"><small>${n}</small><i><b style="width:${Math.min(100, v)}%"></b></i></span>`;
  const weap = Object.entries(WEAPONS).filter(([, w]) => !w.hidden);
  screen(`<header class="bar1"><button class="back" id="back">${icon('left')}Briefing</button><h1>Weapons and items</h1><span class="cash ${left < 0 ? 'over' : ''}"><b>${left}</b> left of ${cash}</span></header>
    <div class="arm"><div class="tabs">${m.crew.map((c) => `<button class="tab ${c === who ? 'on' : ''}" data-who="${c}" style="--c:#${CREW[c].colour.toString(16).padStart(6, '0')}">${pic(c)}<b>${CREW[c].name}</b></button>`).join('')}</div>
    <section class="sheetp kit"><h2>${C.full}</h2><p>${C.role}. ${C.bio}</p><p class="advice"><b>${A.name}.</b> ${A.blurb}</p>
      <h3>Weapon</h3><div class="picks">${weap.map(([id, w]) => { const o = owned(w), d = (w.dmg[0] + w.dmg[1]) / 2; return `<button class="pick ${k.weapon === id ? 'on' : ''}" data-w="${id}" ${o ? '' : 'disabled'}><span><b>${w.kind}</b><small>${w.name}</small></span><em>${o ? w.cost : icon('lock')}</em><p>${o ? w.blurb : `Find the hidden item in ${M(w.unlock).name} to unlock this.`}</p>${o ? `<span class="sts">${bar('Damage', d * 6)}${bar('Range', w.opt * 5.5)}${bar('Speed', 118 - Math.min(...Object.values(w.modes).map((q) => q.ap)) * 9)}</span><small>${Object.entries(w.modes).map(([n, q]) => `${MODE_NAMES[n]} ${q.ap} AP`).join(', ')}</small>` : ''}</button>`; }).join('')}</div>
      <h3>Armour</h3><div class="picks">${Object.entries(ARMOUR).map(([id, a]) => `<button class="pick ${k.armour === id ? 'on' : ''}" data-a="${id}" ${owned(a) ? '' : 'disabled'}><span><b>${a.name}</b></span><em>${owned(a) ? a.cost || 'Free' : icon('lock')}</em><p>${owned(a) ? a.blurb : `Find the hidden item in ${M(a.unlock).name} to unlock this.`}</p></button>`).join('')}</div>
      <h3>Items <small>${k.gear.length} of 3. Click an item below to add it. Click a slot to empty it.</small></h3><div class="pockets">${[0, 1, 2].map((i) => `<button class="pocket" data-p="${i}" ${k.gear[i] ? '' : 'disabled'}>${k.gear[i] ? `${icon(k.gear[i])}<small>${GEAR[k.gear[i]].name}</small>` : '<small>Empty</small>'}</button>`).join('')}</div>
      <div class="picks small">${Object.entries(GEAR).map(([id, g]) => `<button class="pick" data-g="${id}" ${k.gear.length > 2 ? 'disabled' : ''}><span>${icon(id)}<b>${g.name}</b></span><em>${g.cost}</em><p>${g.blurb}</p></button>`).join('')}</div></section>
    <div class="row end stick"><button class="tagbtn" id="std"><b>Reset</b><small>Back to the standard weapons and items</small></button><button class="tagbtn go" id="go" ${left < 0 ? 'disabled' : ''}><b>${left < 0 ? 'Too expensive' : 'Start mission'}</b><small>${left < 0 ? `Remove ${-left} worth` : m.name}</small></button></div></div>`, 'on-arm');
  const re = () => { const y = $('.kit')?.scrollTop, z = ui.scrollTop; armoury(cfg, who); if ($('.kit')) $('.kit').scrollTop = y; ui.scrollTop = z; };
  on('#back', () => brief(cfg.mission, cfg)); on('[data-who]', (d) => armoury(cfg, d.who)); on('[data-w]', (d) => { k.weapon = d.w; hide.equip(who, d.w); re(); }); on('[data-a]', (d) => { k.armour = d.a; re(); }); on('[data-g]', (d) => { k.gear.push(d.g); re(); }); on('[data-p]', (d) => { k.gear.splice(+d.p, 1); re(); });
  on('#std', () => { for (const c of m.crew) { kits[c] = structuredClone(CREW[c].kit); hide.equip(c, kits[c].weapon); } re(); }); on('#go', () => { Object.assign(P.kits, structuredClone(kits)); save(); launch(cfg); });
}

// --- play ---------------------------------------------------------------------------------------------
function launch(cfg) { run = cfg; const m = M(cfg.mission), lo = Object.fromEntries(m.crew.map((c) => [c, cfg.kits?.[c] || kit(c)])); const { G, ev } = newGame({ mission: cfg.mission, tier: cfg.guide ? 0 : cfg.tier, drop: cfg.guide ? 0 : cfg.drop, guide: !!cfg.guide, loadout: lo, seed: cfg.seed }); begin(G, ev, cfg.guide); }
function resume() { const { G, cfg } = P.mid; run = cfg; const H = JSON.parse(JSON.stringify(G)); begin(H, [], !!H.flags.coach); }
function begin(G, ev, guide) {
  if (hide) { hide.dispose(); hide = null; } if (battle) { coach?.stop(); battle.dispose(); battle = null; } ui.hidden = true; ui.innerHTML = ''; onBack = null; const m = M(G.mission); audio.play(m.theme);
  hud.coaching = !!guide; hud.root.classList.toggle('guided', !!guide);
  battle = new Battle(stage, G, ev, { settings: P.settings, hud, save, onPause: pause, onEnd: (e) => debrief(e), autosave: (g) => { P.mid = { G: JSON.parse(JSON.stringify(g)), cfg: run }; save(); } });
  if (G.turn === 1 && ev.length) hud.banner(m.name, m.place, ''); if (guide) battle.ready.then(() => { coach = new Coach(battle); }); else if (G.turn === 1) battle.ready.then(() => hud.radio('mudlark', { cold: 'First, use the computer inside the depot to unlock the strongroom.', orchard: 'Dr Vale is in the lab in the north, behind a locked door.', train: 'The code machine is at the front of the train. Work your way forward.', lamp: 'Enemies arrive next turn. Put mines where the boats land, then get behind cover.' }[m.id]));
}
function pause() {
  if (!battle || battle.ended) return; const G = battle.G, m = battle.M; onBack = back;
  function back() { ui.hidden = true; ui.innerHTML = ''; onBack = null; }
  screen(`<div class="sheetp pausep"><h1>Paused</h1><p>${m.name}, turn ${G.turn}, ${TIERS[G.tier].name}. The game saves itself at the start of every turn.</p><div class="col"><button class="tagbtn go" id="p-b"><b>Continue</b></button><button class="tagbtn" id="p-m"><b>How to play</b></button><button class="tagbtn" id="p-s"><b>Settings</b></button><button class="tagbtn" id="p-r"><b>Restart the mission</b></button><button class="tagbtn" id="p-q"><b>Leave for the title screen</b><small>You can resume from this turn</small></button></div></div>`, 'on-pause');
  on('#p-b', back); on('#p-m', () => manual(pause)); on('#p-s', () => settings(pause)); on('#p-r', () => { P.mid = null; launch(run); }); on('#p-q', title);
}
function debrief(e) {
  const G = battle.G, m = battle.M, won = e.won; P.mid = null; audio.sfx(won ? 'win' : 'lose'); audio.setTension(0); const opts = {}; for (const o of G.objectives) if (o.optional && o.status === 'done' && won) opts[o.id] = 1;
  let prize = ''; const first = won && opts.shiny && !P.shiny[m.id];
  if (won) { const was = P.done[m.id]; P.done[m.id] = { tier: Math.max(G.tier, was?.tier ?? 0), turns: Math.min(G.turn, was?.turns ?? 99), opts: { ...was?.opts, ...opts } }; if (opts.shiny) P.shiny[m.id] = 1; if (first) prize = m.prize === 'gilt' ? 'gold outfits for the crew' : `the ${(WEAPONS[m.prize]?.kind || ARMOUR[m.prize].name).toLowerCase()}. You can now choose it before a mission`; }
  save(); const crew = m.crew.map((c) => [c, G.stats[c]]), mvp = [...crew].sort((a, b) => b[1].kills * 12 + b[1].dmg - (a[1].kills * 12 + a[1].dmg))[0][0], i = MISSIONS.indexOf(m), nx = MISSIONS[i + 1], n = Object.keys(opts).length;
  const tail = { cold: 'You have the case. The records inside are in code, and only Dr Vale can read them. Rescue her next.', orchard: 'Dr Vale is free. To read the records she needs a code machine, which is on a moving train.', train: 'You have the code machine and can read the records. Now send them to everyone.', lamp: 'The records are public, and everyone knows what Perpetua took. You have finished the story.' }[m.id];
  screen(`<div class="sheetp deb ${won ? 'won' : 'lost'}"><h1>${won ? 'Mission complete' : 'Mission failed'}</h1><p class="big">${won ? tail : `${e.why} ${G.tier ? 'You could try an easier difficulty.' : 'You could try a different starting point or different weapons.'}`}</p>
    <ul class="objs">${G.objectives.map((o) => { const d = m.objectives.find((q) => q.id === o.id); return `<li class="${o.status === 'done' ? 'done' : 'off'}"><i>${icon(o.status === 'done' ? (o.optional ? 'star' : 'tick') : 'cross')}</i>${d.text}${o.optional ? '<small>Optional</small>' : ''}</li>`; }).join('')}</ul>
    ${prize ? `<p class="advice"><b>Hidden item found: ${m.shiny}.</b> You unlocked ${prize}.</p>` : ''}
    <div class="stats">${crew.map(([c, s]) => `<div style="--c:#${CREW[c].colour.toString(16).padStart(6, '0')}">${pic(c)}<b>${CREW[c].name}</b><small>${s.kills} defeated, ${s.dmg} damage<br>${s.shots ? `${Math.round((s.hits / s.shots) * 100)}% of ${s.shots} shots hit` : 'No shots fired'}</small>${c === mvp && s.dmg ? '<em>Most effective</em>' : ''}</div>`).join('')}</div>
    <p>Finished in ${G.turn} turns. A good time is ${m.par}.</p>
    <div class="row end"><button class="tagbtn" id="d-a"><b>${won ? 'Play it again' : 'Try again'}</b></button>${won && nx ? `<button class="tagbtn go" id="d-n"><b>Next: ${nx.name}</b><small>${nx.hook}</small></button>` : `<button class="tagbtn go" id="d-b"><b>Back to missions</b></button>`}</div></div>`, 'on-deb');
  on('#d-a', () => brief(m.id, { tier: G.tier, drop: run?.drop || 0 })); on('#d-n', () => brief(nx.id)); on('#d-b', () => board());
}

// --- settings and manual ------------------------------------------------------------------------------------
function settings(back) {
  const s = P.settings, sl = (id, n) => `<label class="set"><span>${n}</span><input type="range" id="s-${id}" min="0" max="1" step="0.05" value="${s[id]}"></label>`, ck = (id, n, d) => `<label class="set"><span>${n}<small>${d}</small></span><input type="checkbox" id="s-${id}" ${s[id] ? 'checked' : ''}></label>`, op = (id, n, o) => `<label class="set"><span>${n}</span><select id="s-${id}">${o.map(([v, t]) => `<option value="${v}" ${String(s[id]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  onBack = back; screen(`<div class="sheetp pausep"><h1>Settings</h1>${sl('music', 'Music')}${sl('sfx', 'Sound effects')}${op('quality', 'Graphics', [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}${op('foeSpeed', 'Enemy turn speed', [[1, 'Normal'], [1.3, 'Brisk'], [2.2, 'Fast']])}${ck('cine', 'Slow motion', 'When a shot defeats an enemy')}${ck('confirmEnd', 'Check before ending a turn', 'Only when someone has not moved')}${ck('showTips', 'Tips', 'Each one shows once')}${ck('allOpen', 'Unlock all missions', 'Play them in any order')}
    <div class="row end"><button class="tagbtn" id="s-wipe"><b>Erase progress</b></button><button class="tagbtn go" id="s-ok"><b>Done</b></button></div></div>`, 'on-pause');
  for (const id of ['music', 'sfx', 'quality', 'foeSpeed', 'cine', 'confirmEnd', 'showTips', 'allOpen']) $(`#s-${id}`).addEventListener('input', (e) => { const t = e.target; s[id] = t.type === 'checkbox' ? t.checked : id === 'quality' ? t.value : +t.value; if (id === 'music' || id === 'sfx') { audio.vol[id] = s[id]; audio.setVol(); } if (id === 'quality') stage.setQuality(s.quality); save(); });
  on('#s-ok', back); let sure = false; on('#s-wipe', () => { if (!sure) { sure = true; $('#s-wipe b').textContent = 'Really erase it?'; return; } P = fresh(); save(); hide?.dispose(); hide = null; title(); });
}
function manual(back) {
  onBack = back; const foe = Object.entries(FOES).map(([k, f]) => `<div>${pic(k)}<b>${f.name}</b><small>${f.blurb}</small></div>`).join('');
  screen(`<div class="sheetp man"><header class="mh"><h1>How to play</h1><button class="tagbtn go" id="m-ok"><b>Close</b></button></header><div class="mcols">
    <article><h2>Action points (AP)</h2><p>Everything costs AP: 2 to move one square, 3 for a diagonal, 5 to 12 for a shot. You get all your AP back each turn. If you stop on a blue square you still have enough AP for opportunity fire. On an amber square you do not.</p></article>
    <article><h2>Opportunity fire</h2><p>If you leave AP unused, your people shoot on their own during the enemy’s turn when an enemy moves where they can see. Enemies do the same to you. Click the eye on a card to turn it off for that person.</p></article>
    <article><h2>Facing</h2><p>People only see what is in front of them. Use the Turn button, or right-click a square, to turn for 1 AP. An attack from behind is 15 more likely to hit, does half as much damage again and ignores armour.</p></article>
    <article><h2>Cover</h2><p>Stand next to crates and walls. When you point at a square, blue panels show the protected sides. Cover makes an enemy up to 45 less likely to hit you, but only from that side.</p></article>
    <article><h2>Staying unseen</h2><p>Yellow stripes show squares that an unaware enemy can see. If an enemy sees you, defeat them before you end your turn, or the alarm goes off. A takedown on an unaware enemy always works and makes no noise.</p></article>
    <article><h2>Breaking walls</h2><p>Most walls can be broken with breach charges, grenades, launchers, the beam cutter or Joy’s ability. Red barrels explode when shot. Glass breaks easily.</p></article>
    <article><h2>Chance to hit</h2><p>The number shown is the real chance. After a miss, your next shot is 10 more likely to hit, up to 30, until you hit something. Undo takes back a move if it did not reveal anything. Rewind takes back the whole turn.</p></article>
    <article><h2>When someone goes down</h2><p>You have four turns to use a medkit on them. If you do not, they miss the rest of the mission. Nobody is lost for good.</p></article></div>
    <h2>Keys</h2><dl class="keys"><dt>1–9</dt><dd>Action buttons</dd><dt>Tab</dt><dd>Next crew member</dd><dt>Enter</dt><dd>End turn</dd><dt>Z</dt><dd>Undo move</dd><dt>R</dt><dd>Reload</dd><dt>V</dt><dd>Turn to face a square</dd><dt>F</dt><dd>Use</dd><dt>C</dt><dd>Show what enemies can see</dd><dt>Q E</dt><dd>Turn camera</dd><dt>T</dt><dd>Straight down</dd><dt>WASD</dt><dd>Move camera</dd><dt>Space</dt><dd>Speed up the enemy turn</dd><dt>Esc</dt><dd>Cancel, pause</dd></dl>
    <h2>Enemies</h2><div class="foes">${foe}</div></div>`, 'on-man'); on('#m-ok', back);
}

// --- boot -------------------------------------------------------------------------------------------------------
function boot() {
  try { stage = new Stage($('#gl'), P.settings.quality); } catch (err) { $('#load').innerHTML = '<p>This game needs WebGL, and this browser has it switched off. Try another browser, or turn on hardware acceleration.</p>'; console.error(err); return; }
  pics = portraits([...Object.entries(CREW).map(([k, c]) => [k, c.kit.weapon]), ...Object.entries(FOES).map(([k, f]) => [k, f.weapon])]);
  hud = new Hud($('#hud'), { settings: P.settings, save, portrait: pic, onPause: pause, blocked: () => !ui.hidden }); $('#hud').hidden = true;
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => audio.wake(), { capture: true });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && onBack && !ui.hidden) { e.stopImmediatePropagation(); onBack(); } }, { capture: true });
  addEventListener('resize', () => { if (hide && ui.classList.contains('on-title')) hide.view('title'); });
  if (location.search.includes('dev')) window.__mp = { get b() { return battle; }, launch, stage, get P() { return P; }, brief, board, armoury, debrief, manual, settings, title };
  title(); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 700);
}
(document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(boot));
