// The cast. Two families that should never be confused, even as thumbnails from above:
// the crew are thieves in magpie colours, slim and sharp, black tailcoats and white wing flashes,
// beaked half-masks and one accent each. Perpetua's people are heavy, round and closed: burgundy
// greatcoats, brass trim and bell helmets with a coin slot where a face should be.
import { BufferGeometry, BufferAttribute } from 'three';
import { Sculpt } from './sculpt.js';
import { CREW } from '../core/data.js';

export const BONES = ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR', 'tL', 'tR', 'tB', 'tB2', 'cB', 'cB2', 's1', 's2'];
const NIGHT = 0x232843, NIGHT2 = 0x141726, WHITE = 0xf1f3f8, WINE = 0x86202f, WINE_D = 0x4a1220, SOOT = 0x1c1519, BRASS = 0xd9a24a, SLOT = 0xff5a2c, STEEL = 0x59616f;
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const abs = Math.abs, PI = Math.PI, mix = (a, b, t) => a + (b - a) * t;

const BASE = { s: 1, dy: 0, sh: 0.19, ch: [0.165, 0.115], wa: [0.115, 0.085], hp: [0.135, 0.105], arm: 1, leg: 1, hs: 1.14, n: 2.3, stance: 0.1 };
export const BUILD = {
  gold: { ...BASE, s: 1.02, dy: 0.03, sh: 0.2, ch: [0.172, 0.118] },
  secret: { ...BASE, s: 0.95, sh: 0.165, ch: [0.142, 0.105], wa: [0.1, 0.08], arm: 0.88, leg: 0.9 },
  joy: { ...BASE, s: 1.03, dy: -0.03, sh: 0.255, ch: [0.225, 0.155], wa: [0.175, 0.13], hp: [0.175, 0.13], arm: 1.4, leg: 1.28, hs: 1.12, n: 2.6, stance: 0.135 },
  sorrow: { ...BASE, s: 1.05, dy: 0.08, sh: 0.178, ch: [0.15, 0.105], wa: [0.103, 0.08], arm: 0.88, leg: 0.9, hs: 1.06 },
  silver: { ...BASE, s: 0.93, dy: -0.03, sh: 0.178, ch: [0.16, 0.12], wa: [0.13, 0.1], arm: 1, leg: 1.05, hs: 1.24 },
  vale: { ...BASE, s: 0.95, sh: 0.165, ch: [0.143, 0.105], arm: 0.88, leg: 0.9, hs: 1.18 },
  guard: { ...BASE, s: 1, sh: 0.23, ch: [0.21, 0.155], wa: [0.19, 0.145], hp: [0.195, 0.15], arm: 1.25, leg: 1.2, hs: 1.2, n: 2.6, stance: 0.12 },
  warden: { ...BASE, s: 1.07, sh: 0.275, ch: [0.25, 0.18], wa: [0.23, 0.17], hp: [0.23, 0.17], arm: 1.5, leg: 1.4, hs: 1.22, n: 2.8, stance: 0.145 },
  longcoat: { ...BASE, s: 1.1, dy: 0.1, sh: 0.175, ch: [0.15, 0.115], wa: [0.13, 0.1], hp: [0.15, 0.115], arm: 0.9, leg: 0.9, hs: 1.06 },
  ox: { ...BASE, s: 1.2, dy: -0.06, sh: 0.36, ch: [0.32, 0.24], wa: [0.27, 0.21], hp: [0.24, 0.18], arm: 1.95, leg: 1.75, hs: 1.05, n: 3.4, stance: 0.18 },
  registrar: { ...BASE, s: 1.24, dy: 0.08, sh: 0.255, ch: [0.22, 0.15], wa: [0.17, 0.13], hp: [0.19, 0.14], arm: 1.2, leg: 1.1, hs: 1.2, n: 2.5, stance: 0.12 },
};
for (const k in BUILD) BUILD[k].s *= 1.1;
/** Where each bone sits at rest. */
export function rest(kind) {
  const B = BUILD[kind], d = B.dy, a = B.sh;
  return { hips: [0, 0.78 + d, 0], spine: [0, 0.92 + d, 0], head: [0, 1.265 + d, 0], armL: [a, 1.155 + d, 0], foreL: [a, 0.915 + d, 0], armR: [-a, 1.155 + d, 0], foreR: [-a, 0.915 + d, 0],
    legL: [0.085, 0.77 + d, 0], shinL: [0.085, 0.42 + d / 2, 0], footL: [0.085, 0.085, 0], legR: [-0.085, 0.77 + d, 0], shinR: [-0.085, 0.42 + d / 2, 0], footR: [-0.085, 0.085, 0],
    tL: [0.12, 0.9 + d, 0], tR: [-0.12, 0.9 + d, 0], tB: [0, 0.9 + d, -0.09], tB2: [0, 0.6 + d, -0.13], cB: [0, 1.18 + d, -0.09], cB2: [0, 0.85 + d, -0.15], s1: [0, 1.22 + d, -0.1], s2: [0, 1.12 + d, -0.32] };
}
export const PARENT = { spine: 'hips', head: 'spine', armL: 'spine', foreL: 'armL', armR: 'spine', foreR: 'armR', legL: 'hips', shinL: 'legL', footL: 'shinL', legR: 'hips', shinR: 'legR', footR: 'shinR', tL: 'hips', tR: 'hips', tB: 'hips', tB2: 'tB', cB: 'spine', cB2: 'cB', s1: 'spine', s2: 's1' };

