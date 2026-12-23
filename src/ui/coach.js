// Puts the guided mission on screen: one panel, one marker, one highlighted button.
import { lesson, refuse } from './lesson.js';

const $ = (s) => document.querySelector(s);
const TOUCH = globalThis.matchMedia?.('(pointer: coarse)').matches;
const say = (d) => (!TOUCH || !d ? d || '' : d.replace('Click the yellow square.', 'Tap the yellow square, then tap it again to confirm.').replace('Scroll to zoom in and out. Press Q or E to turn.', 'Pinch to zoom in and out. Twist two fingers to turn.').replace('When you point at a square', 'When you tap a square').replace('Point at a button to read what it does.', 'The “Weapons and items” screen explains each one.').replace(/\bClick\b/g, 'Tap').replace(/\bclick\b/g, 'tap'));

export class Coach {
  constructor(b) {
    this.b = b; b.coach = this; b.hud.coaching = true; b.hud.root.classList.add('guided'); this.el = $('#coach'); this.ack = new Set(); this.want = false; this.key = ''; b.moved = 0;
    this.point = document.createElement('div'); this.point.className = 'point'; this.point.textContent = TOUCH ? 'Tap here' : 'Click here'; this.point.hidden = true; b.hud.root.append(this.point);
    this.timer = setInterval(() => this.update(), 120); this.update();
  }
  get ui() { const b = this.b; return { sel: b.sel, tgt: b.tgt, mode: b.mode, moved: b.moved || 0, want: this.want, ack: this.ack }; }
  /** Work out what to say now, and redraw only if it changed. */
  update() {
    const b = this.b; if (b.dead || b.ended) return this.stop(); if (b.busy) { this.wait(); return; }
    const v = lesson(b.G, this.ui); if (!v) return this.stop(); this.v = v; this.hint(v);
    const key = `${b.G.ver}|${b.G.turn}|${v.id}|${v.say}|${v.more}|${JSON.stringify(v.marks)}`; if (key === this.key) return; const at = JSON.stringify([v.say, v.marks]), fresh = at !== this.at; this.key = key; this.at = at;
    this.el.innerHTML = `<header><span>${v.n ? `Step ${v.n} of ${v.of}` : 'Do this first'}</span><button id="c-skip">Turn off guide</button></header>${v.n ? `<i><b style="width:${(v.n / v.of) * 100}%"></b></i>` : ''}<h2>${v.title}</h2><p class="do">${say(v.say)}</p><p>${say(v.more)}</p>${v.next || v.marks.some((m) => m.main) ? `<div class="row">${v.next ? '' : '<button class="show" id="c-show">Show me where</button>'}${(v.next || []).map((t, i) => `<button class="${i ? 'no' : 'go'}" data-n="${i}">${t}</button>`).join('')}</div>` : ''}`;
    this.el.className = 'coach show'; const sh = $('#c-show'); if (sh) sh.onclick = () => b.frame(v); $('#c-skip').onclick = () => this.stop();
    this.el.querySelectorAll('[data-n]').forEach((q) => { q.onclick = () => { if (v.next.length > 1) this.want = q.dataset.n === '0'; this.ack.add(v.id); this.update(); }; });
    b.guide = { marks: v.marks, path: v.path }; b.drawGuide(); if (v.cover) b.showCover(...v.cover);
    if (fresh) { if (v.marks.length) b.frame(v); else if (v.home) { const c = b.crew(); b.frame({ marks: c.map((u) => ({ x: u.x, y: u.y })) }); } }
  }
  /** While people are moving, clear the pointers so nothing out of date is on screen. */
  wait() { if (this.key === 'busy') return; const watch = this.v?.id === 'end'; this.key = 'busy'; this.hint({}); this.el.classList.toggle('dim', !watch); if (watch) { this.el.querySelector('.do').textContent = 'Watch the door.'; this.el.querySelector('p:not(.do)').textContent = 'The enemy is moving now.'; } if (!watch) { this.b.guide = null; } this.b.drawGuide(); }
  hint(v) {
    const on = v.hl ? [...document.querySelectorAll(v.hl)].filter((e) => !e.closest('#coach')) : []; document.querySelectorAll('.coachhl').forEach((e) => { if (!on.includes(e)) e.classList.remove('coachhl'); }); on.forEach((e) => e.classList.add('coachhl'));
    const r = on[0]?.getBoundingClientRect(), z = on.at(-1)?.getBoundingClientRect(); this.point.hidden = !r || !!v.next; if (r && !v.next) { const side = innerWidth > 720 && on[0].matches('.tag'); this.point.classList.toggle('side', side); if (side) { this.point.style.transform = `translate(${r.right + 26}px,${(r.top + r.bottom) / 2}px) translate(0,-50%)`; return; } const w = this.point.offsetWidth / 2 + 6; this.point.style.transform = `translate(${Math.max(w, Math.min(innerWidth - w, (r.left + z.right) / 2))}px,${r.top - 8}px) translate(-50%,-100%)`; }
  }
  /** Called by the battle before it acts. Returns a reason to refuse, or nothing. */
  refuse(a) { const no = refuse(this.v, a); if (no) { this.el.classList.remove('nudge'); void this.el.offsetWidth; this.el.classList.add('nudge'); } return no && say(no); }
  stop() {
    clearInterval(this.timer); const b = this.b; this.point.remove(); b.hud.coaching = false; b.hud.root.classList.remove('guided'); this.el.className = 'coach'; document.querySelectorAll('.coachhl').forEach((e) => e.classList.remove('coachhl')); b.guide = null; b.coach = null;
    if (!b.dead) { b.drawGuide(); if (!b.ended) { delete b.G.flags.coach; b.refresh(); } }
  }
}
