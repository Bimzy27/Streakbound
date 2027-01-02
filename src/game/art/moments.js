import { TAU, GY, $r, mix, clamp, EASE } from './util.js'
import { FOE } from './figure.js'
import { MOVES, INSTEAD } from './moves.js'
import { heroPieces, need } from './painted.js'
import { stand } from './poses.js'
import { REALMS } from './realms.js'
import { tr } from '../../lib/words'
/* The few seconds that matter most: the camera comes close, the chain of a finished habit winds round his weapon, and one blow lands that everybody sees.
   Otherwise he stays small in a big world. Everything here is for show: the page says what happened, and the fight plays it.

   What a page can ask for, through live.ts:
     moment('cast', kind, label, { first, wound })   a habit was finished. Its chain link has just flown into his weapon (ui/link.ts). first: the first of the day, with the camera.
     moment('wound', wound)                          the same blow without a habit of its own, such as for steps that came in while the app was closed.
       wound: { of, left, text?, name?, realm?, last? }
         of    how many pieces the health of this boss is made of, one for each habit that is due
         left  how many are left after this blow. The pieces that break off are counted from what was shown last, or are one
         text  what is written at the blow, such as '-37%'
         name  written over the health
         realm whose boss it is, 0 to 6, when it is not the one of this realm. Whoever is not standing there steps in for the blow and leaves again
         last  it falls, in close-up
     moment('worn')                                  he has something new on.
     act('calmly')                                   the person taps: the camera goes back at once.
   The fight answers with told('scene', 'near' | 'wound' | '')  the camera is close, and the readouts step aside,
   and with told('wounded', left)  at the very moment the blow lands. */
const TALL = 56 // how tall a hero is in the view's units
export const NEAR = .28 // and how much of the width of the stage he takes up close by
/** Comes close. to: 'hero', or 'both' for him and the boss. secs: how long it stays. most: no closer than that, for moves without pictures as large as his great blow has (upClose in fight.js). */
export function close(f, to, secs, bars, most) { if (f.calm) return; const o = f.lens ||= { p: 0, v: 0, Z: 0, X: 0, Y: 0 }; o.to = to; o.most = most; o.left = Math.max(o.left || 0, secs); o.bars = bars; if (!o.said) { o.said = true; f.ontell?.('scene', bars ? 'wound' : 'near') } }
const nearest = f => clamp(NEAR * f.V / TALL, 1.3, 2.6)
export function goal(f) {
  const Z = Math.min(nearest(f), f.lens.most || 9), z0 = f.near0, foe = f.lens.to === 'both' && f.E.find(e => e.boss); if (!foe) return [Z, f.V * (f.lens.most ? .26 : .4) - (f.hx + 8) * z0 * Z, 282 - GY * Z]
  const l = f.hx - 50, r = Math.min(Math.max(f.hx + 250, foe.x + 46 * foe.big * 1.15), f.W + 30), z = clamp(Math.min((f.V - 12) / ((r - l) * z0), (f.lens.bars ? 205 : 236) / (98 * foe.big * z0)), 1.05, Z); return [z, clamp(f.V / 2 - (l + r) / 2 * z0 * z, f.V - f.V * z, 0), 280 - GY * z]
}
/** Where the camera is: how many times larger, and how far to the side and down, in the view's units. Nothing at all while it rests. */
export const view = f => { const o = f.lens; return o ? [1 + (o.Z - 1) * o.p, o.X * o.p, o.Y * o.p] : null }
export function step(f, raw) {
  const o = f.lens; if (o) {
    o.left -= raw; const on = o.left > 0, g = goal(f); if (o.p < .04) [o.Z, o.X, o.Y] = g; else { const q = 1 - Math.exp(-raw * 7); ['Z', 'X', 'Y'].forEach((k, i) => { o[k] = mix(o[k], g[i], q) }) }
    // A spring without a bounce: it sets off gently, and it lands gently.
    const w = on ? 9 : 7; o.v += (w * w * (+on - o.p) - 2 * w * o.v) * raw; o.p = clamp(o.p + o.v * raw); if (!on && o.said) { o.said = false; f.ontell?.('scene', '') } if (!on && o.p < .004) f.lens = null
  }
  if (f.bar) { if (f.bar.off) f.bar.off.t += raw; if (!f.lens) f.bar = null }
  if (f.halt > 0) f.halt -= raw; const b = f.bound; if (b) { b.t += raw; if (!b.hit && b.t >= b.secs) { b.hit = true; b.then() } if (b.t > b.secs + .5) f.bound = null }
  const a = f.final; if (a) { a.t += raw; if (a.t >= a.at) { f.final = null; a.then() } }
}
/** Gets everything out of the way: the person has seen enough. */
export function calm(f) { if (f.lens) f.lens.left = 0; f.halt = 0; if (f.bound && !f.bound.hit) f.bound.t = f.bound.secs }
/** Whether something is being played that the next moment has to wait for. */
export const busy = f => !!(f.bound && !f.bound.hit || f.final || f.guest && !f.guest.done)