// --- shared anatomy ---------------------------------------------------------------------------
function legs(S, B, o) {
  const d = B.dy, k = B.leg;
  for (const [q, sx] of [['L', 1], ['R', -1]]) {
    const x = 0.085 * sx, xk = x, T = `leg${q}`, N = `shin${q}`, F = `foot${q}`, kn = 0.42 + d / 2;
    S.loft([[x * 0.8, 0.8 + d, 0, 0.075 * k, 0.085 * k, 'hips'], [x, 0.7 + d, 0, 0.08 * k, 0.088 * k, T], [xk, 0.56 + d * 0.7, 0.005, 0.068 * k, 0.074 * k, T], [xk, kn + 0.05, 0.008, 0.055 * k, 0.06 * k, { [T]: 0.8, [N]: 0.2 }], [xk, kn - 0.03, 0.004, 0.052 * k, 0.057 * k, { [T]: 0.25, [N]: 0.75 }], [xk, 0.3, -0.008, 0.055 * k, 0.062 * k, N], [xk, 0.17, -0.002, 0.041 * k, 0.045 * k, N], [xk, 0.1, 0, 0.04 * k, 0.043 * k, { [N]: 0.5, [F]: 0.5 }]], { seg: 10, sub: 1, col: (t, _, y) => (o.trouser ? o.trouser(t, y) : [o.leg, o.leg === SOOT || o.leg === 0x4a4038 ? 0 : 0.5]) });
    // Boots: a shaft, then the foot itself running forward.
    S.loft([[xk, o.boot ?? 0.27, 0, 0.06 * k, 0.066 * k, N], [xk, (o.boot ?? 0.27) - 0.02, 0, 0.067 * k, 0.073 * k, N], [xk, 0.14, 0.002, 0.05 * k, 0.056 * k, { [N]: 0.6, [F]: 0.4 }], [xk, 0.06, 0, 0.048 * k, 0.058 * k, F]], { seg: 10, sub: 1, col: (t, k2, y) => (y > (o.boot ?? 0.27) - 0.025 ? o.cuff ?? o.bootCol : o.bootCol) });
    S.loft([[xk, 0.045, -0.06 * k, 0.036 * k, 0.04], [xk, 0.055, -0.02, 0.05 * k, 0.055], [xk + 0.004 * sx, 0.05, 0.07 * k, 0.056 * k, 0.048], [xk + 0.006 * sx, 0.036, 0.135 * k, 0.047 * k, 0.034]], { axis: 'z', seg: 12, n: 2.6, w: F, cap: [0.6, 0.9], col: (t, _, y) => (y < 0.022 ? o.sole ?? 0x0b0b10 : o.bootCol) });
  }
}
function torso(S, B, col, o = {}) {
  const d = B.dy, [cx, cz] = B.ch, [wx, wz] = B.wa, [hx, hz] = B.hp, hw = { hips: 0.5, spine: 0.5 };
  S.loft([[0, 0.7 + d, 0, hx * 0.86, hz * 0.9, 'hips'], [0, 0.78 + d, 0, hx, hz, 'hips'], [0, 0.92 + d, 0.004, wx, wz, hw], [0, 1.02 + d, 0.012, (wx + cx * 1.6) / 2.6, (wz + cz * 1.6) / 2.6, 'spine'], [0, 1.1 + d, 0.014, cx, cz, 'spine'], [0, 1.165 + d, 0.004, Math.max(cx * 0.94, B.sh * 0.92), cz * 0.86, 'spine'], [0, 1.208 + d, -0.004, B.sh * 0.62, cz * 0.66, 'spine'], [0, 1.235 + d, -0.004, 0.066, 0.07, 'spine']], { seg: 28, n: B.n, cap: [0.3, 0.1], col: (t, k, y, x, z) => col(t, y - d, x, z) }); S.torsoOn = S.on;
  S.loft([[0, 1.215 + d, -0.006, 0.058, 0.06, 'spine'], [0, 1.3 + d, 0.006, 0.05, 0.054, 'head']], { seg: 12, sub: 1, cap: [null, null], col: o.neck ?? NIGHT2 });
}
function arms(S, B, col, hand, o = {}) {
  const d = B.dy, k = B.arm;
  for (const [q, sx] of [['L', 1], ['R', -1]]) {
    const x = B.sh * sx, A = `arm${q}`, F = `fore${q}`, y0 = 1.155 + d;
    S.loft([[x - 0.012 * sx, y0 + 0.02, 0, 0.056 * k, 0.062 * k, A], [x, y0 - 0.03, 0, 0.062 * k, 0.066 * k, A], [x, y0 - 0.12, 0, 0.05 * k, 0.054 * k, A], [x, y0 - 0.205, 0, 0.043 * k, 0.046 * k, { [A]: 0.75, [F]: 0.25 }], [x, y0 - 0.275, 0, 0.043 * k, 0.046 * k, { [A]: 0.25, [F]: 0.75 }], [x, y0 - 0.34, 0, 0.044 * k, 0.047 * k, F], [x, y0 - 0.42, 0, 0.034 * k, 0.037 * k, F]], { seg: 12, cap: [0.9, 0.3], col: (t, kk, y) => col(t * sx, y0 - y, q) });
    S.loft([[x, y0 - 0.385, 0, (o.cuffR ?? 0.043) * k, (o.cuffR ?? 0.043) * k * 1.06, F], [x, y0 - 0.425, 0, 0.042 * k, 0.045 * k, F]], { seg: 12, sub: 1, cap: [0.15, 0.15], col: o.cuff ?? hand });
    S.loft([[x, y0 - 0.42, 0, 0.028 * k, 0.03 * k], [x, y0 - 0.455, 0.004, 0.037 * k, 0.042 * k], [x, y0 - 0.5, 0.008, 0.033 * k, 0.04 * k]], { seg: 10, w: F, cap: [0.4, 0.9], col: hand });
    S.ball(x - 0.028 * sx * k, y0 - 0.462, 0.028 * k, 0.014 * k, 0.026 * k, 0.015 * k, hand, F, { rings: 5, seg: 8 });
  }
}
/** Coat skirts: open at the front, lining inside, weighted to swing. */
function coat(S, B, o) {
  const d = B.dy, open = o.open ?? 0.5, [hx, hz] = B.hp, top = o.top ?? 0.93, hem = o.hem, fl = o.flare ?? 1.5, L = top - hem, wx = B.wa[0], wz = B.wa[1];
  const W = (t, k) => { const b = ss(1.5, 2.5, abs(t)), m = ss(0.02, 0.45, k), e = ss(0.45, 1, k) * b, side = t > 0 ? 'tL' : 'tR'; return { hips: 1 - m, [side]: m * (1 - b), tB: m * b - e * m, tB2: e * m }; };
  const warp = (q, t, k) => { const u = 1 - k, back = ss(1.2, PI, abs(t)); q[1] -= k * k * (o.tail ? o.tail(abs(t)) : back * 0.1); q[2] -= k * k * back * 0.03; void u; return q; };
  const R = (g) => [0, 0.2, 0.5, 0.8, 1].map((k) => { const y = top + d - L * k, f = 1 + (fl - 1) * k ** 1.2, e = ss(0, 0.25, k); return [0, y, 0, (wx * (1 - e) + hx * 1.06 * e) * f + g, (wz * (1 - e) + hz * 1.1 * e) * f + g, 'hips']; });
  const F = { seg: o.seg ?? 26, from: -PI + open - PI, to: PI - open - PI, n: B.n, cap: [null, null], warp, weigh: W };
  // Angles run right round the back; shift so that 0 is still the front.
  const at = (f) => (t, k, y, x, z) => f(Math.atan2(x, z), k, y);
  const fix = (f) => (t, k, w) => f(Math.atan2(Math.sin(t), Math.cos(t)), k, w);
  S.loft(R(0.012), { ...F, from: open, to: 2 * PI - open, weigh: fix(W), warp: (q, t, k) => warp(q, Math.atan2(Math.sin(t), Math.cos(t)), k), col: at(o.col) });
  S.loft(R(0.002), { ...F, from: open, to: 2 * PI - open, weigh: fix(W), warp: (q, t, k) => warp(q, Math.atan2(Math.sin(t), Math.cos(t)), k), col: o.lining, inside: true });
}
/** Head shape, painted: skin, half-mask, eyes, beak. Returns a placing function for hair and hats. */
function headAt(B) { const d = B.dy, h = B.hs; return (x, y, z) => [x * h, 1.265 + d + (y - 1.265) * h, z * h + 0.008]; }
const SKULL = [[1.262, 0.032, 0.03, 0.048], [1.278, 0.06, 0.058, 0.03], [1.305, 0.083, 0.09, 0.014], [1.34, 0.1, 0.112, 0.005], [1.385, 0.107, 0.121, 0], [1.43, 0.107, 0.12, -0.004], [1.475, 0.096, 0.108, -0.008], [1.51, 0.066, 0.076, -0.012]];
function skull(S, B, grow, col, o = {}) { const P = headAt(B), h = B.hs; S.loft(SKULL.map(([y, a, b, z]) => { const p = P(0, y, z); return [...p, (a + grow) * h, (b + grow) * h, 'head']; }), { seg: 28, n: 2.25, cap: [0.5, 0.8], col: (t, k, y, x, z) => col(t, (y - 1.265 - B.dy) / h + 1.265, x / h, z), ...o }); }
function face(S, B, o) {
  const P = headAt(B), h = B.hs, M = o.mask;
  skull(S, B, 0, () => o.skin); const on = S.on, Y = (y) => 1.265 + B.dy + (y - 1.265) * h;
  if (M) {
    // Half-mask: rises at the temples, dips over the cheeks, and runs into a short hooked beak.
    S.panel(on, (u, k) => { const a = abs(u), t = u * 1.95, lo = 1.352 + 0.034 * ss(0.1, 0.5, a) - 0.012 * ss(0.2, 0.34, a) * (1 - ss(0.34, 0.5, a)) + 0.012 * ss(0.6, 1, a), hi = 1.424 + 0.022 * ss(0.12, 0.5, a) - 0.03 * ss(0.55, 1, a); return [t, Y(mix(lo, hi, k))]; }, [M, 0.5], 'head', { nu: 34, nv: 5, lift: 0.007 });
    S.lock([P(0, 1.418, 0.114), P(0, 1.394, 0.139), P(0, 1.366, 0.156), P(0, 1.336, 0.153)], [[0.018 * h, 0.012 * h], [0.021 * h, 0.017 * h], [0.015 * h, 0.014 * h], [0.003, 0.003]], (t, k) => (k < 0.3 ? M : 0x39405a), 'head', { up: [0, 0, 1] });
  } else S.lock([P(0, 1.41, 0.114), P(0, 1.375, 0.13), P(0, 1.352, 0.136), P(0, 1.343, 0.118)], [[0.008 * h, 0.008 * h], [0.011 * h, 0.012 * h], [0.016 * h, 0.012 * h], [0.012 * h, 0.006]], o.skin, 'head', { up: [0, 0, 1] });
  for (const s of [1, -1]) {
    const eye = (c, L, H2, T2, lift, w = 0.2) => S.panel(on, (u, k) => { const e = Math.sqrt(Math.max(0, 1 - u * u)), q = u * s; return [s * 0.4 + u * w, Y(1.395 + T2 * q + mix(-L * e, H2 * e ** 0.7, k))]; }, c, 'head', { nu: 10, nv: 3, lift });
    if (!o.noEyes && M) eye([o.eye ?? 0xffffff, 0, 1.35], 0.011, 0.013, 0.013, 0.0115, 0.235);
    else if (!o.noEyes) { eye(0xffffff, 0.011, 0.012, 0.003, 0.003); S.panel(on, (u, k) => { const r = Math.sqrt(Math.max(0, 1 - u * u)); return [s * 0.38 + u * 0.085, Y(1.396 + (k * 2 - 1) * r * 0.011)]; }, 0x2a1a14, 'head', { nu: 8, nv: 3, lift: 0.0055 }); }
    if (o.brow) S.lock([P(-0.02 * s + 0.045 * s, 1.421, 0.117), P(0.05 * s, 1.43, 0.113), P(0.078 * s, 1.424, 0.092)], [[0.005, 0.005], [0.006, 0.007], [0.002, 0.003]], o.brow, 'head', { up: [0, 0, 1] });
    if (!o.noEars) S.ball(...P(0.108 * s, 1.378, -0.012), 0.012 * h, 0.026 * h, 0.018 * h, o.skin, 'head', { rings: 5, seg: 8 });
  }
  const sm = o.smile ?? 0; S.lock([P(-0.03, 1.306 + sm, 0.09), P(-0.004, 1.303, 0.106), P(0.03, 1.306 + sm * 1.6, 0.09)], [[0.003, 0.003], [0.006, 0.0055], [0.003, 0.003]], o.lip ?? 0x7a3a36, 'head');
}
const cuffed = (white, coatC, trim) => (t, s) => (s < 0.085 && white ? WHITE : s > 0.088 && s < 0.1 && trim ? trim : [coatC, 0.9]);
/** Black coat, white breast: the shared uniform. */
const plumage = (accent, o = {}) => (t, y) => (y > 0.905 && y <= 0.935 ? o.belt ?? NIGHT2 : [o.coat ?? NIGHT, 0.9]);
/** The white bib, its lapels and a line of colour, cut to the chest. Call straight after torso(). */
function bib(S, B, accent, o = {}) {
  const on = S.torsoOn, d = B.dy, v = o.v ?? 3, y0 = 0.945 + d, y1 = 1.203 + d, W = (y) => 0.13 + (y - y0) * v, sw = 'spine', L = o.lapel ?? NIGHT2;
  S.panel(on, (u, k) => { const y = mix(y0, y1, k); return [u * W(y), y]; }, WHITE, sw, { lift: 0.004 });
  if (o.zip !== 0) S.panel(on, (u, k) => [u * (0.075 + 0.05 * k), mix(y0, y1, k)], accent, sw, { nu: 2, lift: 0.0075 });
  for (const s of [1, -1]) S.panel(on, (u, k) => { const y = mix(y0, y1 + 0.004, k), w = W(y), f = 0.05 + 0.34 * ss(0, 0.72, k) * (1 - 0.55 * ss(0.74, 0.76, k)); return [s * (w - 0.04 + ((s * u + 1) / 2) * f), y]; }, [L, 0.4], sw, { nu: 4, nv: 18, lift: 0.011 });
}
const tails = (long) => (a) => ss(1.5, 2.7, a) * long * (1 - 0.75 * ss(2.85, 3.14, a));
function pouch(S, x, y, z, w, h, d, c, b = 'hips') { S.slab(x, y, z, w, h, d, c, b); S.slab(x, y + h * 0.3, z, w * 1.08, h * 0.4, d * 1.12, c, b); }

