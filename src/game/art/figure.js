import { TAU, GY, mix, clamp, EASE, near, blend, hex, TONE } from './util.js'
import { stroke } from './brush.js'
import { REALMS, under } from './realms.js'
import { figure, folkOf, HEROES } from './heroes.js'
import { ART, GLOW, grow } from './gear.js'
/* How a figure moves: the poses, the timing of a move, the cloth. painted.js hangs the paintings on it. It also has the pen for what is still
   drawn, such as the icons. It knows nothing about fights, effects or screens.
   Two things stand on it: the live fight in the app (fight.js) and the small, thrifty one on the home screen (src/widget/scene.js). */
const TIERS = [{ n: 'Day 1', L: 104, w: 11.5, arc: .96 }, { n: 'Day 7', L: 118, w: 13, arc: 1.0 }, { n: 'Day 30', L: 132, w: 15, arc: 1.08, waves: 1 }, { n: 'Day 100', L: 148, w: 17, arc: 1.16, waves: 1, aura: 1 }]
// r half as wide as it is, h where a hit lands, v walking speed.
const FOE = {
  wolf: { r: 27, h: 22, hp: 2.4, v: 74 }, spider: { r: 27, h: 20, hp: 2.4, v: 52 }, skeleton: { r: 22, h: 40, hp: 3, v: 34 }, elemental: { r: 28, h: 44, hp: 5, v: 24 },
  bat: { r: 15, h: 16, hp: 2, v: 56, fly: 88 }, ghost: { r: 24, h: 46, hp: 3.4, v: 34, fly: 8 }, golem: { r: 32, h: 60, hp: 6, v: 22 },
  treant: { r: 40, h: 66, hp: 8, v: 18 }, demon: { r: 38, h: 66, hp: 8, v: 20 }, dragon: { r: 46, h: 54, hp: 9, v: 18 },
  // The ones at home in one realm: a beast or raider, one that flies, one in heavy armor.
  stag: { r: 33, h: 32, hp: 2.6, v: 70 }, hornet: { r: 23, h: 29, hp: 2, v: 62, fly: 62 }, stump: { r: 28, h: 41, hp: 4.6, v: 26 },
  drowned: { r: 25, h: 41, hp: 2.8, v: 42 }, angler: { r: 28, h: 31, hp: 2.4, v: 46, fly: 48 }, crab: { r: 37, h: 29, hp: 4.8, v: 30 },
  raptor: { r: 31, h: 36, hp: 2.6, v: 78 }, vulture: { r: 25, h: 34, hp: 2.2, v: 58, fly: 62 }, scorpion: { r: 37, h: 29, hp: 4.4, v: 36 },
  sporeling: { r: 28, h: 38, hp: 3.2, v: 38 }, moth: { r: 25, h: 34, hp: 2, v: 52, fly: 58 }, beetle: { r: 36, h: 29, hp: 4.8, v: 28 },
  sabre: { r: 33, h: 29, hp: 2.8, v: 72 }, owl: { r: 25, h: 34, hp: 2.2, v: 58, fly: 62 }, sentinel: { r: 31, h: 45, hp: 5, v: 24 },
  salamander: { r: 36, h: 25, hp: 2.8, v: 60 }, imp: { r: 21, h: 31, hp: 1.8, v: 60, fly: 60 }, furnace: { r: 33, h: 41, hp: 5.2, v: 24 },
  ghoul: { r: 27, h: 36, hp: 2.6, v: 58 }, ray: { r: 31, h: 27, hp: 2.2, v: 58, fly: 64 }, husk: { r: 28, h: 45, hp: 4.6, v: 28 },
  scout: { r: 20, h: 30, hp: 2.4, v: 46 }, warrior: { r: 25, h: 40, hp: 4, v: 32 }, caster: { r: 20, h: 38, hp: 2.6, v: 30 }
}
/** What each kind is weak to, the same in every realm, so it can be learned: beasts, raiders and bones fall to a blade, what flies, climbs or keeps away to an arrow, heavy armor and spirits to magic. */
const WEAK = Object.fromEntries(Object.entries({
  melee: 'wolf scout skeleton stag drowned raptor sporeling sabre salamander ghoul', ranged: 'bat spider caster hornet angler vulture moth owl imp ray', magic: 'warrior ghost elemental stump crab scorpion beetle sentinel furnace husk'
}).flatMap(([w, l]) => l.split(' ').map(k => [k, w])))
/** Who lives where. own: at home here and nowhere else, one for each weakness. They lead two packs of three, the third is the old guard that is met everywhere:
    enough of them that a realm feels like itself, and never only them. scout, warrior and caster are soldiers of the other side. A pack shares one weakness, three packs for each (tested).
    Keep to three of the old monsters in a realm: all of them wait in the phone's memory. The last wave is the realm's boss. */