/** The name of his one great blow, whatever he fights with. */
export const great = f => INSTEAD[f.way]?.slam || 'slam'
const HITS = ['quake', 'hit', 'comet', 'rain', 'arrow', 'nova', 'beam']
/** When it lands, in seconds after it began. What falls from the sky needs a moment more. */
const lands = n => { const m = MOVES[n], e = m.ev.filter(e => HITS.includes(e[1])).pop(); return e[0] * m.dur + (e[1] === 'comet' ? .3 : e[1] === 'rain' ? .22 : 0) }
/** He puts everything into one blow. then: what happens as it lands. */
export function blow(f, then) {
  const n = great(f); f.queue = []; f.coming = null; f.big = 1; f.pace = 0; f.was = false; f.halt = 0; f.c = stand(f); f.atk = { n, m: MOVES[n], t: 0, from: { ...f.c }, ei: new Set(), after: 'idle', great: true }; if (then) f.final = { t: 0, at: lands(n), then }
}

/** The link has arrived. The chain winds itself round his weapon, and then the habit does what it does. */
export function bind(f, c, secs, then) { f.atk = null; f.queue = []; f.c = stand(f); f.pace = 0; f.was = false; f.since = 9; f.halt = secs + .05; f.ring('equip'); f.bound = { t: 0, secs, then, c } }
const LINK = ['#0b2a30', '#18bfae', '#8ff7e6']
/** One link of the chain, seen from the front or from its edge, as in the bar of habits. */
const link = (g, x, y, a, w, h, edge) => { g.save(); g.translate(x, y); g.rotate(a); const r = (k, l, c) => { g.lineWidth = l; g.strokeStyle = c; g.beginPath(); if (edge) { g.moveTo(-w * .42, 0); g.lineTo(w * .42, 0) } else g.roundRect(-w / 2, -h / 2, w, h, h * .46); g.stroke() }; g.lineCap = 'round'; r(0, 7, LINK[0]); r(0, 3.8, LINK[1]); g.globalAlpha *= .9; g.beginPath(); g.lineWidth = 1.3; g.strokeStyle = LINK[2]; if (edge) { g.moveTo(-w * .3, -.9); g.lineTo(w * .3, -.9) } else { g.moveTo(-w * .28, -h / 2); g.lineTo(w * .3, -h / 2) } g.stroke(); g.restore() }
/** What the chain winds round, from one end to the other. A bow is held in its middle. */
const shaft = f => { const s = f.look(f.pose()); if (f.way !== 'bow') return [s.hand, s.tip]; const [x, y] = s.hand; return [[x - 5, y + 34], [x + 9, y - 42]] }
/** back: the half of it that runs behind the weapon. */
export function drawChain(f, back) {
  const b = f.bound; if (!b || f.emit) return; const g = f.g, out = b.hit ? (b.t - b.secs) / .5 : 0, u = clamp(b.t / b.secs / .8); if (out >= 1 || b.hit && !back) return
  if (b.hit) return // it has burst into shards by now
  const [[hx, hy], [tx, ty]] = shaft(f), dx = tx - hx, dy = ty - hy, L = Math.hypot(dx, dy) || 1, ax = dx / L, ay = dy / L, n = Math.max(6, Math.round(L / 9)), tight = 1 - .35 * EASE.i(clamp((b.t / b.secs - .7) / .3)); g.save()
  for (let i = 0; i < n; i++) { const q = clamp(u * n * 1.15 - i); if (q <= 0) continue; const v = .06 + i / n * .9, turn = i * 1.9, side = Math.sin(turn), front = Math.cos(turn) > -.2; if (front === !!back) continue; const wide = (11 + (1 - q) * 46) * tight, at = L * v, x = hx + ax * at - ay * side * wide, y = hy + ay * at + ax * side * wide; g.globalAlpha = q; link(g, x, y, Math.atan2(ay, ax) + (front ? .9 : -.9), 15, 9, i % 2) } g.restore()
}
const burst = f => { const [a0, a1] = shaft(f); f.many(12, i => { const u = i / 12, a = $r(TAU); return { k: 'shard', x: mix(a0[0], a1[0], u), y: mix(a0[1], a1[1], u), c: LINK[i % 3 ? 1 : 2], vx: Math.cos(a) * 190, vy: Math.sin(a) * 190 - 110, g: 700, s: $r(3, 6), rot: $r(TAU), vr: $r(-12, 12), life: $r(.35, .65) } }) }