// --- the crew -----------------------------------------------------------------------------------
const CAST = {
  // Crew lead: long coat with a gold lining, high collar, gold headwrap, a scarf that never settles.
  gold(S, B, C) {
    const G = C.colour, d = B.dy, P = headAt(B);
    torso(S, B, plumage(G, { belt: G })); bib(S, B, G, {}); arms(S, B, cuffed(1, NIGHT, G), 0x2a2018, { cuff: G });
    legs(S, B, { leg: 0x23263a, bootCol: 0x2a1c14, cuff: G, boot: 0.36 });
    coat(S, B, { hem: 0.42, flare: 1.75, open: 0.55, tail: tails(0.24), col: (t, k) => (k > 0.93 ? G : [NIGHT, 1]), lining: G });
    face(S, B, { skin: C.skin, mask: NIGHT2, accent: G, eye: 0xfff0c0, smile: 0.004, lip: 0x4a231c });
    // Headwrap: folded cloth, with the knot high at the back.
    skull(S, B, 0.014, (t, y) => (y > 1.43 ? G : abs(t) > 2.05 && y > 1.33 ? 0x17110f : null), { cap: [null, 1] });
    for (let i = 0; i < 4; i++) S.lock([P(-0.118 + i * 0.012, 1.425 + i * 0.024, 0.0 + i * 0.012), P(-0.03 + i * 0.012, 1.452 + i * 0.022, 0.122 - i * 0.014), P(0.075, 1.475 + i * 0.016, 0.085 - i * 0.016), P(0.075 - i * 0.01, 1.52 + i * 0.006, -0.02)], [[0.012, 0.01], [0.021, 0.012], [0.017, 0.012], [0.006, 0.006]], i % 2 ? 0xc98d1e : G, 'head', { up: [0, 0.5, 1] });
    S.ball(...P(0, 1.53, -0.045), 0.075, 0.062, 0.075, G, 'head', { rings: 7 }); S.ball(...P(0.025, 1.565, -0.035), 0.045, 0.045, 0.05, 0xc98d1e, 'head');
    for (const s of [1, -1]) S.loft([[...P(0.115 * s, 1.345, -0.01), 0.006, 0.018], [...P(0.115 * s, 1.31, -0.01), 0.007, 0.026]], { seg: 8, w: 'head', col: [0xffd66b, 0, 0.9] });
    // Scarf.
    S.loft([[0, 1.2 + d, 0, 0.12, 0.112, 'spine'], [0, 1.235 + d, 0.012, 0.108, 0.108, 'spine'], [0, 1.268 + d, 0.012, 0.088, 0.09, 'spine']], { seg: 18, cap: [0.7, 0.5], col: (t) => (Math.sin(t * 4) > 0.75 ? 0xc98d1e : G) });
    S.lock([[0.03, 1.23 + d, -0.09], [0.04, 1.2 + d, -0.2], [0.05, 1.12 + d, -0.34], [0.05, 1.03 + d, -0.5]], [[0.045, 0.02], [0.05, 0.014], [0.055, 0.011], [0.06, 0.007]], (t, k) => (k > 0.82 ? WHITE : G), ['spine', 's1', 's2', 's2']);
    S.lock([[-0.03, 1.22 + d, -0.09], [-0.045, 1.14 + d, -0.17], [-0.05, 1.03 + d, -0.25]], [[0.035, 0.018], [0.04, 0.012], [0.045, 0.007]], (t, k) => (k > 0.8 ? WHITE : 0xc98d1e), ['spine', 's1', 's2']);
    pouch(S, 0.145, 0.87 + d, 0.06, 0.07, 0.08, 0.05, 0x5a3b22);
  },
  // Infiltrator: a deep pointed hood and a short cape. No face, just eyes.
  secret(S, B, C) {
    const T = C.colour, d = B.dy, P = headAt(B), h = B.hs, K = 0x151a2a;
    torso(S, B, plumage(T, { v: 2.2, coat: K, belt: T })); bib(S, B, T, { v: 2.2 }); arms(S, B, (t, s) => (s > 0.16 && s < 0.18 ? T : [K, 0.9]), 0x1c2436, { cuff: 0x232c44 });
    legs(S, B, { leg: K, bootCol: 0x1c2436, cuff: T, boot: 0.38, trouser: (t, y) => (y > 0.5 && y < 0.53 ? T : [K, 0.7]) });
    skull(S, B, -0.004, (t, y) => (y < 1.36 ? 0x0c111c : 0x0a0d16));
    for (const s of [1, -1]) S.lock([P(0.016 * s, 1.378, 0.124), P(0.042 * s, 1.39, 0.12), P(0.075 * s, 1.41, 0.1)], [[0.005, 0.006], [0.0075, 0.013], [0.003, 0.004]], [T, 0, 2.6], 'head', { up: [0, 0, 1] });
    S.loft([[...P(0, 1.372, 0.11), 0.022, 0.02], [...P(0, 1.35, 0.15), 0.013, 0.012], [...P(0, 1.325, 0.176), 0.004, 0.004]], { axis: 'c', seg: 8, w: 'head', col: 0x1c2436 });
    // Hood: a deep cowl with a turned edge, falling to a soft point behind.
    S.loft([[...P(0, 1.262, -0.004), 0.116 * h, 0.12 * h], [...P(0, 1.31, 0), 0.128 * h, 0.14 * h], [...P(0, 1.38, 0.002), 0.135 * h, 0.152 * h], [...P(0, 1.45, -0.004), 0.124 * h, 0.146 * h], [...P(0, 1.505, -0.018), 0.092 * h, 0.112 * h], [...P(0, 1.54, -0.04), 0.045 * h, 0.062 * h]], { seg: 28, n: 2.1, w: 'head', cap: [null, 0.8], ghost: true });
    const HO = S.on, y0 = P(0, 1.262, 0)[1], y1 = P(0, 1.552, 0)[1], gap = (k) => 0.36 + 0.5 * Math.sin(PI * Math.min(1, k * 1.28 + 0.06)) ** 0.8, open = (k) => (k > 0.76 ? 0 : gap(k) * (1 - ss(0.6, 0.76, k)));
    const hood = (u, k) => [PI + u * (PI - open(k)), mix(y0, y1, k)], sag = (q) => { const f = ss(y0 + 0.09, y1, q[1]) * Math.max(0, -q[2] + 0.03); return [q[0] * (1 - f * 1.1), q[1] - f * 0.12, q[2] - f * 0.62]; };
    for (const [lift, c, flip] of [[0.004, [K, 1], false], [-0.003, 0x0d2f33, true]]) S.grid(36, 20, (i, j) => { const [t, y] = hood((i / 36) * 2 - 1, (j / 20) * (flip ? 0.86 : 1)); return sag(HO(t, y, lift)); }, () => 'head', () => c, { flip });
    const rim = []; for (let i = 0; i <= 22; i++) { const s = i <= 11 ? 1 : -1, k = (i <= 11 ? i : 22 - i) / 11 * 0.735; rim.push(sag(HO(s * open(k), mix(y0, y1, k), 0.004))); } S.lock(rim, rim.map(() => [0.0085, 0.0105]), T, 'head', { sub: 1, seg: 6, up: [0, 0, 1] });
    // Cape, cut on a slant.
    const cape = (g, col, inside) => S.loft([[0, 1.255 + d, 0, 0.1 + g, 0.1 + g, 'spine'], [0, 1.2 + d, 0, 0.17 + g, 0.135 + g, 'spine'], [0, 1.12 + d, -0.01, 0.235 + g, 0.165 + g], [0, 0.98 + d, -0.02, 0.255 + g, 0.19 + g], [0, 0.82 + d, -0.03, 0.275 + g, 0.215 + g]], { seg: 28, n: 2.3, from: 0.5, to: 2 * PI - 0.42, cap: [null, null], inside, weigh: (t, k) => { const m = ss(0.3, 0.6, k), e = ss(0.6, 1, k) * m; return { spine: 1 - m, cB: m - e, cB2: e }; }, warp: (q, t, k) => { const a = t > PI ? 2 * PI - t : t; q[1] += k * k * (0.2 * (1 - ss(0.4, 2, a)) + 0.09 * Math.sin(t) - 0.1 * ss(2.2, PI, a)); return q; }, col: (t, k) => (k > 0.93 && !inside ? T : col) });
    cape(0.004, [K, 1]); cape(-0.004, T, true);
    pouch(S, -0.12, 0.86 + d, 0.05, 0.05, 0.07, 0.05, 0x232c44);
  },
  // Demolitions: built like a door. Short jacket, bare arms, huge blast gauntlets, hair like a lit fuse.
  joy(S, B, C) {
    const R = C.colour, H = 0xd8432a, d = B.dy, P = headAt(B);
    torso(S, B, plumage(R, { v: 3.6, belt: 0x5a3b22, zip: 0 })); bib(S, B, R, { v: 3.4, zip: 0 }); arms(S, B, (t, s) => (s < 0.1 ? WHITE : s < 0.125 ? R : C.skin), R, { cuff: 0x2a2030, cuffR: 0.055 });
    legs(S, B, { leg: 0x2a2d42, bootCol: R, cuff: 0x2a2030, boot: 0.3, sole: 0x1a1018 });
    // Gauntlets.
    for (const s of [1, -1]) { const x = B.sh * s, w = s > 0 ? 'foreL' : 'foreR', y = 1.155 + d; S.loft([[x, y - 0.28, 0, 0.072, 0.076], [x, y - 0.34, 0, 0.083, 0.088], [x, y - 0.42, 0, 0.076, 0.082]], { seg: 14, n: 2.8, w, cap: [0.2, 0.3], col: (t, k) => (k > 0.72 ? 0x2a2030 : k < 0.2 ? WHITE : R) }); S.loft([[x, y - 0.43, 0.006, 0.055, 0.058], [x, y - 0.48, 0.012, 0.062, 0.066], [x, y - 0.525, 0.012, 0.052, 0.058]], { seg: 12, n: 2.8, w, col: R }); S.slab(x + 0.02 * s, y - 0.36, 0.085, 0.05, 0.05, 0.02, [0xffd45a, 0, 1.6], w); }
    // Jacket hem and a belt of charges.
    S.loft([[0, 0.9 + d, 0, 0.187, 0.142, 'hips'], [0, 0.93 + d, 0, 0.19, 0.146, 'spine']], { seg: 24, sub: 1, n: 2.6, cap: [0.2, 0.2], col: 0x5a3b22 });
    for (const a of [-1.15, -0.75, 0.75, 1.15, 2.3, -2.3]) { const x = Math.sin(a) * 0.2, z = Math.cos(a) * 0.155; S.loft([[x, 0.835 + d, z, 0.024, 0.024], [x, 0.925 + d, z, 0.024, 0.024]], { seg: 10, sub: 1, w: 'hips', cap: [0.4, 0.4], col: (t, k) => (k > 0.6 ? 0xffd45a : 0xc23b2c) }); }
    S.slab(0, 0.915 + d, 0.15, 0.07, 0.055, 0.02, BRASS, 'hips');
    face(S, B, { skin: C.skin, mask: 0x2a2030, accent: R, eye: 0xfff0d0, smile: 0.012, lip: 0x9a3a34 });
    // Swept-up hair: a mass of thick locks drawn into a topknot.
    skull(S, B, 0.013, (t, y) => (y > 1.45 - 0.03 * ss(0.7, 1.5, abs(t)) - 0.11 * ss(1.5, 2.4, abs(t)) ? H : null), { cap: [null, 0.9] });
    for (let i = 0; i < 11; i++) { const a = -2.75 + i * 0.55, x = Math.sin(a), z = Math.cos(a), f = z > 0.5 ? 0.012 : 0; S.lock([P(x * 0.108, 1.44 - (z < 0 ? 0.05 : 0) + f, z * 0.114 - 0.008), P(x * 0.112, 1.505 + f, z * 0.105 - 0.02), P(x * 0.055, 1.565 + f, z * 0.05 - 0.045)], [[0.03, 0.014], [0.036, 0.024], [0.022, 0.02]], i % 3 === 1 ? 0xf07a48 : H, 'head', { up: [x, 0.25, z] }); }
    // A heap of curls, held by a pencil.
    for (const [x, y, z, r, c] of [[0, 1.6, -0.055, 0.074, H], [0.06, 1.585, -0.02, 0.05, 0xf07a48], [-0.062, 1.59, -0.035, 0.052, H], [0.03, 1.605, -0.115, 0.052, H], [-0.035, 1.645, -0.04, 0.048, 0xf07a48], [0.03, 1.65, -0.065, 0.044, H], [-0.04, 1.585, -0.11, 0.05, 0xf07a48]]) S.ball(...P(x, y, z), r, r * 0.92, r, c, 'head', { rings: 7, seg: 10 });
    S.lock([P(-0.15, 1.65, -0.03), P(0, 1.6, -0.05), P(0.15, 1.555, -0.07)], [[0.008, 0.008], [0.009, 0.009], [0.007, 0.007]], (t, k) => (k < 0.14 ? 0xff9db0 : 0xf2c23a), 'head');
    for (const s of [1, -1]) S.lock([P(0.094 * s, 1.45, 0.07), P(0.12 * s, 1.4, 0.06), P(0.112 * s, 1.335, 0.055), P(0.124 * s, 1.295, 0.06)], [[0.014, 0.01], [0.016, 0.01], [0.012, 0.008], [0.002, 0.002]], 0xf07a48, 'head', { up: [s, 0, 0.6] });
    S.lock([[0.17, 1.2 + d, 0.05], [0.05, 1.08 + d, 0.165], [-0.13, 0.93 + d, 0.13]], [[0.022, 0.012], [0.022, 0.012], [0.022, 0.012]], 0x5a3b22, 'spine', { up: [0, 0, 1] });
  },
  // Marksman: tall and still. A mantle of violet feathers, pale swept hair, coat to the ankles.
  sorrow(S, B, C) {
    const V = C.colour, V2 = 0x6a5ad0, H = 0xe9e4f2, d = B.dy, P = headAt(B);
    torso(S, B, plumage(V, { v: 2, belt: NIGHT2 })); bib(S, B, V, { v: 1.9 }); arms(S, B, cuffed(0, NIGHT, V), 0x2a2744, { cuff: V });
    legs(S, B, { leg: 0x201f36, bootCol: 0x2a2744, cuff: V, boot: 0.4 });
    coat(S, B, { hem: 0.28, flare: 1.5, open: 0.34, tail: tails(0.13), col: (t, k) => (k > 0.95 ? V : [NIGHT, 1]), lining: V2 });
    face(S, B, { skin: C.skin, mask: NIGHT2, accent: V, eye: 0xe4dcff, smile: -0.003, lip: 0x9a6a68 });
    // Hair: long, combed straight back, tied low.
    skull(S, B, 0.012, (t, y) => (y > 1.452 - 0.13 * ss(1.0, 1.9, abs(t)) ? (Math.sin(t * 9) > 0.8 ? 0xc9c0e2 : H) : null), { cap: [null, 0.7] });
    S.lock([P(0, 1.42, -0.1), P(0, 1.36, -0.155), P(0, 1.26, -0.165), P(0, 1.13, -0.17)], [[0.06, 0.035], [0.045, 0.03], [0.042, 0.026], [0.006, 0.006]], (t, k) => (k > 0.24 && k < 0.36 ? V : H), ['head', 'head', 's1', 's2'], { up: [0, 0, 1] });
    S.lock([P(0.05, 1.47, 0.09), P(0.1, 1.44, 0.075), P(0.118, 1.36, 0.045)], [[0.02, 0.012], [0.018, 0.01], [0.003, 0.003]], H, 'head', { up: [1, 0, 0.6] });
    // Feather mantle, three rows.
    for (const [row, y, rr, len, n] of [[0, 1.17, 0.2, 0.17, 15], [1, 1.2, 0.165, 0.15, 13], [2, 1.235, 0.115, 0.12, 11]]) for (let i = 0; i < n; i++) { const a = 0.42 + ((2 * PI - 0.84) * i) / (n - 1), x = Math.sin(a), z = Math.cos(a), k = 1 + 0.16 * abs(x); S.lock([[x * rr * 0.62 * k, y + 0.012 + d, z * rr * 0.6], [x * rr * k * 1.05, y - 0.018 + d, z * rr * 0.9], [x * (rr + 0.05) * k * 1.06, y - len * 0.75 + d, z * (rr + 0.035) * 0.95], [x * (rr + 0.045) * k * 1.06, y - len + d, z * (rr + 0.03) * 0.95]], [[0.022, 0.01], [0.034, 0.012], [0.027, 0.009], [0.003, 0.003]], row === 1 ? V : row === 0 ? [NIGHT, 1] : i % 2 ? V : 0xb9aeff, 'spine', { up: [x, 0.3, z], seg: 6 }); }
    S.lock([[0.16, 1.16 + d, 0.06], [0.04, 1.02 + d, 0.125], [-0.09, 0.9 + d, 0.1]], [[0.014, 0.008], [0.014, 0.008], [0.014, 0.008]], 0x4a3a2c, 'spine', { up: [0, 0, 1] });
  },
  // Engineer: small, busy, silver bob and goggles, with a workshop on her back.
  silver(S, B, C) {
    const A = 0xbfd4ee, E = 0x58d2ff, J = 0x3a4766, H = 0xdfe8f5, d = B.dy, P = headAt(B);
    torso(S, B, plumage(E, { v: 3, coat: J, belt: 0x5a3b22, lapel: 0x27304a })); bib(S, B, E, { v: 2.8, lapel: 0x27304a }); arms(S, B, (t, s) => (s < 0.085 ? WHITE : s > 0.3 && s < 0.325 ? E : [J, 0.4]), 0x3a2a20, { cuff: A, cuffR: 0.05 });
    legs(S, B, { leg: 0x27304a, bootCol: 0x3a2a20, cuff: A, boot: 0.26, trouser: (t, y) => (y > 0.44 && y < 0.53 && abs(t) < 1 ? A : [0x27304a, 0.4]) });
    coat(S, B, { hem: 0.7, flare: 1.35, open: 0.5, tail: (a) => ss(1.8, 2.8, a) * 0.09, col: (t, k) => (k > 0.88 ? A : [J, 0.4]), lining: 0x27304a });
    face(S, B, { skin: C.skin, mask: 0x27304a, accent: E, eye: 0xd8f6ff, smile: 0.008, lip: 0x9a4a48 });
    // A sharp bob with one blue streak.
    skull(S, B, 0.017, (t, y) => { const a = abs(t); if (y > 1.445) return t > 0.3 && t < 0.75 ? E : H; return a > 1.2 && y > 1.29 ? (a < 1.45 ? 0xb4c4dc : H) : null; }, { cap: [null, 0.7], warp: (q, t, k) => { if (abs(t) > 1.1 && k < 0.5) { q[0] *= 1.1; q[2] = q[2] * 1.05; } return q; } });
    for (const s of [1, -1]) S.lock([P(0.105 * s, 1.44, 0.052), P(0.126 * s, 1.36, 0.05), P(0.108 * s, 1.275, 0.07)], [[0.03, 0.016], [0.034, 0.018], [0.004, 0.004]], s > 0 ? E : H, 'head', { up: [s, 0, 0.5] });
    S.lock([P(-0.06, 1.485, 0.085), P(0, 1.462, 0.122), P(0.07, 1.455, 0.103)], [[0.018, 0.012], [0.026, 0.014], [0.004, 0.004]], H, 'head', { up: [0, 0, 1] });
    // Goggles, pushed up.
    skull(S, B, 0.026, (t, y) => (y > 1.468 && y < 1.492 ? 0x3a2a20 : null)); for (const s of [1, -1]) { S.loft([[...P(0.045 * s, 1.484, 0.105), 0.036, 0.036], [...P(0.047 * s, 1.494, 0.136), 0.036, 0.036]], { axis: 'c', seg: 12, sub: 1, w: 'head', cap: [0.1, 0.1], col: BRASS }); S.ball(...P(0.047 * s, 1.496, 0.136), 0.026, 0.026, 0.012, [E, 0, 1.7], 'head', { rings: 6 }); }
    // The pack: a battery, a coil, a folded arm.
    S.slab(0, 1.05 + d, -0.19, 0.25, 0.27, 0.13, 0x4e5c7e, 'spine', { seg: 20 }); S.slab(0, 1.18 + d, -0.19, 0.27, 0.05, 0.145, A, 'spine'); S.slab(0, 1.0 + d, -0.262, 0.15, 0.1, 0.02, 0x27304a, 'spine'); for (let i = 0; i < 3; i++) S.slab(-0.045 + i * 0.045, 1.0 + d, -0.274, 0.026, 0.07, 0.01, [i === 2 ? 0xffb03a : E, 0, 1.8], 'spine');
    S.loft([[-0.09, 1.2 + d, -0.19, 0.036, 0.036], [-0.09, 1.31 + d, -0.19, 0.036, 0.036]], { seg: 12, w: 'spine', col: (t, k) => (Math.sin(k * 19) > 0 ? BRASS : 0x7a5320) });
    S.lock([[0.09, 1.19 + d, -0.19], [0.135, 1.36 + d, -0.22], [0.12, 1.5 + d, -0.15]], [[0.016, 0.016], [0.013, 0.013], [0.012, 0.012]], STEEL, 'spine'); S.ball(0.135, 1.36 + d, -0.22, 0.024, 0.024, 0.024, BRASS, 'spine', { rings: 5 }); S.ball(0.118, 1.51 + d, -0.13, 0.03, 0.03, 0.035, 0x4e5c7e, 'spine'); S.ball(0.115, 1.512 + d, -0.1, 0.017, 0.017, 0.012, [0xff7a5a, 0, 2.6], 'spine', { rings: 5 });
    for (const s of [1, -1]) S.lock([[0.1 * s, 1.21 + d, -0.08], [0.115 * s, 1.17 + d, 0.09], [0.11 * s, 1.0 + d, 0.125]], [[0.02, 0.01], [0.02, 0.01], [0.02, 0.01]], 0x5a3b22, 'spine', { up: [s, 0, 0.4] });
    pouch(S, 0.13, 0.83 + d, 0.07, 0.07, 0.08, 0.05, 0x5a3b22); pouch(S, -0.14, 0.83 + d, 0.05, 0.06, 0.09, 0.05, 0x5a3b22);
  },
  // Botanist: not a thief, so no mask. Lab coat, green cardigan, a pencil in her hair.
  vale(S, B, C) {
    const G = C.colour, H = C.hair, d = B.dy, P = headAt(B), W = 0xf4f3ec;
    torso(S, B, (t, y) => (y < 0.905 ? 0x4a4038 : W), { neck: C.skin }); S.panel(S.torsoOn, (u, k) => { const y = mix(0.94, 1.203, k) + d; return [u * (0.16 + k * 0.62), y]; }, (u) => (abs(u) < 0.14 ? 0xf6efdc : 0x4f8a4a), 'spine'); arms(S, B, (t, s) => (s > 0.3 ? 0x4f8a4a : W), C.skin, { cuff: W });
    legs(S, B, { leg: 0x4a4038, bootCol: 0x7a4a2c, cuff: 0x9a6a3c, boot: 0.24, sole: 0x3a2418 });
    coat(S, B, { hem: 0.44, flare: 1.55, open: 0.42, tail: () => 0, col: (t, k) => (abs(abs(t) - 0.95) < 0.3 && k > 0.2 && k < 0.45 ? 0xd9d6c8 : W), lining: 0xd9d6c8 });
    face(S, B, { skin: C.skin, smile: 0.002, brow: 0x4a2a1c, lip: 0x9a4a44 });
    skull(S, B, 0.014, (t, y) => (y > 1.452 - 0.16 * ss(0.8, 1.6, abs(t)) ? (Math.sin(t * 8 + 1) > 0.75 ? 0x8a5636 : H) : null), { cap: [null, 0.8] });
    S.ball(...P(0, 1.47, -0.135), 0.072, 0.07, 0.06, H, 'head'); S.lock([P(-0.12, 1.5, -0.13), P(0, 1.475, -0.14), P(0.12, 1.45, -0.15)], [[0.006, 0.006], [0.007, 0.007], [0.005, 0.005]], (t, k) => (k > 0.85 ? 0xff8a8a : 0xf2c23a), 'head');
    S.lock([P(-0.07, 1.46, 0.095), P(-0.11, 1.4, 0.075), P(-0.112, 1.31, 0.06)], [[0.018, 0.01], [0.014, 0.01], [0.002, 0.002]], H, 'head', { up: [-1, 0, 0.6] });
    for (const s of [1, -1]) { const p = P(0.043 * s, 1.392, 0.128); S.lock([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [p[0] + Math.sin(i * PI / 4) * 0.032, p[1] + Math.cos(i * PI / 4) * 0.029, p[2] - abs(Math.sin(i * PI / 4)) * 0.006]), Array(9).fill([0.0045, 0.0045]), 0x3a2418, 'head', { up: [0, 0, 1], sub: 1, seg: 5 }); }
    S.lock([[-0.13, 1.2 + d, 0.03], [0, 1.05 + d, 0.125], [0.15, 0.87 + d, 0.08]], [[0.018, 0.008], [0.018, 0.008], [0.018, 0.008]], 0x7a4a2c, 'spine', { up: [0, 0, 1] }); pouch(S, 0.19, 0.8 + d, 0.02, 0.06, 0.15, 0.15, 0x7a4a2c); S.lock([[0.19, 0.88 + d, 0.04], [0.2, 0.95 + d, 0.05], [0.24, 1.0 + d, 0.06]], [[0.006, 0.006], [0.028, 0.008], [0.003, 0.003]], G, 'hips');
    S.slab(0.075, 1.1 + d, 0.118, 0.045, 0.06, 0.01, G, 'spine');
  },

  // --- Perpetua ---------------------------------------------------------------------------------
  guard(S, B) { trooper(S, B, {}); },
  warden(S, B) {
    trooper(S, B, { wide: 1 }); const d = B.dy;
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) S.loft([[B.sh * s * (1.02 + i * 0.05), 1.2 + d - i * 0.05, 0, 0.1 - i * 0.004, 0.115 - i * 0.004], [B.sh * s * (1.05 + i * 0.05), 1.165 + d - i * 0.05, 0, 0.11, 0.125]], { seg: 14, w: { spine: 0.35, [s > 0 ? 'armL' : 'armR']: 0.65 }, cap: [0.5, 0.1], col: (t, k) => (k > 0.6 ? BRASS : WINE_D) });
  },
  // The Auditor: a chimney of a hat fused to the mask, one red lens, a coat like a drawn curtain.
  longcoat(S, B) {
    const d = B.dy, P = headAt(B), h = B.hs, K = 0x2a1a24;
    torso(S, B, (t, y) => (abs(t) < 0.12 && y > 0.93 ? BRASS : abs(t) < 0.34 && y > 0.93 ? WINE : y > 0.905 && y < 0.935 ? WINE : [K, 0.3])); arms(S, B, (t, s) => (s > 0.1 && s < 0.115 ? BRASS : [K, 0.3]), 0xe8dccb, { cuff: WINE });
    legs(S, B, { leg: SOOT, bootCol: 0x120c10, cuff: 0x120c10, boot: 0.3 });
    coat(S, B, { hem: 0.17, flare: 1.55, open: 0.12, tail: () => 0, col: (t, k) => (k > 0.94 ? BRASS : abs(t) < 0.4 && k < 0.95 ? WINE_D : [K, 0.3]), lining: WINE });
    S.loft([[0, 1.18 + d, 0, 0.125, 0.115, 'spine'], [0, 1.25 + d, 0.004, 0.105, 0.105, 'spine'], [0, 1.33 + d, 0.01, 0.125, 0.125, 'spine']], { seg: 20, cap: [0.2, 0.05], col: (t, k) => (k > 0.86 ? BRASS : WINE) });
    skull(S, B, 0.006, (t, y) => (y < 1.31 ? BRASS : 0x1c1218));
    S.loft([[...P(0, 1.445, 0), 0.215, 0.215], [...P(0, 1.462, 0), 0.215, 0.215]], { seg: 26, sub: 1, w: 'head', cap: [0.4, 0.4], col: 0x1c1218 });
    S.loft([[...P(0, 1.45, 0), 0.135, 0.14], [...P(0, 1.56, -0.004), 0.122, 0.126], [...P(0, 1.74, -0.012), 0.138, 0.142]], { seg: 22, w: 'head', cap: [null, 0.1], col: (t, k) => (k < 0.16 ? WINE : k > 0.93 ? BRASS : 0x1c1218) });
    S.loft([[...P(0.044, 1.39, 0.1), 0.044 * h, 0.044 * h], [...P(0.046, 1.39, 0.152), 0.04 * h, 0.04 * h]], { axis: 'c', seg: 14, sub: 1, w: 'head', cap: [0.1, 0.05], col: BRASS }); S.ball(...P(0.046, 1.39, 0.153), 0.032, 0.032, 0.014, [0xff2a48, 0, 3], 'head', { rings: 6 });
    S.slab(-0.17, 0.83 + d, 0.04, 0.05, 0.19, 0.14, WINE, 'hips'); S.slab(-0.172, 0.83 + d, 0.045, 0.036, 0.17, 0.145, 0xe8dccb, 'hips');
  },
  // The Enforcer: a walking safe.
  ox(S, B) {
    const d = B.dy, P = headAt(B);
    torso(S, B, (t, y) => (y < 0.93 ? SOOT : WINE)); arms(S, B, (t, s) => (s < 0.1 ? WINE_D : s > 0.24 ? WINE : SOOT), 0x2a2228, { cuff: BRASS, cuffR: 0.052 });
    legs(S, B, { leg: SOOT, bootCol: WINE_D, cuff: BRASS, boot: 0.34, sole: 0x0d090c });
    // Safe door on the chest, with a dial.
    S.slab(0, 1.05 + d, 0.05, 0.6, 0.36, 0.44, WINE, 'spine', { seg: 28 }); S.slab(0, 1.05 + d, 0.268, 0.44, 0.28, 0.05, WINE_D, 'spine', { seg: 24 }); for (const x of [-1, 1]) for (const y of [-1, 1]) S.ball(0.18 * x, 1.05 + d + 0.1 * y, 0.292, 0.016, 0.016, 0.014, BRASS, 'spine', { rings: 5, seg: 8 });
    S.loft([[0, 1.05 + d, 0.28, 0.08, 0.08], [0, 1.05 + d, 0.315, 0.074, 0.074]], { axis: 'z', seg: 18, sub: 1, w: 'spine', cap: [0.1, 0.15], col: BRASS }); S.loft([[0, 1.05 + d, 0.31, 0.045, 0.045], [0, 1.05 + d, 0.34, 0.04, 0.04]], { axis: 'z', seg: 14, sub: 1, w: 'spine', cap: [0.1, 0.2], col: SOOT }); S.slab(0, 1.078 + d, 0.347, 0.01, 0.03, 0.012, [SLOT, 0, 2.6], 'spine');
    S.slab(0, 1.235 + d, 0.03, 0.62, 0.05, 0.4, BRASS, 'spine', { seg: 24 });
    for (const s of [1, -1]) { S.ball(B.sh * s * 1.03, 1.19 + d, 0, 0.17, 0.15, 0.18, WINE, { spine: 0.4, [s > 0 ? 'armL' : 'armR']: 0.6 }, { seg: 16, rings: 9 }); S.loft([[B.sh * s * 1.04, 1.13 + d, 0, 0.172, 0.182], [B.sh * s * 1.04, 1.105 + d, 0, 0.17, 0.18]], { seg: 16, sub: 1, w: { spine: 0.4, [s > 0 ? 'armL' : 'armR']: 0.6 }, cap: [0.05, 0.05], col: BRASS }); S.loft([[0.13 * s, 1.02 + d, -0.25, 0.07, 0.07], [0.13 * s, 1.36 + d, -0.25, 0.066, 0.066], [0.13 * s, 1.43 + d, -0.25, 0.082, 0.082]], { seg: 14, w: 'spine', cap: [0.4, 0.05], col: (t, k) => (k > 0.8 ? BRASS : STEEL) }); S.ball(0.13 * s, 1.435 + d, -0.25, 0.06, 0.012, 0.06, [0xff7a30, 0, 2], 'spine', { rings: 4 }); }
    bell(S, B, { low: 1 }); void P;
  },
  // The Registrar: gold bell mask, crown of rubber stamps, floor-length robes, a train of red tape.
  registrar(S, B) {
    const d = B.dy, P = headAt(B), G = 0xf0c052;
    torso(S, B, (t, y) => (y > 0.93 && abs(t) < 0.3 ? 0xf0e6d2 : y > 0.93 && abs(t) < 0.55 ? G : y > 0.9 && y <= 0.93 ? G : WINE)); arms(S, B, (t, s) => (s > 0.3 ? G : WINE), 0xf0e6d2, { cuff: G, cuffR: 0.06 });
    legs(S, B, { leg: SOOT, bootCol: SOOT, cuff: G, boot: 0.2 });
    coat(S, B, { hem: 0.09, flare: 2, open: 0.1, tail: (a) => ss(2.2, PI, a) * -0.02, col: (t, k) => (k > 0.94 ? G : abs(t) < 0.42 ? (abs(t) < 0.26 ? 0xf0e6d2 : G) : WINE), lining: SOOT, seg: 32 });
    const cape = (g, c, inside) => S.loft([[0, 1.27 + d, -0.01, 0.12 + g, 0.12 + g, 'spine'], [0, 1.21 + d, 0, 0.24 + g, 0.17 + g, 'spine'], [0, 1.08 + d, -0.02, 0.33 + g, 0.22 + g, 'cB'], [0, 0.6 + d, -0.06, 0.37 + g, 0.29 + g, 'cB2'], [0, 0.12, -0.12, 0.42 + g, 0.4 + g, 'cB2']], { seg: 30, from: 0.95, to: 2 * PI - 0.95, cap: [null, null], inside, warp: (q, t, k) => { q[2] -= k * k * ss(2.2, PI, t > PI ? 2 * PI - t : t) * 0.18; return q; }, col: (t, k) => (inside ? c : k > 0.95 || t < 1.15 || t > 2 * PI - 1.15 ? G : c) });
    cape(0.004, SOOT); cape(-0.004, 0xb02a3a, true);
    for (const s of [1, -1]) S.loft([[B.sh * s * 0.92, 1.235 + d, 0, 0.085, 0.11], [B.sh * s * 1.06, 1.2 + d, 0, 0.115, 0.13], [B.sh * s * 1.12, 1.15 + d, 0, 0.12, 0.135]], { seg: 14, w: { spine: 0.5, [s > 0 ? 'armL' : 'armR']: 0.5 }, col: (t, k) => (k > 0.4 ? G : WINE) });
    bell(S, B, { gold: G, eyes: 1 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * 2 * PI, x = Math.sin(a) * 0.1, z = Math.cos(a) * 0.105, t = i === 0 ? 0.045 : 0; S.loft([[...P(x, 1.5, z), 0.014, 0.014], [...P(x * 1.12, 1.59 + t, z * 1.12), 0.012, 0.012], [...P(x * 1.16, 1.61 + t, z * 1.16), 0.028, 0.028], [...P(x * 1.18, 1.64 + t, z * 1.18), 0.028, 0.028]], { seg: 10, sub: 1, w: 'head', cap: [null, 0.2], col: (q, k) => (k > 0.7 ? 0xb02a3a : G) }); }
  },
};