const LAIR = [
  { boss: 'treant', own: ['stag', 'hornet', 'stump'], waves: [['stag', 'stag'], ['scout', 'stag'], ['wolf', 'wolf', 'scout'], ['hornet', 'hornet'], ['hornet', 'spider', 'hornet'], ['spider', 'spider'], ['stump', 'stump'], ['warrior', 'stump'], ['warrior', 'elemental'], ['boss']] },
  { boss: 'elemental', own: ['drowned', 'angler', 'crab'], waves: [['drowned', 'drowned'], ['scout', 'drowned', 'drowned'], ['scout', 'wolf'], ['angler', 'angler'], ['caster', 'angler'], ['caster', 'bat', 'bat'], ['crab', 'crab'], ['warrior', 'crab'], ['ghost', 'warrior'], ['boss']] },
  { boss: 'golem', own: ['raptor', 'vulture', 'scorpion'], waves: [['raptor', 'raptor'], ['scout', 'raptor', 'raptor'], ['wolf', 'wolf'], ['vulture', 'vulture'], ['vulture', 'caster', 'vulture'], ['spider', 'caster'], ['scorpion', 'scorpion'], ['warrior', 'scorpion'], ['warrior', 'elemental'], ['boss']] },
  { boss: 'treant', own: ['sporeling', 'moth', 'beetle'], waves: [['sporeling', 'sporeling'], ['skeleton', 'sporeling'], ['skeleton', 'skeleton'], ['moth', 'moth'], ['moth', 'caster', 'moth'], ['spider', 'spider'], ['beetle', 'beetle'], ['warrior', 'beetle'], ['ghost', 'ghost'], ['boss']] },
  { boss: 'golem', own: ['sabre', 'owl', 'sentinel'], waves: [['sabre', 'sabre'], ['scout', 'sabre'], ['wolf', 'wolf', 'scout'], ['owl', 'owl'], ['owl', 'caster', 'owl'], ['bat', 'caster', 'bat'], ['sentinel', 'sentinel'], ['ghost', 'sentinel'], ['ghost', 'warrior'], ['boss']] },
  { boss: 'demon', own: ['salamander', 'imp', 'furnace'], waves: [['salamander', 'salamander'], ['scout', 'salamander'], ['scout', 'skeleton', 'skeleton'], ['imp', 'imp', 'imp'], ['imp', 'caster', 'imp'], ['bat', 'caster', 'bat'], ['furnace', 'furnace'], ['warrior', 'furnace'], ['elemental', 'elemental'], ['boss']] },
  { boss: 'dragon', own: ['ghoul', 'ray', 'husk'], waves: [['ghoul', 'ghoul'], ['scout', 'ghoul', 'ghoul'], ['skeleton', 'skeleton'], ['ray', 'ray'], ['caster', 'ray'], ['bat', 'bat', 'caster'], ['husk', 'husk'], ['warrior', 'husk'], ['warrior', 'ghost', 'ghost'], ['boss']] }
]
const SETS = ['wood', 'tide', 'dust', 'gloam', 'frost', 'cinder', 'eclipse']
/** The other side: who they are and what they carry. They wear the colours of the realm they hold. */
const RIVALS = {
  dawn: { scout: ['goblin', 'cleaver'], warrior: ['orc', 'ax-doom'], caster: ['darkelf', 'st-ember'] }, maw: { scout: ['dwarf', 'breaker'], warrior: ['guard', 'knight'], caster: ['elf', 'bo-long'] }
}
const REST = { sw: -2.5, fl: 1, re: 15, lean: 0, ox: 0, jy: 0, cr: 0, rot: 0, sy: 1, pl: 0 }, RUN = 13, STANCE = .34


// A solid dark oval on the ground, with a clean edge.
const SHADE = {}, shade = () => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 128; c.height = 32; g.fillStyle = 'rgba(8,4,12,.72)'; g.beginPath(); g.ellipse(64, 16, 56, 13, 0, 0, TAU); g.fill(); return c }