/** A habit was finished: the chain, and then his blow. */
export function habit(f, h, label, { first, wound: w, then }) {
  const secs = first || w ? .62 : .42; if (first || w) close(f, w ? 'both' : 'hero', secs + 1.05, !!w); if (w) bring(f, w)
  bind(f, LINK, secs, () => { burst(f); then(); if (w) return land(f, w); if (first) blow(f) }); return secs + 1.25 + (w ? .5 : 0)
}
// ---- the boss of the day
/** Whoever is struck has to be there. One that is not steps in from the right, and a boss of another realm makes room for the blow. */
function bring(f, w) {
  const realm = w.realm ?? f.realm; if (f.E.some(e => e.boss && e.hp > 0 && (e.realm ?? f.realm) === realm)) { if (f.guest) { f.guest.done = false; f.guest.t = 0 } return } const e = { k: f.lair.boss, boss: true, guest: true, realm, s: 1.5 * 1.85, big: 2.2, x: f.W + 90, y: 0, z: 0, vz: 0, vx: 0, hp: 24, max: 24, id: $r(99), age: $r(.6), from: 0, hit: 0, sq: 0 }
  need([...heroPieces(f.hero, f.gear), ...[0, 1, 2, 3, 4, 5].map(n => `boss${realm}-${n}`)]).catch(() => {}); f.E = [e]; f.guest = { e, t: 0 }; f.ring('roar-' + realm)
}
function land(f, w) {
  // A new realm may have begun while the chain was winding itself up: then its boss stands there by now.
  if (!f.E.some(e => e.boss && e.hp > 0 && (e.realm ?? f.realm) === (w.realm ?? f.realm))) { bring(f, w); const { e } = f.guest; e.x = f.hx + 46 * e.big + 62 }
  const e = f.E.find(e => e.boss), had = Math.min(w.of, Math.max(w.left + 1, f.bar?.key === w.of + (w.name || '') ? f.bar.left : 0)); f.bar = { ...w, key: w.of + (w.name || ''), left: had, off: null }
  blow(f, () => {
    f.ontell?.('wounded', String(w.left)); f.bar.off = { from: w.left, to: had, t: 0, seed: $r(9) }; f.bar.left = w.left; f.ring('crit'); f.ring('slam'); f.stop = .16; f.shake = Math.max(f.shake, 12); const q = e || { x: f.hx + 150, s: 2, big: 2 }, x = f.edgeOf(q), y = GY - 74
    if (e) { e.hit = .2; e.sq = 1.6; e.vx += 130 } f.p({ k: 'crit', x, y, c: f.fx, s: 58, life: .4, rot: $r(-.5, .1), seed: $r(9) }); f.many(12, () => ({ k: 'rock', x: x + $r(0, 40), y: y + $r(-50, 20), c: REALMS[q.realm ?? f.realm].body2, vx: $r(-60, 300), vy: $r(-420, -90), g: 820, s: $r(4, 9), rot: $r(TAU), vr: $r(-10, 10), life: $r(.6, 1.1) }))
    if (w.text) f.F.push({ x, y: y - 46, vx: 0, vy: -96, a: 0, t: 0, slow: .5, crit: true, tag: true, n: w.text })
    if (w.last && e) { close(f, 'both', 1.9, true); e.hp = 0; f.kill(e, GY - f.midOf(e), FOE[e.k]); f.E = f.E.filter(o => o !== e) } else if (f.lens) f.lens.left = Math.max(f.lens.left, .95)
    if (f.guest) { f.guest.done = true; f.guest.t = 0 }
  })
}
export function wound(f, w) { close(f, 'both', 1.9, true); bring(f, w); f.halt = .5; f.final = { t: 0, at: .5, then: () => land(f, w) }; return 2.2 }
/** A guest that still stands turns away again once it was seen. */
export function guests(f, raw) { const o = f.guest; if (!o) return; o.t += raw; const { e } = o; if (!f.E.includes(e)) { f.guest = null; return } if (!o.done) e.x = mix(e.x, f.hx + 46 * e.big + 62, 1 - Math.exp(-raw * 8)); if (o.done && o.t > .9) { e.x += 420 * raw; if (e.x - 60 * e.big > f.W || o.t > 2.4) { f.E = f.E.filter(x => x !== e); f.guest = null; f.spawn() } } }
/** Its health in pieces, over the picture while the camera is close. What the blow took breaks off and falls. */
export function drawBar(f, g, T, poly) {
  const b = f.bar, o = f.lens; if (!b) return; if (!o || !o.bars && !b.off) { return } const a = clamp(o.p * 1.6 - .3), w = Math.min(330, f.V - 44), x = (f.V - w) / 2, y = 42, gap = 4, n = Math.min(12, b.of), each = (w - gap * (n - 1)) / n, part = b.of / n; g.save(); g.globalAlpha = a; if (b.name) T(b.name, f.V / 2, 32, Math.min(20, w * 1.7 / b.name.length), '#fff')
  const cell = (i, dx, dy, r, lit) => { const q = x + i * (each + gap); g.save(); g.translate(q + each / 2 + dx, y + 8 + dy); g.rotate(r); const s = (k, c) => { g.fillStyle = c; g.fill(poly([[-each / 2 - k, -8 - k], [each / 2 - 4 + k, -8 - k], [each / 2 + k, 8 + k], [-each / 2 + 4 - k, 8 + k]])) }; s(3, '#0d0716'); s(0, lit ? '#e8394c' : '#2a1d38'); if (lit) { g.fillStyle = '#ff8a92'; g.fill(poly([[-each / 2, -8], [each / 2 - 4, -8], [each / 2 - 2, -2], [-each / 2 + 2, -2]])) } g.restore() }
  const from = Math.ceil(b.left / part); for (let i = 0; i < n; i++) cell(i, 0, 0, 0, i < from); const f0 = b.off; if (f0) { const t = f0.t; for (let i = from; i < Math.ceil(f0.to / part); i++) { g.globalAlpha = a * clamp(1.9 - t * 1.6); cell(i, (i % 2 ? 26 : 44) * t, -60 * t + 210 * t * t, (i % 2 ? 1 : -1) * 1.9 * t, true); if (t < .12) { g.fillStyle = '#ffffff'; g.globalAlpha = a; const q = x + i * (each + gap); g.fillRect(q - 2, y - 3, each + 4, 22) } } } g.restore()
}
/** Words for a boss as it steps in. */
export const title = (f, e) => e.name || f.stage?.name || tr(REALMS[e.realm ?? f.realm].boss)