/** Bell helmet with a coin slot. */
function bell(S, B, o = {}) {
  const P = headAt(B), h = B.hs, M = o.gold ?? WINE, T = o.gold ? 0xb98228 : BRASS;
  S.loft([[1.268, 0.142], [1.29, 0.14], [1.34, 0.127], [1.4, 0.122], [1.46, 0.112], [1.505, 0.082], [1.525, 0.05]].map(([y, r]) => [...P(0, y, 0.004), r * h, r * h * 1.03]), { seg: 28, w: 'head', cap: [0.1, 0.6], col: (t, k, y) => { const q = (y - 1.265 - B.dy) / h + 1.265; return q < 1.288 ? T : q > 1.375 && q < 1.405 && abs(t) < 0.95 ? 0x120a0c : M; } });
  if (o.eyes) { for (const s of [1, -1]) S.lock([P(0.02 * s, 1.385, 0.135), P(0.05 * s, 1.4, 0.128), P(0.085 * s, 1.415, 0.1)], [[0.006, 0.006], [0.008, 0.012], [0.003, 0.004]], [0xffffff, 0, 2.6], 'head', { up: [0, 0, 1] }); S.lock([P(0, 1.37, 0.132), P(0, 1.33, 0.142), P(0, 1.29, 0.15)], [[0.008, 0.006], [0.014, 0.01], [0.004, 0.004]], T, 'head', { up: [0, 0, 1] }); } else S.lock([-0.75, -0.4, 0, 0.4, 0.75].map((a) => P(Math.sin(a) * 0.123, 1.391, Math.cos(a) * 0.128 + 0.003)), [[0.004, 0.004], [0.008, 0.009], [0.008, 0.01], [0.008, 0.009], [0.004, 0.004]], [SLOT, 0, 2.6], 'head', { up: [0, 0, 1] });
  // Ridge over the crown.
  if (!o.gold) S.lock([P(0, 1.43, 0.128), P(0, 1.52, 0.085), P(0, 1.555, -0.005), P(0, 1.51, -0.09), P(0, 1.42, -0.128)], [[0.014, 0.014], [0.016, 0.022], [0.016, 0.028], [0.016, 0.022], [0.014, 0.012]], T, 'head', { up: [0, 0.001, 1] });
  for (const s of [1, -1]) S.loft([[...P(0.112 * s, 1.37, 0), 0.03, 0.03], [...P(0.138 * s, 1.37, 0), 0.024, 0.024]], { axis: 'c', seg: 10, sub: 1, w: 'head', cap: [0.1, 0.3], col: T });
}
/** Bailiffs: double-breasted greatcoat, brass boards, big gloves and boots. */
function trooper(S, B, o) {
  const d = B.dy;
  torso(S, B, (t, y) => (y > 0.895 && y < 0.94 ? SOOT : y > 1.17 ? WINE_D : WINE)); arms(S, B, (t, s) => WINE, SOOT, { cuff: BRASS, cuffR: 0.052 });
  legs(S, B, { leg: SOOT, bootCol: 0x2a1c1e, cuff: BRASS, boot: 0.3 });
  coat(S, B, { hem: o.wide ? 0.46 : 0.42, flare: 1.42, open: 0.16, tail: () => 0, col: (t, k) => (k > 0.92 ? BRASS : WINE), lining: WINE_D });
  S.loft([[0, 0.895 + d, 0, B.wa[0] * 1.07, B.wa[1] * 1.09, 'hips'], [0, 0.94 + d, 0.004, B.wa[0] * 1.07, B.wa[1] * 1.09, 'hips']], { seg: 24, sub: 1, n: B.n, cap: [0.15, 0.15], col: SOOT }); S.slab(0, 0.917 + d, B.wa[1] * 1.12, 0.075, 0.06, 0.02, BRASS, 'hips');
  for (const s of [1, -1]) { for (let i = 0; i < 3; i++) S.ball(0.062 * s * (1 + i * 0.18), 0.985 + d + i * 0.06, B.wa[1] * (0.99 + i * 0.045) + 0.006, 0.015, 0.015, 0.01, 0xffd27a, 'spine', { rings: 5, seg: 8 }); S.slab(B.sh * s * 0.86, 1.205 + d, 0, 0.15, 0.03, 0.14, BRASS, 'spine'); pouch(S, B.wa[0] * 0.92 * s, 0.875 + d, 0.09, 0.07, 0.08, 0.05, 0x2a1c1e); }
  S.loft([[0, 1.2 + d, 0, 0.13, 0.125, 'spine'], [0, 1.262 + d, 0.004, 0.115, 0.115, 'spine']], { seg: 18, sub: 1, cap: [0.3, 0.1], col: WINE_D });
  bell(S, B, {});
}