class Figure {
  /** g is where it draws. gear, hero, realm and tier say who. */
  constructor(o = {}) { if (o.race) o.hero = figure(o.race, o.gear); Object.assign(this, { realm: 0, hero: 'wanderer', gear: {}, tier: 1 }, o); this.t = this.run = this.pace = 0; this.c = { ...REST }; this.atk = null; this.buff = { swift: 0, fuel: 0 }; this.blink = 2; this.low = 1; this.cloak = Array.from({ length: 10 }, () => ({ x: 0, y: GY, px: 0, py: GY })) }
  get Z() { return HEROES[this.hero] }
  /** Which side he fights against. */
  get side() { return ['orc', 'goblin', 'darkelf', 'mino', 'troll', 'hollow'].includes(folkOf(this.hero)) ? 'maw' : 'dawn' }
  get angry() { return !!(this.atk && this.atk.t < .7) || this.fierce } get shut() { return this.blink < 0 && !this.angry }
  /** How he fights, read from what he holds. */
  get way() { return ART[this.gear.weapon]?.way || (ART[this.gear.off]?.held === 'shield' ? 'shield' : 'blade') }
  /** How much of its length a weapon really has in front of the fist: staves are held near the middle. */
  get fore() { return 1 }
  get far() { const w = this.way; return w === 'bow' || w === 'staff' }
  tone(k) { return TONE['t' + this.realm + k] ||= blend(k.length < 7 ? '#ffffff' : k, this.R.body, .02) }
  get INK() { return TONE['i' + this.realm] ||= blend(this.R.body, '#160d12', .88) }
  shades(k) {
    const R = this.R, id = 's' + this.realm + (this.dim ? 1 : 0) + k; if (TONE[id]) return TONE[id]; let m = this.tone(k)
    if (this.dim) m = blend(m, blend(R.body2, '#241a40', .4), .34); const [r, G, u] = hex(m), top = Math.max(r, G, u), pale = Math.min(...hex(m)) > 175, sh = k === 'skin' ? blend(m, G > r ? '#0c4a30' : r > u ? '#a03c30' : '#4a2a88', G > r ? .42 : .36) : pale ? blend(m, r > u + 14 ? '#a8713c' : '#5a6cb0', .5) : blend(m, r > u ? '#4a1420' : '#160f4a', .44); return TONE[id] = [blend(sh, '#160a14', .66), sh, m, pale ? '#ffffff' : blend(m, r > u ? '#fff3b8' : '#e8fbff', k === 'skin' ? .42 : top < 110 ? .2 : .42)]
  }
  get fx() { return this.light(this.gear.weapon) }
  light(id) { const x = ART[id]?.x; return x ? GLOW[x] : this.R.blade }
  lit(c, l) { const g = this.g; if (!Array.isArray(l)) l = [l]; if (this.sil) { for (const p of l) this.edge(p, 4.8); return } g.fillStyle = c; for (const p of l) g.fill(p); if (!this.emit) { g.strokeStyle = blend(c, '#3a1c40', .5); g.lineWidth = .8; g.lineJoin = 'round'; for (const p of l) if ((p.z || 0) > 3) g.stroke(p) } }
  flat(c, l) { if (this.emit || this.sil) return; this.g.fillStyle = c; for (const p of Array.isArray(l) ? l : [l]) this.g.fill(p) }
  worn(k) { return ART[this.gear[k]] || null }
  // everything an item needs to draw itself; lights are the only thing painted in the glow pass, and plain gear has none
  kit(k, o) { const plain = (ART[this.gear[k]]?.g ?? 3) < 3; return { X: this.light(this.gear[k] || ''), t: this.t, F: (c, l) => this.flat(c, l), f: this, P: (c, l) => { if (!this.emit) this.part(c, l) }, G: (c, l) => { if (!plain) this.lit(c, l); else if (!this.emit) this.part(c, l) }, pen: (...a) => this.pen(...a), ...o } }
  get R() { return under(this.realm, this.veil) } get Q() { return TIERS[this.tier] } get size() { return this.buff.fuel > 0 ? 1.28 : 1 }
  keys(a, u) {
    const c = { ...a.from }, K = a.m.k; let t0 = 0, prev = a.from, sw = a.from.sw
    for (let i = 0; i < K.length; i++) { const [t1, v, e] = K[i], n = { ...prev }; for (const q in v) if (q !== 'sw' && q !== 'd') n[q] = v[q]; n.sw = v.sw !== undefined ? near(sw, v.sw) : sw + (v.d || 0); if (u < t1 || i === K.length - 1) { const f = EASE[e || 'd'](clamp((u - t0) / (t1 - t0))); for (const q in REST) c[q] = mix(prev[q], n[q], f); return c } prev = n; sw = n.sw; t0 = t1 } return c
  }
  // A row of points that trails behind him, such as a cape.
  sim(c, L, wt, nk, raw, sc) {
    c[0].x = nk[0]; c[0].y = nk[1]
    for (let i = 1; i < c.length; i++) { const o = c[i], vx = (o.x - o.px) * .88, vy = (o.y - o.py) * .88; o.px = o.x; o.py = o.y; o.x += vx - (40 + sc * 4.5 + Math.sin(this.t * 8 + i) * 80) * raw * raw * 8; o.y += vy + wt * raw * raw * 8 + Math.sin(this.t * 11 - i * .9) * .34 }
    for (let k = 0; k < 5; k++) for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i], dx = b.x - a.x || .01, dy = b.y - a.y, d = Math.hypot(dx, dy), m = (d - L) / d; if (i === 1) { b.x -= dx * m; b.y -= dy * m } else { a.x += dx * m * .5; a.y += dy * m * .5; b.x -= dx * m * .5; b.y -= dy * m * .5 } b.y = Math.min(b.y, GY - 2) }
  }
  // ---- the rig: big head, small body, bigger sword
  pose(c = this.c, run = this.run, m = this.pace) {
    const K = this.Z.rig, idle = 1 - m, u = run % 1, J = c.jy * 1.2, bob = Math.sin(run * TAU * 2 + .9) * 3.6 * m + Math.sin(this.t * 2.1) * 1.1 * idle, lt = c.lean * .8 + .03 + .2 * m + (K.stoop || 0), x = this.hx + c.ox, hip = [x, GY - K.hip + c.cr * 1.5 + bob + J], n = Math.sin(lt), q = Math.cos(lt), sh = [hip[0] + n * K.sp, hip[1] - q * K.sp], hd = [sh[0] + n * 14 + 2.5, sh[1] - q * (K.R + K.neck + 4)]
    const foot = o => { const s = (u + o) % 1; let fx, fy = 0, r = 0; if (s < STANCE) { fx = mix(K.st, -K.st, s / STANCE); r = mix(-.2, .55, s / STANCE) } else { const v = (s - STANCE) / (1 - STANCE), e = v * v * (3 - 2 * v); fx = mix(-K.st, K.st, e); fy = Math.sin(v * Math.PI) ** .8 * 15 * (1 - v * .3); r = mix(1.15, -.3, e) } const st = o ? -13 : 11, wide = this.atk && !this.atk.m.air ? 1.35 : 1, up = c.jy < -6 ? 1 : 0; return [x + fx * m + st * idle * wide + (up ? (o ? -5 : 5) : 0), Math.min(GY - 4, GY - 4 - fy * m + J * (up ? .92 : 1) - (up ? (o ? 6 : 15) : 0)), r * m + (up ? .55 : 0)] }
    const dx = Math.cos(c.sw), dy = Math.sin(c.sw) * c.fl, up = Math.max(0, -dy), hand = [sh[0] + 5 + dx * c.re * 1.2 + this.low * 6 + up * (this.atk ? 10 : 0), sh[1] + 6 + dy * c.re * 1.2 - up * (this.atk ? 25 : 2.6) + this.low * (dy < 0 ? 17 : 5)], sy = 1 + (c.sy - 1) * .5
    return { x, hip, sh, hd, hand, dx, dy, fl: c.fl, lean: lt, rot: c.rot, pl: c.pl, sy, f1: foot(0), f2: foot(.5), neck: [sh[0] - 5, sh[1] - 2], mid: [x, GY - 44 + J], base: GY + J }
  }
  spot(p, a) { const z = this.Z.rig.z || 1; let [x, y] = a; y = p.base + (y - p.base) * p.sy * z; x = p.x + (x - p.x) * (2 - p.sy) * z; if (p.rot) { const c = Math.cos(p.rot), s = Math.sin(p.rot), dx = x - p.mid[0], dy = y - p.mid[1]; x = p.mid[0] + dx * c - dy * s; y = p.mid[1] + dx * s + dy * c } return [x, y] }
  look(p) { const L = this.Q.L * this.size * (this.Z.len || 1) * (ART[this.gear.weapon]?.long || 1) * grow('weapon', this.gear.weapon), f = this.atk?.m.fly; if (f && this.atk.t > f[0] && this.atk.t < f[1]) { const u = (this.atk.t - f[0]) / (f[1] - f[0]), a = u * 34, c = [this.hx + 26 + Math.sin(u * Math.PI) ** .7 * Math.min(190, this.W - this.hx - 50), GY - 44 - Math.sin(u * TAU) * 16], d = [Math.cos(a), Math.sin(a) * .5]; return { loose: 1, hand: [c[0] - d[0] * L * .5, c[1] - d[1] * L * .5], d, tip: [c[0] + d[0] * L * .5, c[1] + d[1] * L * .5], L } } return { hand: p.hand, d: [p.dx, p.dy], tip: this.spot(p, [p.hand[0] + p.dx * L * this.fore, p.hand[1] + p.dy * L * this.fore]), L } }
  ink(age) { const p = this.pose(), s = this.look(p), b = s.loose ? s.hand : this.spot(p, [p.hand[0] + p.dx * s.L * .34, p.hand[1] + p.dy * s.L * .34]); this.trail.push({ x: s.tip[0], y: s.tip[1], bx: b[0], by: b[1], t: -age }) }

  // ---- drawing
  // A clean cartoon line: flat colour, one shadow side, a thin light side and a smooth dark outline. Everything is drawn twice:
  // first a wider dark copy (sil), then the colours on top, which leaves one even outline around the whole figure.
  outlined(fn) { this.sil = 1; fn(); this.sil = 0; fn() }
  edge(p, w = 5.4) { const g = this.g; g.strokeStyle = this.INK; g.lineJoin = g.lineCap = 'round'; g.lineWidth = w; g.stroke(p); if (this.mark) this.reach(p, w) }
  // While a picture is made, notes how far the outline reaches (see reel.js).
  reach(p, w) { if (p.all) { for (const q of p.all) this.reach(q, w); return } if (p.w === undefined) return; const m = this.g.getTransform(), k = this.mark, a = (p.w + w) / 2, b = (p.h + w) / 2, x = m.a * p.cx + m.c * p.cy + m.e, y = m.b * p.cx + m.d * p.cy + m.f, dx = Math.abs(m.a) * a + Math.abs(m.c) * b, dy = Math.abs(m.b) * a + Math.abs(m.d) * b; k[0] = Math.min(k[0], x - dx); k[1] = Math.min(k[1], y - dy); k[2] = Math.max(k[2], x + dx); k[3] = Math.max(k[3], y + dy) }
  part(role, list, hit) {
    const g = this.g; if (!Array.isArray(list)) list = [list]; if (this.sil) { for (const p of list) this.edge(p); return }
    const C = this.shades(role); g.lineJoin = 'round'
    for (const p of list) {
      const z = p.z || 8
      // Hard planes, as if cut with a knife: a deep shadow on the lower left, a bright edge on the upper right, held off the line a little.
      if (z > 3.4) { const k = clamp(z * .23, .9, 7.5); g.fillStyle = C[2]; g.fill(p); g.save(); g.clip(p); const o = new Path2D(); o.rect(-3000, -3000, 6000, 6000); o.addPath(p, new DOMMatrix([1, 0, 0, 1, k, -k * .7])); g.fillStyle = C[1]; g.fill(o, 'evenodd')
        if (z > 7 && !this.lite) { const t = clamp(z * .07, .9, 2.4), i = clamp(z * .055, .8, 1.7), h = new Path2D(), n = new Path2D(); h.addPath(p, new DOMMatrix([1, 0, 0, 1, -i, i * .8])); g.clip(h); n.rect(-3000, -3000, 6000, 6000); n.addPath(p, new DOMMatrix([1, 0, 0, 1, -i - t, (i + t) * .85])); g.fillStyle = C[3]; g.fill(n, 'evenodd') } g.restore() } else { g.fillStyle = C[2]; g.fill(p) }
      g.strokeStyle = C[0]; g.lineWidth = clamp(z * .13, .8, 2); g.stroke(p)
    }
  }
  pen(p, w = 1.2, a, b, c) { if (this.emit || this.sil) return; const g = this.g; g.fillStyle = c || this.INK; if (!c) g.globalAlpha *= .72; g.fill(stroke(p, Math.max(.8, w), a ?? .5, b ?? .4)); if (!c) g.globalAlpha /= .72 }
  turner(p) { const g = this.g, z = this.Z.rig.z || 1; return () => { if (p.rot) { g.translate(...p.mid); g.rotate(p.rot); g.translate(-p.mid[0], -p.mid[1]) } g.translate(p.x, p.base); g.scale((2 - p.sy) * z, p.sy * z); g.translate(-p.x, -p.base) } }
  shadow(x, r) { this.g.drawImage(SHADE.c ||= shade(), x - r * 1.15, GY + 3 - r * .2, r * 2.3, r * .4) }
}
/** How high the middle of it is. Bosses are all painted about 96 tall, whatever their kind. */
export const midOf = e => e.boss ? 50 * e.big : FOE[e.k].h * e.s
export { TIERS, FOE, LAIR, WEAK, SETS, RIVALS, REST, RUN, STANCE, Figure }