const cache = new Map();
/** Share identical corners: less than half the vertices to skin. */
function weld(g) {
  const A = Object.entries(g.attributes), n = g.attributes.position.count, seen = new Map(), ix = [], keep = [];
  for (let i = 0; i < n; i++) { let k = ''; for (const [, a] of A) for (let c = 0; c < a.itemSize; c++) k += `${Math.round(a.array[i * a.itemSize + c] * 5000)},`; let q = seen.get(k); if (q == null) { q = keep.length; seen.set(k, q); keep.push(i); } ix.push(q); }
  const o = new BufferGeometry(); for (const [name, a] of A) { const d = new a.array.constructor(keep.length * a.itemSize); keep.forEach((i, j) => { for (let c = 0; c < a.itemSize; c++) d[j * a.itemSize + c] = a.array[i * a.itemSize + c]; }); o.setAttribute(name, new BufferAttribute(d, a.itemSize)); } o.setIndex(ix); return o;
}
export function bodyGeometry(kind) {
  let g = cache.get(kind);
  if (!g) { const S = new Sculpt(BONES); CAST[kind](S, BUILD[kind], CREW[kind] || {}); g = weld(S.geometry()); cache.set(kind, g); }
  return g;
}

// --- machines ---------------------------------------------------------------------------------------
/** Repo hound: a brass-jawed racing dog. Rigid parts, posed by the figure. */
export function houndParts() {
  const body = new Sculpt(), head = new Sculpt(), jaw = new Sculpt(), th = new Sculpt(), sh = new Sculpt(), tail = new Sculpt();
  body.loft([[0, -0.01, -0.34, 0.07, 0.075], [0, 0.015, -0.26, 0.095, 0.1], [0, 0.03, -0.1, 0.072, 0.072], [0, 0.005, 0.08, 0.105, 0.125], [0, -0.01, 0.2, 0.115, 0.14], [0, 0.03, 0.31, 0.075, 0.09]], { axis: 'z', seg: 18, col: (t, k, y) => (y < -0.055 ? SOOT : abs(t) < 0.35 ? WINE_D : WINE) });
  for (let i = 0; i < 6; i++) body.loft([[0, 0.1 - abs(i - 3) * 0.004, -0.24 + i * 0.085, 0.016, 0.02], [0, 0.155, -0.27 + i * 0.085, 0.004, 0.006]], { seg: 8, sub: 1, col: BRASS });
  body.loft([[0, 0.02, 0.25, 0.1, 0.115], [0, 0.03, 0.285, 0.095, 0.11]], { axis: 'z', seg: 16, sub: 1, cap: [0.1, 0.1], col: BRASS }); body.slab(0, -0.12, 0.285, 0.09, 0.05, 0.015, 0xffe0a0); for (const s of [1, -1]) body.loft([[0.1 * s, 0.03, -0.2, 0.02, 0.05], [0.1 * s, 0.03, 0.1, 0.016, 0.03]], { axis: 'z', seg: 8, col: [SLOT, 0, 1.6] });
  head.loft([[0, -0.06, -0.12, 0.06, 0.07], [0, 0.0, -0.04, 0.062, 0.068]], { axis: 'c', seg: 12, col: SOOT });
  head.loft([[0, 0.02, -0.06, 0.055, 0.05], [0, 0.035, 0.02, 0.078, 0.07], [0, 0.025, 0.1, 0.066, 0.055], [0, 0.0, 0.22, 0.036, 0.03], [0, -0.008, 0.29, 0.028, 0.022]], { axis: 'z', seg: 16, col: (t, k) => (k > 0.86 ? SOOT : WINE) });
  head.lock([[-0.066, 0.05, 0.075], [0, 0.066, 0.115], [0.066, 0.05, 0.075]], [[0.006, 0.006], [0.01, 0.012], [0.006, 0.006]], [SLOT, 0, 2.8], '-', { up: [0, 0, 1] });
  for (const s of [1, -1]) head.lock([[0.045 * s, 0.075, 0.0], [0.065 * s, 0.14, -0.03], [0.075 * s, 0.2, -0.075]], [[0.03, 0.014], [0.026, 0.012], [0.003, 0.003]], WINE_D, '-', { up: [s, 0, 0.3] });
  jaw.loft([[0, 0, 0, 0.05, 0.026], [0, -0.006, 0.12, 0.038, 0.022], [0, 0.0, 0.2, 0.026, 0.016]], { axis: 'z', seg: 12, col: BRASS }); for (let i = 0; i < 4; i++) for (const s of [1, -1]) jaw.loft([[0.03 * s * (1 - i * 0.12), 0.012, 0.06 + i * 0.04, 0.008, 0.008], [0.03 * s * (1 - i * 0.12), 0.045, 0.06 + i * 0.04, 0.001, 0.001]], { seg: 6, sub: 1, col: 0xfff0d0 });
  th.loft([[0, 0.05, 0, 0.045, 0.075], [0, -0.03, -0.01, 0.04, 0.06], [0, -0.17, -0.03, 0.026, 0.032]], { seg: 12, col: (t, k) => (k > 0.85 ? BRASS : WINE) });
  sh.loft([[0, 0.0, 0, 0.024, 0.028], [0, -0.1, 0.012, 0.018, 0.021], [0, -0.17, 0.018, 0.018, 0.02]], { seg: 10, col: STEEL }); sh.loft([[0, -0.195, 0.0, 0.026, 0.02], [0, -0.198, 0.06, 0.03, 0.017]], { axis: 'z', seg: 10, sub: 1, col: SOOT });
  tail.lock([[0, 0, 0], [0, 0.05, -0.12], [0, 0.16, -0.22]], [[0.02, 0.02], [0.014, 0.014], [0.004, 0.004]], (t, k) => (Math.sin(k * 40) > 0 ? STEEL : SOOT), '-');
  return { body, head, jaw, th, sh, tail };
}
/** Sentry: a brass till on a tripod. */
export function sentryParts() {
  const base = new Sculpt(), top = new Sculpt();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * PI + 0.5, x = Math.sin(a), z = Math.cos(a); base.lock([[x * 0.05, 0.36, z * 0.05], [x * 0.2, 0.24, z * 0.2], [x * 0.33, 0.03, z * 0.33]], [[0.035, 0.035], [0.03, 0.03], [0.026, 0.026]], (t, k) => (k > 0.45 && k < 0.56 ? BRASS : SOOT), '-'); base.ball(x * 0.34, 0.03, z * 0.34, 0.055, 0.03, 0.055, BRASS); }
  base.loft([[0, 0.26, 0, 0.07, 0.07], [0, 0.44, 0, 0.055, 0.055], [0, 0.5, 0, 0.1, 0.1]], { seg: 14, col: (t, k) => (k > 0.8 ? BRASS : STEEL) });
  top.loft([[0, -0.13, 0, 0.17, 0.18], [0, -0.1, 0, 0.18, 0.19], [0, 0.03, -0.01, 0.17, 0.18], [0, 0.13, -0.02, 0.12, 0.13]], { seg: 24, n: 2.8, cap: [0.1, 0.5], col: (t, k, y) => (y < -0.09 ? BRASS : abs(t) < 0.8 && y > -0.005 && y < 0.045 ? 0x120a0c : WINE) });
  top.lock([[-0.1, 0.022, 0.165], [0, 0.022, 0.185], [0.1, 0.022, 0.165]], [[0.008, 0.008], [0.012, 0.014], [0.008, 0.008]], [SLOT, 0, 3], '-', { up: [0, 0, 1] });
  for (const s of [1, -1]) { top.loft([[0.1 * s, -0.045, 0.12, 0.042, 0.042], [0.1 * s, -0.045, 0.3, 0.036, 0.036], [0.1 * s, -0.045, 0.5, 0.032, 0.032]], { axis: 'z', seg: 12, col: (t, k) => (k > 0.88 ? BRASS : STEEL), cap: [0.2, 0.05] }); top.loft([[0.17 * s, 0.0, -0.02, 0.045, 0.07], [0.21 * s, 0.0, -0.02, 0.04, 0.06]], { axis: 'c', seg: 12, sub: 1, col: WINE_D }); }
  top.lock([[0, 0.16, 0.08], [0, 0.2, -0.02], [0, 0.15, -0.12]], [[0.014, 0.014], [0.016, 0.02], [0.014, 0.014]], BRASS, '-', { up: [0, 0.001, 1] });
  return { base, top };
}
