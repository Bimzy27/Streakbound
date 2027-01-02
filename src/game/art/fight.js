import { TAU, H, GY, HZ, ZOOM, TOP, $r, mix, clamp, damp, hash, EASE, near, band, blend, BEAST } from './util.js'
import { form, oval, poly } from './brush.js'
import { REALMS } from './realms.js'
import { paintScene, SPEED, TW } from './scenes.js'
import { MOVES, COMBOS, INSTEAD, WAYS } from './moves.js'
import { figure } from './heroes.js'
import { Fx } from './fx.js'
import { GLOW, gloryOf } from './gear.js'
import { formOf, kindOf, WINGED } from './painted.js'
import { ICONS } from './icons.js'
import { REEL } from './reel.js'
import { show as showSign, skilled } from './skills.js'
import { slain } from './slain.js'
import { blow, busy, calm, close, drawBar, drawChain, great, guests, habit, NEAR, step as moment, title, view, wound } from './moments.js'
import { artifactBack, artifactFront, artifactHit, artifactMissile, artifactSky, artifactStep, artifactSwing, artifactWave, speak } from './artifact.js'
import { edge, grade, haste, parried, struck, sure, ticking } from './procs.js'
import { gather, gathered, Poser, settle, stand } from './poses.js'
import { TIERS, midOf, FOE, LAIR, WEAK, RIVALS, REST, RUN, STANCE } from './figure.js'
import { TUNING } from '../rules/tuning'
import { short, tr } from '../../lib/words'
/* The live fight in the app: what happens, when, and with how much sparkle. */
// How often a figure takes a new pose, a second. In between his picture moves along smoothly.
const POSES = 24, STEPS = 10, BEAST_POSES = 16, ROUND = Math.round(1.848 * BEAST_POSES)
const SOON = 5 // how many poses ahead are made ready
let poser // draws a pose here when there is no painter
// What is heard for each thing a move does, and for each kind of foe when it falls.
const NOISE = { arc: 'swing', flat: 'swing', lance: 'swing', streak: 'swing', cuts: 'swing', beam: 'bolt', land: 'land', quake: 'slam', nova: 'slam', arrow: 'bow', bolt: 'bolt', comet: 'bolt' }
const CRY = { wolf: 'die-wolf', spider: 'die-spider', bat: 'die-bat', ghost: 'die-ghost', skeleton: 'die-skeleton', elemental: 'die-elemental', treant: 'die-elemental', scout: 'die-soldier', warrior: 'die-soldier', caster: 'die-soldier' }
for (const [cry, l] of Object.entries({ wolf: 'stag raptor sabre salamander', spider: 'hornet crab scorpion beetle', bat: 'vulture moth owl imp ray', skeleton: 'drowned', ghost: 'angler', elemental: 'stump sentinel', ogre: 'sporeling furnace ghoul', soldier: 'husk' })) for (const k of l.split(' ')) CRY[k] = 'die-' + cry
const LEAN = 2, LANDS = .5 // how long a boss takes to step in, and when the upper half of a boss hits the ground
const DOWN = 3.1, BLOODY = ['#ffffff', '#ffd0c8', '#ff5a50', '#8c1024'] // how long he lies there, and the colour of it
const ORDER = ['melee', 'ranged', 'magic'] // the order in which weaknesses take turns, see rules/stances.ts
/** Bosses loom over him: one that only bars the way is nearly twice his size, the one that falls for good (every fiftieth wave) two and a half times. */
const GRAND = 1.85, GRANDEST = 2.5, grand = wave => wave % TUNING.wave.perFall ? GRAND : GRANDEST
const GRANDEUR = new WeakMap(), DRESS = new WeakMap() // what he wears, as a word for his pictures

/** The colours each pet leaves sparkling behind it. */
const TRAIL = { raven: ['#9fc8ff', '#3f6fd0'], boar: ['#ffb02e', '#c9361f'], tortoise: ['#a8b04a', '#b5702a'], mimic: ['#ffd45c', '#e6f23a'], mole: ['#5ff5dc', '#19c9b4'], phoenix: ['#ffb02e', '#ff7a1a', '#d8262a'] }
const REACH = { twinkle: .9, flare: 1, glow: .5, ring: 1.2, rays: .8, beam: 1, crit: .9, puff: 1, lance: 0, cut: .4, shock: 1, spark: 2, mote: 1, skill: 0, proc: 0, spike: .4, dust: 1, wave: 20, orb: 1, streaky: 0 }, COVERS = new Set(Object.keys(REACH).filter(k => !['skill', 'proc', 'orb', 'streaky', 'cut'].includes(k))) // how far a spark reaches to the side, for each of its own size
const DIM = new Set(['amb', 'ash', 'dust', 'twinkle', 'glow', 'rays', 'beam', 'circle', 'coin', 'shard', 'confetti', 'puff', 'streaky', 'skill', 'proc', 'spoil', 'rock', 'wave', 'breath', 'crit', 'aw']) // sparks that add nothing to the glow, as in spark() and bit()
class Fight extends Fx {
  constructor(cv, o = {}) {
    super(); if (o.race) o.hero = figure(o.race, o.gear || Object.values(o.kits || {})[0]?.gear); Object.assign(this, { cv, realm: 0, hero: 'wanderer', gear: {}, tier: 1, journey: true, app: false, might: 100, moves: null, next: null }, o); this.g = cv.getContext('2d', { alpha: !!o.shot }); this.t = this.cam = this.stop = this.shake = this.flash = this.slow = this.gust = this.run = this.pace = this.zoom = this.hits = this.hitT = 0; this.wave = -1; this.near0 = ZOOM; this.halt = 0; this.lens = this.bound = this.final = this.guest = this.bar = null
    this.heard = []; this.E = []; this.P = []; this.F = []; this.echoes = []; this.trail = []; this.arcs = []; this.shots = []; this.ghosts = []; this.dead = []; this.c = { ...REST }; this.atk = null; this.queue = []; this.past = []; this.buff = { swift: 0, fuel: 0 }; this.card = 0; this.blink = 2; this.low = 1; this.since = 9; this.last = ''
    this.cloak = Array.from({ length: 10 }, () => ({ x: 0, y: GY, px: 0, py: GY })); this.em = document.createElement('canvas'); this.em2 = document.createElement('canvas'); REEL.open(); this.resize(); this.spawn(this.hx + 150)
  }
  // u: pixels for one unit of the view, V: how many of those it is wide. k and W: the same in fighter units.
  // Setting a size wipes the canvas, so it only happens when the size really changed. Says whether it did.
  resize() { const c = this.cv, was = [c.width, c.height].join(), d = Math.min(this.maxDpr || 2, this.room?.d || 1); if (this.room?.w) { const w = Math.round(this.room.w * d), h = Math.round(this.room.h * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h } } this.u = Math.max(1, c.height) / H; this.k = this.u * ZOOM; this.sharp = this.u > 1.3 ? 1.6 : 1; this.V = c.width / this.u; this.W = c.width / this.k; this.hx = clamp(this.W * .25, 74, 460); this.kNear = Math.min(2.7, this.k * clamp(NEAR * this.V / 56, 1.3, 2.6)); return was !== [c.width, c.height].join() }
  get lair() { return LAIR[this.realm] }
  talk(k, wait = 0) { const s = this.Z.lines[k]; if (s && !this.brisk) this.word = { s, t: -wait } }
  go(i, veil = 0) { if ((i !== this.realm || veil !== (this.veil ?? 0)) && !this.wipe) { this.wipe = { t: 0, to: i, veil }; this.ring('gate') } }
  dispose() { if (this.gone) return; this.gone = true; REEL.close(); for (const o of [this.bg, this.sky]) if (o?.c) o.c.width = o.c.height = 0; for (const c of [this.em, this.em2, ...this.echoes, ...this.ghosts.map(o => o.c)]) c.width = c.height = 0; this.E = []; this.dead = []; this.ghosts = []; this.bg = this.sky = null }
  enter(i, veil = this.veil) { this.realm = i; this.veil = veil; this.E = []; this.dead = []; this.P = []; this.F = []; this.arcs = []; this.shots = []; this.wave = -1; this.card = 2.6; this.gust = 1; for (let i = 0; i < (this.lite ? 8 : 22); i++) this.air(1); for (const p of this.P) p.x -= $r(this.W); this.spawn(); this.onrealm?.(i) }
  spawn(at, boss = this.app && !!this.stage?.boss) {
    const W = this.lair.waves; do this.wave = (this.wave + 1) % W.length; while (this.app && ((W[this.wave][0] === 'boss') !== !!boss || !boss && this.weak && WEAK[W[this.wave][0]] !== this.weak)); if (W[this.wave][0] === 'boss') { this.talk('boss'); this.ring('roar-' + this.realm) } let x = at || this.W + 24
    for (const w of W[this.wave]) { const b = w === 'boss', k = b ? this.lair.boss : w, f = FOE[k], s = b ? ({ treant: 1.12, dragon: 1.05, demon: 1.1, elemental: 1.75 }[k] || 1.5) * this.grandeur : $r(.96, 1.08) * (k === 'bat' ? 1.15 : k === 'wolf' ? 1.12 : 1); this.E.push({ k, boss: b, weak: b ? this.weak : WEAK[k], s, big: b ? this.grandeur : 0, x: x + (b ? 40 : 0), y: 0, z: 0, vz: 0, vx: 0, hp: b ? 24 : f.hp, max: b ? 24 : f.hp, id: $r(99), age: $r(.6), from: 0, hit: 0, sq: 0 }); x += f.r * $r(1.8, 2.5) }
    if (boss && !at && this.begun && !this.calm) this.arrive(this.E[0])
  }
  /** Something that can be heard. Show passes it on (lib/sound.ts), and nothing here waits for it. */
  ring(n) { if (this.heard.length < 10 && !this.heard.includes(n)) this.heard.push(n) }
  p(o) { if (this.P.length < (this.lite ? 170 : 460)) this.P.push({ t: 0, vx: 0, vy: 0, g: 0, s: 2, rot: $r(TAU), vr: 0, life: .5, ...o }) }

  // The realm's boss steps out for a real fight.
  get grandeur() { return grand(this.stage?.wave ?? 0) }
  duel() { this.fighting = true; this.wipe = null; this.E = []; this.won = 0; this.spawn(this.hx + 190, 1); this.card = 0 }
  // The app says which wave this is and how far through it he is. A boss stays until its wave is over, however long that takes.
  // lost: it has thrown him back, and he fights in the waves before it.
  // weak: what this wave is weak to, as the rules say (rules/stances.ts). Whoever comes next is, and he changes his weapon for them (arm).
  on(wave, part, boss, lost, weak, name, brisk) {
    this.brisk = brisk; this.weak = weak; if (weak && !this.arm) this.arm = weak; const was = this.stage; this.stage = { wave, part, boss, lost, name }; if (was) artifactWave(this, wave, was.wave); const b = this.E.find(e => e.boss && !e.guest && !e.doomed); if (b) b.name ||= was?.boss ? was.name : name // whoever falls keeps its name, although the next wave has another
    if (!was) { if (boss) { this.E = []; this.spawn(this.hx + 190) } return }
    if (b && lost && !was.lost && !this.calm) return this.fall()
    if (b && wave < was.wave) { this.E = this.E.filter(e => !e.boss); return this.spawn() }
    if (this.fallen) return
    if (b && (!boss || wave !== was.wave)) this.fellBy(b)
    else if (boss && !b && !this.guest && !this.wipe && !(this.won > 0)) for (const e of this.E) if (e.hp > 0) { e.hp = 0; this.kill(e, GY - e.z - midOf(e), FOE[e.k]) }
  }
  /** The last blow on a boss, seen from close by: he puts everything into it. When he rushes on through the waves, or the boss is not in reach, it falls at once. */
  fellBy(b) {
    const go = () => { b.hp = 0; this.kill(b, GY - midOf(b), FOE[b.k]); this.E = this.E.filter(e => e !== b) }; if (this.calm || !this.begun || this.rush > 0 || this.brisk || this.final || b.x - this.hx > FOE[b.k].r * b.s + 170) return go()
    b.doomed = true; close(this, 'both', 2.3); blow(this, go)
  }
  // ---- three weapons. kits: for each stance what he wears in it, his sheet, his spells and what his talents set loose (procs), and his signature move (sign). The one he fights in is laid over gear, sheet, spells and procs.
  suit(kits) { const { gear, sheet, spells, procs, sign } = kits[this.arm] || Object.values(kits)[0]; return { gear, sheet, spells, procs, sign } }
  /** His signature move, tried out on the page Talents: a little closer, or nobody sees much of it in a small picture. */
  signed() { close(this, this.E.some(e => e.boss) ? 'both' : 'hero', 1.6, false, 1.55); showSign(this) }
  /** He takes up the weapon that whoever stands closest is weak to, between two blows and once he can run with it. If its pictures take too long he does it anyway. */
  rearm(dt) {
    const foe = this.E.reduce((a, e) => e.hp > 0 && (!a || e.x < a.x) ? e : a, null), want = foe?.weak; if (!this.kits?.[want] || want === this.arm) { this.waits = 0; return } if (this.atk || this.lies || this.wipe) return
    this.waits = (this.waits || 0) + dt; if (!this.fits({ gear: this.kits[want].gear }) && this.waits < 2.2) return
    (this.decks ||= {})[this.arm] = this.deck; this.deck = this.decks[want]; this.arm = want; this.waits = 0; Object.assign(this, this.suit(this.kits)); this.queue = []; this.coming = null; this.turn2 = -1; this.rest = Math.min(this.rest ?? 9, 1.4); const x = this.hx, y = GY - 54, c = this.fx[2]
    this.ring('swing'); this.p({ k: 'glow', x, y, c, s: 110, life: .35 }); this.p({ k: 'ring', x, y, c, s: 16, life: .35 }); this.many(9, () => ({ k: 'twinkle', x: x + $r(-22, 26), y: y + $r(-34, 26), c: Math.random() < .7 ? c : '#ffffff', vy: -$r(20, 90), s: $r(5, 12), life: $r(.3, .6), rot: $r(-.4, .4) }))
  }

  /** The boss has beaten him. He goes down, it gets dark, and he is back among the waves before it. */
  fall() { this.fallen = { t: 0 }; this.atk = null; this.queue = []; this.pace = 0; this.c.rot = 0; this.shake = 14; this.zoom = 1.4; this.ring('slam'); this.heave(this.hx, .8); this.shout(tr('You have fallen'), BLOODY) }
  falling(dt) {
    const o = this.fallen, was = o.t; o.t += dt; if (was < 1.7 && o.t >= 1.7) this.shout(tr('Back to wave {n}', { n: this.stage.wave }), BLOODY)
    if (was < DOWN && o.t >= DOWN) { this.E = []; this.dead = []; this.shots = []; this.spawn() } if (o.t > DOWN + .7) this.fallen = null
  }
  /** Where the readouts of the page end, in the view's units. */
  get under() { return (this.room?.top || 0) * H / (this.room?.h || H) + 4 }
  get lies() { return !!this.fallen && this.fallen.t < DOWN }
  /** A habit was finished. o: see moments.js. Gives back how long it takes, in seconds. */
  cast(h, label, o) { if (!o || this.calm || this.lies) return this.loose(h, label); return habit(this, h, label, { ...o, then: () => this.loose(h, label, o) }) }
  /** What his weapon lets loose for it. o: his great blow comes right after, so no other one is begun. */
  loose(h, label, o) {
    (this.dues ||= []).push({ t: .7, go: () => showSign(this, 'trail') }) // and after his great blow, if there is one
    if (!this.calm) speak(this); this.comboName = ''; if (!label) this.talk(h, h === 'focus' ? 1.5 : 1.1); this.spell(h, label || { stretch: 'Swift', food: 'Fuelled', gym: 'Heavy blow', move: 'Fleet', rest: 'Rested', water: 'Renewed', focus: 'Focus' }[h])
    if (h === 'stretch') this.buff.swift = 5; else if (h === 'food') this.buff.fuel = 7; else if (h === 'move') this.buff.swift = 2.5; if (o?.first || o?.wound || h === 'food' || h === 'stretch') return
    if (h === 'gym') this.play(['slam'], 1); else if (h === 'move') this.play(['dash', 'spin']); else if (h === 'focus') { this.slow = 1.1; this.ult = { t: 0 } } else this.play(['launch', 'flip', 'slam'], 1)
  }
  wound(w) { return this.calm ? 0 : wound(this, w) }
  /** He has something new on. */
  worn() { close(this, 'hero', 1.5); this.halt = 1.3; this.atk = null; this.queue = []; this.c = stand(this); this.since = 9; this.ring('equip'); this.cheer(); return 1.6 }
  levelup(text, sub) { super.levelup(text, sub); close(this, 'hero', 1.45); if (this.lens) { this.atk = null; this.queue = []; this.c = stand(this); this.since = 9; this.halt = 1.1 } return 1.7 }
  calmly() { calm(this) }
  get acting() { return busy(this) }
  edgeOf(e) { return e.x - 27 * (e.big || 2) } midOf(e) { return midOf(e) }
  play(list, big) { if (this.lies) return; const swap = INSTEAD[this.way]; this.queue = swap ? list.map(m => swap[m] || m) : [...list]; this.big = big; if (this.atk) { this.last = 'cut'; this.since = 0 } this.atk = null; this.nextMove() }
  combo(name) { this.comboName = name; this.play((WAYS[this.way] || COMBOS)[name] || COMBOS[name]) }
  nextMove() { const n = this.queue.shift(); if (!n) return; const m = MOVES[n]; this.atk = { n, m, t: 0, from: { ...this.c }, ei: new Set(), after: this.since < .08 ? this.last : this.pace > .3 ? 'run' : 'idle' }; if (this.atk.from.rot) this.atk.from.rot = 0 }
  /** What he does next is decided a little ahead, so its pictures can be ready. */
  choose() { const k = this.coming && this.hand(this.known()).includes(this.coming) ? this.coming : this.pick(); this.coming = this.pick(); this.combo(k) }
  known() { const own = WAYS[this.way]; return own ? Object.keys(own).slice(0, this.moves ? 1 + Math.ceil(this.moves.length / 2) : 9) : Object.keys(COMBOS).filter(k => this.moves ? this.moves.includes(k) : k !== 'Tempest' || this.tier > 1) }
  pick() { const can = this.hand(this.known()), drawn = can.filter(k => this.drawn(k)), use = drawn.length ? drawn : can.slice(0, 1), fresh = use.filter(k => !this.past.includes(k)), all = fresh.length ? fresh : use, k = all[(Math.random() * all.length) | 0]; this.past = [k]; return k }

  /** The three chains he favours just now, so their pictures get used more than once. Every so often a new one takes the place of the oldest, but only once it has been drawn. */
  hand(all) {
    let d = this.deck; if (!d || d.of !== all.join()) { const mixed = [...all].sort(() => Math.random() - .5); d = this.deck = { of: all.join(), till: this.t + 15, list: mixed.slice(0, 3), next: null } }
    if (!d.next && this.t > d.till && d.list.every(k => this.drawn(k))) { const rest = all.filter(k => !d.list.includes(k)); d.next = rest[(Math.random() * rest.length) | 0] || null } if (d.next && this.drawn(d.next)) { d.list = [...d.list.slice(1), d.next]; d.next = null; d.till = this.t + 15 } return d.list
  }
  /** The moves of a chain, for the weapon in his hands. */
  chain(k) { const swap = INSTEAD[this.way] || {}; return ((WAYS[this.way] || COMBOS)[k] || COMBOS[k] || []).map(n => swap[n] || n) }
  /** How to draw a moment after a move. from: the pose it ended in. end: r when he runs off. */
  leave(from, i, end) { return { pose: 'after', from, secs: (i + .5) / POSES, moving: !!end } }
  /** Every picture a chain needs: its word and how to draw it. The start of a move depends on the one before it. ends: with what comes after it. */
  frames(k, ends) {
    const out = [], play = (after, c, list) => { for (const n of list) { const m = MOVES[n], a = { n, m, after, from: { ...c, rot: 0 } }; for (let i = 0; i < m.dur * POSES; i++) { const [w, t] = this.frame(a, i); out.push([w, { pose: 'move', n, t, from: t < m.k[0][0] ? a.from : undefined }]) } c = this.keys(a, 1); after = n } }, moves = this.chain(k)
    play('run', stand(this), moves); play('idle', stand(this), moves.slice(0, 1)); if (!ends || !moves.length) return out; const end = this.finish(moves), last = moves[moves.length - 1]
    for (const e of ['r', '']) for (let i = 0; i < .3 * POSES; i++) out.push([last + '>' + i + e, this.leave(end, i, e)]); for (const next of this.deck.list) { const l = this.chain(next).slice(0, 1); play(last, end, l) } return out
  }
  /** The pose a chain ends in. */
  finish(moves) { let from = stand(this); for (const n of moves) from = { ...this.keys({ n, m: MOVES[n], from }, 1), rot: 0 }; return from }
  /** Whether a chain can be shown without waiting for a picture. */
  drawn(k) { if (!REEL.painter || this.calm) return true; const me = this.self(), id = me + k, was = this.done ||= new Set(); if (was.has(id)) return true; if (!this.frames(k).every(([w]) => REEL.has(me + w))) return false; was.add(id); return true }
  hurt(e, d, o = {}) {
    if (e.hp <= 0) return; if (this.sheet && !e.boss && !this.grand2 && Math.random() < this.sheet.miss) return this.ring('swing'), this.say2(e.x, GY - e.z - FOE[e.k].h * e.s * 1.8, tr('Miss@fight'), '#dfe6f5'); const f = FOE[e.k], y = GY - e.z - (e.boss ? $r(56, 84) : f.h * e.s), fresh = e.hp >= e.max, own = this.procs && !o.proc, more = own ? edge(this, e) : 1; if (!(e.boss && (this.stage || e.guest))) e.hp -= d; e.hit = .13; e.sq = 1; if (!e.boss) { e.vx += (o.push ?? 95) * (FOE[e.k].hp > 4 ? .5 : 1); if (o.up) e.vz = Math.max(e.vz, o.up * (FOE[e.k].hp > 4 ? .4 : 1)) } else e.vx += 14
    this.hits++; this.hitT = 1.6; const n = Math.max(1, Math.round(d * (this.sheet ? this.sheet.dps * 1.9 : this.app ? this.might * .3 : 31 * (1 + this.tier * 1.4)) * more * $r(.85, 1.2))), crit = !o.proc && d > 1.5 || own && sure(this) || Math.random() < (own && this.sheet ? Math.max(.16, (this.sheet.crit + this.sheet.spellCrit) / 2) : .16), up = crit && own ? grade(this) : +crit; this.ring(crit ? 'crit' : o.shot === 'arrow' ? 'arrow' : o.shot || this.way === 'staff' ? 'boom' : this.tier > 1 && Math.random() < .5 ? 'thump' : 'hit')
    this.tally(e, { n: short(n * 2 ** up), crit, up, call: up > 2 ? tr('Mega Crit') : up > 1 ? tr('Overcrit') : '', tag: up > 1 || crit && d < 3 && !this.F.some(o => o.tag && o.t < .4) }); if (crit) this.stop = Math.max(this.stop, .1); this.impact(e.boss ? this.edgeOf(e) : e.x - 5, y, Math.min(46, f.r * e.s), crit); if (own) struck(this, e, { crit: up, fresh }); if (!o.proc) artifactHit(this, e, crit)
    if (e.hp <= 0) this.kill(e, y, f)
  }
  /** Numbers of harm stand in one column between him and whoever he strikes, the newest at the bottom, three at most. */
  tally(e, o) {
    if (this.grand2 && !o.crit || this.bar) return; const was = this.F.filter(x => x.row).slice(-2), last = was.at(-1), x = last && last.t < .5 ? last.x : e.boss ? Math.max(this.hx + 66, e.x - 50 * e.big) : Math.max(this.hx + 62, Math.min(e.x, this.hx + 150)), high = o.up > 1 ? 50 : o.crit ? 38 : 28
    for (const q of was) q.up2 = (q.up2 || 0) + high; this.F = this.F.filter(q => !q.row || was.includes(q)); this.F.push({ x, y: GY - 124, vx: 0, vy: 0, a: 0, t: 0, row: 1, ...o })
  }
  /** While he rushes through the waves or the camera is close, small talk of the fight stays out of the picture. */
  get grand2() { return this.rush > 0 || !!this.lens || !!this.bound }
  /** A word from the fight: Dodge, Parry, Block, Miss, or what he took. */
  say2(x, y, n, c) { if (this.grand2) return; this.F.push({ x, y, vx: $r(-26, 26), vy: -84, a: $r(-.08, .08), t: 0, n, c }) }
  /** The name of what he just cast, over him and to the left of the column of numbers (tally), so that both can be read. */
  named(n, c) { if (this.grand2) return; const { g } = this; g.save(); g.font = '400 21px "Lilita One",Figtree,sans-serif'; const w = g.measureText(n).width / 2; g.restore(); this.F.push({ x: Math.max(w + 6, this.hx + 32 - w), y: GY - 112, vx: 0, vy: -84, a: 0, t: 0, n, c }) }
  /** The other side hits back. His stats decide how that goes. It is for show: he never loses. */
  struck(dt) {
    const near = this.E.find(e => e.hp > 0 && !(e.ice > 0) && e.x - this.hx < (e.boss ? FOE[e.k].r * e.s + 142 : 88)); this.guard = (this.guard ?? 1.2) - dt; if (!near || this.guard > 0 || this.wipe || this.lies) return; this.guard = $r(1.3, 2.4)
    const s = this.sheet, r = Math.random(), x = this.hx - 6, y = GY - 104, B = this.fx; if (!s) return
    if (r < s.dodge) { this.say2(x, y, tr('Dodge@fight'), '#9ff0c8'); this.echo(); this.ring('swing'); parried(this, near, true) } else if (r < s.dodge + s.parry) { parried(this, near); this.say2(x, y, tr('Parry@fight'), '#ffe08a'); this.ring('parry'); this.many?.(6, () => ({ k: 'spark', x: x + 34, y: GY - 56, vx: $r(-60, 240), vy: $r(-240, 20), g: 520, s: $r(1, 2), life: $r(.2, .4) })) } else if (r < s.dodge + s.parry + s.block) { this.say2(x, y, tr('Block@fight'), '#a8ccff'); this.ring('block'); this.p({ k: 'ring', x: x + 26, y: GY - 48, s: 6, c: '#a8ccff', life: .25 }) }
    else { const d = Math.max(1, Math.round(s.health * $r(.02, .05) * (1 - s.absorb))); this.say2(x, y, '-' + short(d), '#ff8f8f'); this.ring('hurt'); this.shake = Math.max(this.shake, 2) } void B
  }
  kill(e, y, f) {
    this.ring(e.boss ? 'fell' : CRY[e.k] || 'die-ogre'); const R = f.r * e.s; this.dead.push({ e: { ...e, hit: 0 }, t: 0, a: e.boss ? $r(.2, .4) : $r(-.9, .5), x: e.x, z: e.z, life: e.boss ? 1.4 : .5, y }); for (let i = 0; i < (e.boss ? 60 : 15); i++) this.p({ k: 'ash', x: e.x + $r(-R, R) * .8, y: y + $r(-R, R) * .8, vx: $r(-30, 170), vy: $r(-190, 10), g: -20, s: $r(.08, .2) * R, vr: $r(-7, 7), life: $r(.5, 1.2) })
    const rank = this.rankOf(e); if (rank) { slain(this, e.x, y, R, rank); this.ring('slain-' + rank) } if (this.finds?.length && !e.boss) this.find(e, y)
    // In the app every kill pays, and says how much. A kind he knows well (rank) carries more of it. pot: what he has earned and no foe has carried yet. Nothing flies when there is nothing to fly (rules/coin.ts).
    const pay = this.pot?.take(this.t, this.E.filter(o => o !== e && o.hp > 0).length, 1 + rank * .3); if (pay?.coins && !this.grand2) this.F.push({ x: e.x, y: y - R * .2, vx: 0, vy: e.boss ? -150 : -120, a: 0, t: 0, slow: .6, big: rank, n: '+' + short(pay.coins), c: '#ffd45c' })
    this.burst(e.x, y, R, e.boss, pay, rank); if (e.boss) { this.slow = .9; this.shake = 16; this.flash = .32; this.zoom = 1.6; this.won = 1.9 }
  }
  /** A boss steps in. It is heard before it is seen (roar, in spawn): its breath comes across the picture, the ground trembles and the camera leans in. */
  arrive(e) { this.comes = { t: 0, e }; this.gust = Math.max(this.gust, .7); this.p({ k: 'breath', x: e.x - FOE[e.k].r * e.s * .5, y: GY - 74 * e.big, c: this.R.blade[1], life: 1.1 }); this.many(14, i => ({ k: 'rock', x: $r(20, this.W), y: GY + $r(-4, 14), c: this.R.turf, vy: -$r(70, 190), vx: -$r(10, 60), g: 760, s: $r(2.4, 5), vr: $r(-9, 9), life: $r(.5, .8), wait: i * .05 })) }
  /** What is left of it comes down for good. */
  lands(o) { this.ring('slam'); const x = o.x + FOE[o.e.k].r * o.e.s * 1.25; this.heave(x, 1.15); this.shake = Math.max(this.shake, 9); this.zoom = Math.max(this.zoom, .7) }
  /** A gust runs through the picture and takes along what drifts in the air of this realm. */
  wind(raw) {
    if (this.comes) { const o = this.comes; o.t += raw; this.shake = Math.max(this.shake, 2.6 * (1 - o.t / .9)); if (!o.near && !this.brisk && !(this.rush > 0) && o.e.hp > 0 && o.e.x - this.hx < 430) { o.near = true; o.t = .2; close(this, 'both', 1.5); this.p({ k: 'breath', x: this.edgeOf(o.e), y: GY - 74 * o.e.big, c: this.R.blade[1], life: 1.1 }) } if (!this.E.includes(o.e) || o.near && o.t > LEAN) this.comes = null }
    if (this.gust < .03) return void (this.gust = 0); this.gust *= Math.exp(-raw * 1.5); if (!this.lite && Math.random() < raw * 15 * this.gust) this.p({ k: 'streaky', x: this.W + 120, y: mix(TOP + 40, GY - 6, Math.random()), c: '#ffffff', vx: -$r(1000, 1500), s: -$r(70, 170), life: .7 })
  }
  /** How far this kind has come in the bestiary. ranks: by kind, only those of this realm. */
  rankOf(e) { return !e.boss && this.ranks?.[e.k] || 0 }
  /** Spoils that habits have earned. Whoever falls next of the kind that left them drops them, and after a while any that lives here. */
  bring(list) { this.finds = [...(this.finds || []), ...list.map(o => ({ ...o, at: this.t }))].slice(-9) }
  find(e, y) {
    if (!this.lair.own.includes(e.k)) return; let i = this.finds.findIndex(o => o.k === e.k); if (i < 0) i = this.finds.findIndex(o => this.t - o.at > 25); if (i < 0) return; const [o] = this.finds.splice(i, 1); this.ring('coin')
    for (let j = 0; j < Math.min(3, o.n); j++) this.p({ k: 'spoil', id: o.id, x: e.x, y, vx: $r(-70, 70) + j * 30, vy: -$r(260, 340), g: 760, s: 34, rot: $r(-.3, .3), vr: $r(-2, 2), hold: 1.1 + j * .12, life: 3 }); this.F.push({ x: e.x, y: y - 34, vx: 0, vy: -130, a: 0, t: 0, slow: .42, big: 1, n: `+${o.n} ${o.name}`, c: '#ffffff' })
  }
  strike(o = {}) {
    const reach = (64 + this.Q.L * .52) * this.size * (o.far || 1), hx = this.hx + this.c.ox * .7; let n = 0
    for (const e of this.E) if (e.hp > 0 && e.x - hx < reach + FOE[e.k].r * e.s * (e.boss ? 1.15 : .5)) { this.hurt(e, o.d ?? (1 + (this.tier > 1 ? .4 : 0)), o); n++ } if (n) { this.stop = Math.max(this.stop, o.stop ?? .04); this.shake = Math.max(this.shake, o.shake ?? 1.4) /* an ordinary blow barely moves the picture, or the heavy ones would not count */ }
  }
  event(a, e) {
    const [, k, ...v] = e, x = this.hx + this.c.ox, y = GY - 48 + this.c.jy * 1.2, r = (this.Q.L + 20) * this.Q.arc * this.size
    const noise = k === 'rain' ? v[1] === 'bolt' ? 'bolt' : 'bow' : NOISE[k]; if (noise) this.ring(noise); if (k === 'arc' || k === 'flat') this.swoosh(k === 'flat'); if (k === 'hit') this.strike(v[0]); else if (k === 'arc') { this.arcs.push({ x: x + 6, y, a0: v[0], a1: v[1], r, f: 1, t: 0, life: .3 }); artifactSwing(this, this.arcs.at(-1)) } else if (k === 'flat') { this.arcs.push({ x: x + 4, y: y + 4, a0: v[0], a1: v[1], r: r * 1.05, f: .3, t: 0, life: .3 }); artifactSwing(this, this.arcs.at(-1)) }
    else if (k === 'lance') this.p({ k: 'lance', x: x + 26, y: y + 2, s: r * 1.5, life: .22, rot: 0 }); else if (k === 'charge') for (let i = 0; i < 7; i++) { const q = $r(TAU), d = $r(40, 70); this.p({ k: 'mote', x: x - 20 + Math.cos(q) * d, y: y - 40 + Math.sin(q) * d, vx: -Math.cos(q) * d * 3, vy: -Math.sin(q) * d * 3, s: $r(1.5, 3), life: .32 }) }
    else if (k === 'beam') this.arcs.push({ fly: 1, x: x + 40, y: GY - 54, a0: -1.25, a1: 1.25, r: 60 + this.tier * 9, f: 1, t: 0, life: .7, vx: 430, h: new Set() })
    else if (k === 'streak') this.p({ k: 'lance', x: x - 20, y: GY - 46, s: 170, life: .28, rot: 0 })
    else if (k === 'cuts') { for (let i = 0; i < v[0] + this.tier * 2; i++) this.p({ k: 'cut', x: this.hx + $r(50, 150), y: GY - $r(14, 90), rot: $r(-.9, .9), s: $r(90, 170), life: .24, wait: i * .014 }) }
    else if (k === 'scrape') { const p = this.look(this.pose()); for (let i = 0; i < 7; i++) this.p({ k: 'spark', x: p.tip[0], y: GY - 2, vx: $r(-160, 40), vy: $r(-190, -40), g: 520, s: $r(1, 2), life: $r(.2, .45) }) }
    else if (k === 'land') { this.shake = Math.max(this.shake, 4); this.dust(x, 9) }
    else if (k === 'quake') { const b = this.big; this.strike({ far: b ? 3 : 1.5, d: b ? 6 : 1.8, up: b ? 260 : 150, stop: .09, shake: b ? 14 : 8 }); this.shake = Math.max(this.shake, b ? 14 : 8); if (b) this.flash = .22; const n = b ? 10 : 4 + this.tier; for (let i = 0; i < n; i++) this.p({ k: 'spike', x: x + 60 + i * 24, y: GY + 2, s: mix(28, 58, hash(i * 3 + this.t)) * (b ? 1.35 : 1) * (1 - i / n * .45), life: .55, wait: i * .032, rot: $r(-.22, .28) }); this.heave(x + 50, b ? 1.25 : .85); this.crater(x + 52, b); this.big = 0 }
    else if (k === 'arrow') { const s = this.tipAt(), d = v[0] || 0; this.shots.push({ k: 'arrow', x: s[0], y: s[1], vx: 900, vy: d * 900, a: d, t: 0, life: .7, d: v[1] ?? 1.15, through: !!v[2], h: new Set() }); this.twinkle?.(s[0], s[1], this.fx[2], 8) }
    else if (k === 'bolt') { const s = this.tipAt(), d = v[0] || 0; this.shots.push({ k: 'bolt', x: s[0], y: s[1], vx: 620, vy: d * 620, a: d, t: 0, life: .9, d: v[1] ?? 1.25, s: v[2] ?? 1, h: new Set() }); this.p({ k: 'glow', x: s[0], y: s[1], c: this.fx[2], s: 46, life: .2 }) }
    else if (k === 'rain') { const n = v[0] || 7, foe = this.E.find(e => e.hp > 0)?.x ?? x + 120; for (let i = 0; i < n; i++) this.shots.push({ k: v[1] || 'arrow', x: foe + $r(-60, 90) - 170, y: TOP - 20 - i * 34, vx: 260, vy: 760, a: 1.24, t: 0, life: 1.4, d: .8, s: .8, h: new Set() }) }
    else if (k === 'comet') { const foe = this.E.find(e => e.hp > 0)?.x ?? x + 120; this.shots.push({ k: 'comet', x: foe - 184, y: TOP - 20, vx: 330, vy: 820, a: 1.19, t: 0, life: 1, d: 2.6, s: 2.3, h: new Set() }) }
    else if (k === 'nova') { this.strike({ far: 1.7, d: 1.7, up: 170, stop: .07, shake: 7 }); this.p({ k: 'shock', x: x + 10, y: GY, s: 30, life: .5 }); this.p({ k: 'ring', x: x + 6, y: GY - 46, s: 20, life: .4 }); for (let i = 0; i < 7; i++) this.p({ k: 'spike', x: x + 46 + i * 25, y: GY + 2, s: mix(34, 60, hash(i * 3 + this.t)), life: .6, wait: i * .03, rot: $r(-.22, .28) }) }
    if (this.Q.waves && !this.far && k === 'arc' && a.n === 'chop') this.arcs.push({ fly: 1, x: x + 30, y: GY - 54, a0: -1.1, a1: 1.1, r: 50, f: 1, t: 0, life: .5, vx: 460, h: new Set() })
  }
  /** Where arrows and spells leave from. */
  tipAt() { const p = this.pose(), s = this.look(p); return this.way === 'bow' ? this.spot(p, [p.hand[0] + p.dx * 16, p.hand[1] + p.dy * 16]) : this.spot(p, [p.hand[0] + p.dx * s.L * .5, p.hand[1] + p.dy * s.L * .5]) }
  flying(dt) {
    for (const s of this.shots) {
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.k !== 'arrow' && Math.random() < dt * 60) this.p({ k: 'mote', x: s.x + $r(-4, 4), y: s.y + $r(-4, 4), vx: -s.vx * .1, vy: -s.vy * .1, s: $r(1.4, 3) * s.s, life: $r(.2, .45) })
      for (const e of this.E) if (e.hp > 0 && !s.h.has(e) && Math.abs(e.x - s.x) < FOE[e.k].r * e.s * (e.boss ? .7 : 1) + 8 && (s.vy > 300 ? s.y > GY - e.z - midOf(e) * 1.6 : 1)) { s.h.add(e); this.hurt(e, s.d, { proc: s.proc, shot: s.k, push: s.k === 'comet' ? 150 : 70, up: s.k === 'comet' ? 200 : 0 }); this.stop = Math.max(this.stop, s.k === 'comet' ? .08 : .025); this.shake = Math.max(this.shake, s.k === 'comet' ? 10 : 2.5); if (s.k === 'comet') { this.ring('slam'); this.flash = .18; this.heave(s.x, 1) } if (!s.through) { s.t = 9; break } }
      if (s.y > GY - 2 && s.t < 9) { if (s.k !== 'arrow') { this.p({ k: 'ring', x: s.x, y: GY - 6, s: 6, life: .3 }); this.dust(s.x, 3) } s.t = 9 }
    }
    this.shots = this.shots.filter(s => s.t < s.life)
  }
  missile(s) {
    if (artifactMissile(this, s)) return
    const g = this.g, B = this.fx; g.save(); g.translate(s.x, s.y); g.rotate(s.a)
    if (s.k === 'arrow') { g.globalAlpha = this.emit ? .5 : .75; g.fillStyle = B[2]; g.fill(poly([[-46, 0], [-4, -2.6], [-4, 2.6]])); g.globalAlpha = 1; if (!this.emit) { g.fillStyle = '#c99a62'; g.fillRect(-20, -1.2, 26, 2.4); g.fillStyle = '#e8edf6'; g.fill(poly([[4, -4.4], [16, 0], [4, 4.4]])); g.fillStyle = '#d8412c'; g.fill(poly([[-24, -4.4], [-14, 0], [-24, 4.4], [-20, 0]])) } }
    else { const r = 9 * s.s, w = Math.sin(this.t * 40) * .1; for (const [k, c, al] of [[2.1, B[2], .32], [1.35, B[2], .9], [.95, B[1], 1], [.55, B[0], 1]]) { g.globalAlpha = al; g.fillStyle = c; g.fill(form([[-r * k * (2.6 + w), 0, 1], [-r * k * .5, -r * k * .8], [r * k * .7, -r * k * .6], [r * k, 0], [r * k * .7, r * k * .6], [-r * k * .5, r * k * .8]])) } }
    g.restore()
  }
  dust(x, n) { for (let i = 0; i < n; i++) this.p({ k: 'dust', x: x + $r(-22, 22), y: GY, vx: $r(-140, 140), vy: $r(-80, -8), s: $r(2.5, 6.5), life: $r(.25, .6) }) }
  step(dt) {
    this.t += dt; const raw = dt; if (this.stop > 0) { this.stop -= dt; dt *= this.app ? .4 : .05 /* a heavy moment. A full stop reads as a stutter when he strikes all day */ } if (this.slow > 0) { this.slow -= raw; dt *= .32 }
    this.shake *= Math.exp(-raw * 9); this.flash *= Math.exp(-raw * 9); this.zoom *= Math.exp(-raw * 3); this.card = Math.max(0, this.card - raw); this.hitT -= raw; if (this.hitT <= 0) this.hits = 0; for (const b in this.buff) this.buff[b] = Math.max(0, this.buff[b] - dt); this.blink -= dt; if (this.blink < -.12) this.blink = $r(1.6, 4)
    if (this.fallen) this.falling(raw); if (this.wipe) { const w = this.wipe, b = w.t; w.t += raw / .75; if (b < .5 && w.t >= .5) this.enter(w.to, w.veil); if (w.t >= 1) this.wipe = null } if (this.won > 0) { this.won -= raw; if (this.won <= 0) { this.fighting = false; this.onwin?.(); if (this.app) this.spawn(); else if (this.journey) this.go((this.realm + 1) % REALMS.length); else this.spawn() } }
    const live = this.E.filter(e => e.hp > 0), gap = Math.min(...live.map(e => e.x - FOE[e.k].r * e.s * (e.boss ? 1.1 : .6)), 9e9) - this.hx, inReach = gap < (this.far ? Math.min(230, this.W - this.hx - 60) : 74 + this.Q.L * .22), moving = !this.atk && !inReach && !this.lies && !(this.halt > 0) && !this.final && !(this.won > 0), top = 215 * (this.rush > 0 ? 2.6 : 1)
    this.pace = damp(this.pace, moving ? 1 : 0, 14, dt); if (!moving && this.pace < .012) this.pace = 0; if (moving && !this.was && this.pace < .3) this.run = 0; const sc = this.sc = top * this.pace; this.cam += sc * dt; this.run += sc * dt * STANCE / (2 * RUN); this.was = moving
    for (const l of [this.P, this.trail, this.dead, this.ghosts, this.F]) for (const p of l) { p.x -= sc * dt; if (p.bx !== undefined) p.bx -= sc * dt } for (const a of this.arcs) a.x -= sc * dt; for (const s of this.shots) s.x -= sc * dt
    if (!this.atk && inReach && !this.wipe && !this.lies && !(this.halt > 0)) { if (!this.queue.length) this.choose(); else this.nextMove() }
    if (this.atk) {
      const a = this.atk, rate = (this.buff.swift > 0 ? 1.8 : 1) * haste(this) / a.m.dur, n = 9, d = dt * rate / n
      for (let i = 0; i < n; i++) { a.t += d; this.c = this.keys(a, Math.min(1, a.t)); this.ink(raw * (i + 1 - n) / n) } for (const e of a.m.ev) if (a.t >= e[0] && !a.ei.has(e)) { a.ei.add(e); this.event(a, e) }
      if (a.m.ghost || this.buff.swift > 0 || (this.tier > 2 && a.t < .6)) { this.gt = (this.gt || 0) + dt; if (this.gt > .045) { this.gt = 0; this.echo() } }
      if (a.t >= 1) { this.atk = null; this.last = a.n; this.since = 0; this.c.rot = 0; this.ended = { ...this.c }; const close = this.E.some(e => e.hp > 0 && e.x - this.hx < (e.boss ? FOE[e.k].r * e.s + 120 : 175)); if (this.queue.length && (close || a.m.air || this.forced)) this.nextMove(); else this.queue = [] }
    } else {
      this.since += dt; settle(this.c, this, this.pace, dt)
      const st = Math.floor(this.run * 2); if (moving && st !== this.st) { this.st = st; for (let i = 0; i < 3; i++) this.p({ k: 'dust', x: this.hx - 4, y: GY, vx: $r(-70, -10), vy: $r(-46, -8), s: $r(2, 4), life: $r(.2, .4) }) }
    }
    this.rearm(dt); this.struck(dt); skilled(this, dt); ticking(this, dt); this.low = damp(this.low, this.atk ? 0 : 1, 18, dt); for (const p of this.trail) p.t += dt; this.trail = this.trail.filter(p => p.t < .17)
    if (this.ult) { const u = this.ult; u.t += raw / .5; if (!u.d && u.t > 1) { u.d = 1; this.ring('slam'); this.flash = .45; this.shake = 12; for (let i = 0; i < 15; i++) this.p({ k: 'cut', x: this.W * .56 + $r(-this.W * .28, this.W * .32), y: GY - $r(5, 210), rot: $r(TAU), s: $r(260, 480), life: .4, wait: i * .014 }); for (const e of live) if (e.x < this.W + 60) this.hurt(e, 7, { push: 140, up: 120 }) } if (u.t > 2) this.ult = null }
    for (const e of this.E) { const f = FOE[e.k]; if (!(e.ice > 0)) e.age += dt; if (e.boss && this.stage && e.hp > 0 && !e.guest && !e.doomed) e.hp = Math.max(.01, e.max * (1 - this.stage.part)); e.hit = Math.max(0, e.hit - dt); e.sq *= Math.exp(-dt * 11); e.vx *= Math.exp(-dt * 6); const away = e.x - this.hx, hold = away > (e.boss ? FOE[e.k].r * e.s + 88 : 60) && !(e.ice > 0); e.x += (e.vx - (hold ? f.v * (e.boss ? .9 : 1.3) + (away > 520 ? 170 : 0) : 0) - sc) * dt; if (f.fly) { e.off = damp(e.off ?? 0, 0, 3, dt) + e.vz * dt * .5; e.vz *= Math.exp(-dt * 5); e.z = f.fly + Math.sin(this.t * 3.4 + e.id) * 6 + e.off } else { e.vz -= 900 * dt; e.z = Math.max(0, e.z + e.vz * dt); if (!e.z) { if (e.vz < -120) e.sq = .7; e.vz = 0 } } if (e.x < 10) e.x = 10 }
    { const S = this.E.filter(e => !FOE[e.k].fly).sort((a, b) => a.x - b.x); for (let i = 1; i < S.length; i++) { const m = (FOE[S[i].k].r * S[i].s + FOE[S[i - 1].k].r * S[i - 1].s) * .82, d = S[i].x - S[i - 1].x; if (d < m) S[i].x += (m - d) * Math.min(1, dt * 10) } } this.E = this.E.filter(e => e.hp > 0); if (!this.E.length && !(this.won > 0) && !this.wipe) this.spawn()
    for (const w of this.arcs) { w.t += dt; if (w.fly) { w.x += w.vx * dt; for (const e of this.E) if (!w.h.has(e) && Math.abs(e.x - w.x - w.r * .7) < 26) { w.h.add(e); this.hurt(e, 1.2, { push: 120 }) } } } this.arcs = this.arcs.filter(a => a.t < a.life); this.flying(dt); for (const o of this.dead) { const was = o.t; o.t += dt; if (o.e.boss && was < LANDS && o.t >= LANDS) this.lands(o) } this.dead = this.dead.filter(o => o.t < o.life); for (const o of this.ghosts) o.t += dt; for (const o of this.ghosts) if (o.t >= .2) this.echoes.push(o.c); this.ghosts = this.ghosts.filter(o => o.t < .2); for (const o of this.F) { const h = raw * (o.slow || 1); o.t += h; o.x += o.vx * h; o.y += o.vy * h; if (!o.row) o.vy += 330 * h; else o.up3 = mix(o.up3 ?? 0, o.up2 || 0, 1 - Math.exp(-raw * 24)) } this.F = this.F.filter(o => o.t < .8); if (this.say && (this.say.t += raw) > 1.6) this.say = null; if (this.word && (this.word.t += raw) > 3) this.word = null
    this.drift(dt)
    artifactStep(this, raw); this.shimmer(raw, dt); this.air(dt); this.wind(raw); this.embers(this.grand(), dt); if (this.Q.aura && Math.random() < dt * 34) this.p({ k: 'mote', x: this.hx + this.c.ox + $r(-20, 20), y: GY - $r(6), vy: -$r(40, 110), s: $r(1, 2.4), life: $r(.35, .8) })
    this.heel(dt); this.cloth(raw, sc); guests(this, raw); moment(this, raw)
  }
  /** Every spark, coin and leaf goes on its way. */
  drift(dt) {
    const blown = this.gust * 420 * dt; for (const p of this.P) { if (p.wait > 0) { p.wait -= dt; continue } p.t += dt; p.vy += p.g * dt; if (p.d) { const q = Math.exp(-p.d * dt); p.vx *= q; p.vy *= q } p.x += p.vx * dt - (p.k === 'amb' ? blown : 0); p.y += p.vy * dt; p.rot += p.vr * dt; if (p.k === 'coin') this.pay(p, dt); else if (p.k === 'spoil') this.haul(p, dt); else if (p.k === 'orb') { if (p.y > GY - 3 && p.vy > 0) { p.y = GY - 3; p.vy *= -.45; p.vx *= .6 } if (p.t > .5) { const q = 1 - Math.exp(-dt * 9); p.x = mix(p.x, this.hx, q); p.y = mix(p.y, GY - 36, q); p.g = 0; p.vy = 0; if (Math.abs(p.x - this.hx) < 9) p.t = p.life } } else if (p.y > GY && p.vy > 0 && (p.k === 'spark' || p.k === 'ash' || p.k === 'shard' || p.k === 'rock' || p.k === 'bitty')) { p.y = GY; p.vy *= -.35; p.vx *= .6; p.vr *= .5 } } this.P = this.P.filter(p => p.t < p.life)
  }
  /** His pet keeps up with him, a little late. Now and then it jumps at whatever stands closest: a show, the fight is decided elsewhere. */
  heel(dt) {
    const { pet } = this; if (!pet) return; const o = this.dog ||= { at: 0, x: 0, bite: 1, rest: 3, z: 0 }, up = WINGED.has(pet.id), foe = this.E.find(e => e.hp > 0 && e.x - this.hx < (e.boss ? FOE[e.k].r * e.s + 142 : 95)), still = this.pace < .4
    if (pet.id !== o.id) { o.id = pet.id; o.x = -110 }
    o.still = still; o.at += dt * (up ? 7 : 4 + 6 * this.pace); o.x = damp(o.x, 0, 5, dt); o.rest -= dt
    if (o.bite < 1) { o.bite = Math.min(1, o.bite + dt / .62); if (o.bite > .5 && !o.hit) { o.hit = true; const e = o.foe; if (e && e.hp > 0) { this.p({ k: 'cut', x: e.x - 6, y: GY - 34 - e.z, rot: -.5, s: 80, life: .2 }); for (let i = 0; i < 5; i++) this.p({ k: 'spark', x: e.x - 8, y: GY - 34 - e.z, vx: $r(-60, 170), vy: $r(-190, -30), g: 460, s: $r(.8, 1.8), life: $r(.2, .4) }) } } }
    else if (foe && still && o.rest <= 0 && !this.wipe && !this.ult) { o.bite = 0; o.hit = false; o.foe = foe; o.rest = $r(2.6, 4.6) }
    // What it leaves behind, in its own colours: a few sparkles, more of them while it runs or strikes, and most from the two that fly.
    if (o.s && !this.wipe && Math.random() < dt * (up ? 9 : 4.5) * (1 + formOf(pet.id) * .8) * (still ? o.bite < 1 ? 1.6 : .4 : 1)) { const c = TRAIL[kindOf(pet.id)] ?? TRAIL.boar; this.p({ k: 'twinkle', c: c[Math.floor(Math.random() * c.length)], x: o.X - $r(4, 34) * o.s, y: GY - o.z - (up ? $r(-22, 22) : $r(8, 46)) * o.s, vx: -$r(4, 26), vy: -$r(4, 22), s: $r(1.6, 3.2), rot: $r(TAU), life: $r(.4, .8) }) }
    const leap = o.bite < 1 ? Math.sin(Math.PI * o.bite) : 0, goal = o.bite < 1 && o.foe ? o.foe.x - FOE[o.foe.k].r * o.foe.s * .6 - 34 : 0, home = Math.max(38, this.hx - 96)
    o.far = goal > home ? leap * leap * (3 - 2 * leap) : 0; o.X = home + o.x + (goal > home ? (goal - home) * o.far : 0); o.z = (up ? 78 + Math.sin(this.t * 3.1) * 5 - 30 * o.far : 0) + leap * (up ? 0 : 34); o.s = 1.12 + .022 * (pet.level - 1)
  }
  cloth(raw, sc) {
    const p = this.pose(), nk = this.spot(p, p.neck), on = 0; this.sim(this.cloak, 7.6, 250, nk, raw, sc); if (this.tier > 2 && Math.random() < raw * 9) this.p({ k: 'dot', c: this.fx[2], x: p.hd[0] + $r(-50, 44), y: p.hd[1] + $r(-30, 60), vx: $r(-10, 10), vy: -$r(8, 26), s: $r(.8, 1.7), life: $r(.7, 1.4) })
  }
  air(dt) { const k = this.R.amb, W = this.W, n = { leaf: 7, drop: 16, sand: 34, spore: 13, snow: 34, ember: 26, star: 12 }[k] * (1 + this.gust * 3); if (Math.random() < dt * n) { const o = { leaf: { y: $r(20, 190), x: W + 10, vx: -$r(40, 90), vy: $r(8, 30), s: $r(2, 3.8), vr: $r(-3, 3), life: 5 }, drop: { y: GY - $r(6), x: $r(W * 1.2), vy: -$r(20, 60), s: $r(1, 2.6), life: $r(1, 2.4) }, sand: { y: $r(60, GY), x: W + 20, vx: -$r(260, 460), s: $r(10, 34), life: 1.6 }, spore: { y: $r(90, GY), x: $r(W * 1.2), vx: $r(-16, 6), vy: -$r(6, 22), s: $r(1, 2.6), life: $r(2, 4) }, snow: { y: -6, x: $r(W * 1.5), vx: -$r(30, 80), vy: $r(40, 95), s: $r(.8, 2.4), life: 6 }, ember: { y: GY + $r(16), x: $r(W * 1.25), vx: -$r(10, 55), vy: -$r(25, 85), s: $r(.8, 2.1), life: $r(1.4, 3) }, star: { y: $r(10, GY - 20), x: $r(W * 1.1), vy: -$r(2, 12), s: $r(.8, 2), life: $r(1.2, 2.6) } }[k]; o.y = mix(TOP, GY, o.y / GY); o.s *= 1.35; for (const v of ['vx', 'vy']) if (o[v]) o[v] *= 1.4; this.p({ k: 'amb', a: k, ...o }) } }

  // ---- drawing
  // A clean cartoon line: flat colour, one shadow side, a thin light side and a smooth dark outline. Everything is drawn twice:
  // first a wider dark copy (sil), then the colours on top, which leaves one even outline around the whole figure.
  // ---- figures, shown from pictures (reel.js). A pose is drawn the first time it is seen, and again only when it had to make place.
  /** How much light his whole outfit gives off, 0 to 3. */
  grand() { let n = GRANDEUR.get(this.gear); if (n === undefined) GRANDEUR.set(this.gear, n = gloryOf(this.gear)); return n }
  dress() { let d = DRESS.get(this.gear); if (!d) DRESS.set(this.gear, d = JSON.stringify(this.gear)); return d }
  // What a picture of him depends on besides the pose, and the same for a monster. Not the realm: he looks the same everywhere, so his pictures travel with him.
  /** Whether he could go on in this other look at once. If not, the first pictures of it are ordered. */
  fits(o) {
    if (!REEL.painter || !this.begun) return true; const was = {}; for (const n in o) was[n] = this[n]; Object.assign(this, o); const me = this.self(), who = this.who(), all = this.steps(); Object.assign(this, was)
    let ok = true; for (const [w, job] of all) if (!REEL.has(me + w)) { ok = false; REEL.ask({ key: me + w, ...who, ...job }, 1) } return ok
  }
  /** All his steps. */
  steps() { return Array.from({ length: STEPS }, (_, i) => ['run' + i, { pose: 'steps', u: (i + .5) / STEPS }]) }
  /** As if he stood close to the camera: his pictures for that are larger ones. */
  sharply(fn) { const k = this.k; this.k = this.kNear; const r = fn(); this.k = k; return r }
  /** What he does up close: he stands, and strikes his one great blow. These pictures are there beforehand, or he would be blurred in his best moments. */
  get upClose() { const n = great(this), a = { n, m: MOVES[n], after: 'idle', from: { ...stand(this), rot: 0 } }, out = [['idle0', { pose: 'breath', u: .5 / 24, shut: false }]]; for (let i = 0; i < a.m.dur * POSES; i++) { const [w, t] = this.frame(a, i); out.push([w, { pose: 'move', n, t, from: t < a.m.k[0][0] ? a.from : undefined }]) } return out }
  /** The large picture of this pose, or nothing while there is none. */
  closer(pose, strike, soon) {
    if (!(this.lens?.p > .15) || this.calm) return null; const me = this.sharply(() => this.self()), s = REEL.get(me + pose, soon.map(w => me + w)); if (s) return this.shotN = s
    if (s === undefined && REEL.painter && (this.halt > 0 || this.atk?.great)) REEL.ask({ key: me + pose, ...this.sharply(() => this.who()), ...strike() }, 1); return s === false && this.shotN && !this.shotN.gone ? this.shotN : null
  }
  self() { return [this.k, this.tier, this.hero, this.size, this.dress()].join('|') + '|' } who() { return { k: this.k, realm: this.realm, tier: this.tier, hero: this.hero, gear: this.gear, fuel: this.size > 1 } }
  /** Which pose this is, in a word, how to strike it, and the words of those that follow. */
  stance() {
    const a = this.atk, n = STEPS; if (this.halt > 0) return ['idle0', () => ({ pose: 'breath', u: .5 / 24, shut: false }), []]
    if (a) { const all = a.m.dur * POSES, i = Math.floor(Math.min(.999, a.t) * all), word = i => this.frame(a, i)[0], [w, t] = this.frame(a, i); return [w, () => ({ pose: 'move', n: a.n, t, from: a.from }), Array.from({ length: SOON }, (_, j) => i + 1 + j).filter(i => i < all).map(word).concat(i + 4 > all ? this.following(a.n) : [])] }
    if (this.since < .3) { const i = Math.floor(this.since * POSES), end = this.was ? 'r' : ''; return [this.last + '>' + i + end, () => this.leave(this.ended || this.c, i, end), [1, 2, 3].map(j => this.last + '>' + (i + j) + end).concat(this.following('idle'))] }
    if (this.pace > .5) { const i = Math.floor(this.run % 1 * n); return ['run' + i, () => ({ pose: 'steps', u: (i + .5) / n }), [1, 2, 3].map(j => 'run' + (i + j) % n).concat(this.following('run'))] }
    const i = Math.floor(this.t / TAU * 2.1 % 1 * 24), shut = this.shut; return ['idle' + i + (shut ? '-' : ''), () => ({ pose: 'breath', u: (i + .5) / 24, shut }), [1, 2, 3].map(j => 'idle' + (i + j) % 24)]
  }
  /** Poses that can stand in for this one, the best first. */
  instead() {
    const a = this.atk, near = [1, -1, 2, -2, 3, -3, 4, -4], n = STEPS; if (a) { const all = a.m.dur * POSES, i = Math.floor(Math.min(.999, a.t) * all); return near.map(j => i + j).filter(i => i >= 0 && i < all).map(i => this.frame(a, i)[0]) }
    const i = Math.floor(this.run % 1 * n), idle = Math.floor(this.t / TAU * 2.1 % 1 * 24); return this.was || this.pace > .5 ? [0, ...near].map(j => 'run' + (i + j + n) % n) : [0, ...near].map(j => 'idle' + (idle + j + 24) % 24)
  }
  /** The first poses of the move that follows this one. */
  following(after) { const n = this.queue[0] || this.coming && this.chain(this.coming)[0]; return n ? [0, 1, 2].map(i => this.frame({ n, m: MOVES[n], after }, i)[0]) : [] }
  /** One pose out of a move: its word, and when it is. Until the first key the picture also depends on what came before. */
  frame(a, i) { const t = Math.min(1, (i + .5) / (a.m.dur * POSES)); return [a.n + i + (t < a.m.k[0][0] ? a.after : ''), t] }
  /** The picture for a pose, or the one that has to do until it is there. now: nothing else can be shown, so it is drawn on the spot. */
  picture(key, soon, was, job, rank) {
    const s = REEL.get(key, soon); if (s) return s; const here = !REEL.painter || !this.begun || this.calm /* a still picture has no next frame that could show it */
    if (here ? s === undefined && this.budget-- > 0 || !was : 0) { const o = poser ||= new Poser(), j = job(); if (!gathered(j)) { gather(j).catch(() => {}) /* the next frame asks again */; return was } return REEL.add(key, o.picture(REEL, j)) } if (s === undefined && !here) REEL.ask({ key, ...job() }, rank); return was
  }
  figure(p) {
    const g = this.g, x = this.hx + this.c.ox, J = this.c.jy * 1.2
    if (this.emit) return; const [pose, strike, soon] = this.stance(), me = this.self(); if (this.shot0?.gone) this.shot0 = null
    let s = this.picture(me + pose, soon.map(w => me + w), this.shot0, () => ({ ...this.who(), ...strike() }), 2)
    // Not there yet: the nearest pose that is, so he keeps moving. Standing still for a moment is what looks like a freeze.
    if (!REEL.all.has(me + pose)) for (const w of this.instead()) { const o = REEL.all.get(me + w); if (o) { s = o; break } }
    // For the speed walk: how long he hangs in one picture while he should have moved on.
    const now = performance.now(), word = me + pose; if (s !== this.shot0 || word === this.word0) this.moved = now; else REEL.held.push(now - this.moved); this.word0 = word; this.shot0 = s; if (!s) return
    // Thrown on his back: the whole picture tips over around his feet and bounces once.
    if (this.lies) { const u = Math.min(1, this.fallen.t / .42), v = clamp((this.fallen.t - .42) / .3); g.save(); g.translate(x - 8 * u, GY - 22 * u); g.rotate(-Math.PI / 2 * (u * u - .1 * Math.sin(Math.PI * v))); g.drawImage(s.c, s.x - s.px, s.y - s.J - GY, s.w, s.h); return g.restore() }
    s = this.closer(pose, strike, soon) || s; g.drawImage(s.c, s.x + x - s.px, s.y + J - s.J, s.w, s.h)
  }
  /** How a soldier is drawn at this step of his round, and the word for it. */
  soldier(e, near, i) { return [[this.k, this.realm, e.k, near, i, this.side].join('|'), () => ({ ...this.who(), gear: {}, fuel: false, e: { k: e.k }, near, t: 2.772 + (i + .5) / BEAST_POSES })] }
  foe(e) {
    if (e.x - 90 * e.s > this.W && e.x > this.hx + 60) return; const g = this.g, near = e.x - this.hx < (e.boss ? FOE[e.k].r * e.s + 122 : 78), flash = e.hit > (e.boss ? .105 : .06) ? (e.boss ? .45 : .85) : 0; if (near !== e.near) { e.near = near; e.from = e.age }
    if (e.boss || !RIVALS[this.side][e.k]) return this.creature(e, e.x, e.boss ? e.big : e.s, near, flash)
    if (this.emit) return; const q = e.sq * .13; g.save(); g.translate(e.x, GY - e.z); g.scale(e.s * (1 + q), e.s * (1 - q))
    // They go through their poses there and back again, which a slow breath or a blow does anyway. It starts and turns where most of them stand still.
    const n = ROUND, u = Math.floor((e.age - (near ? e.from : 0)) * BEAST_POSES), at = u => { u %= 2 * n; return u < n ? u : 2 * n - 1 - u }, [key, job] = this.soldier(e, near, at(u)); if (e.pic?.gone) e.pic = null
    let s = this.picture(key, [1, 2, 3].map(j => this.soldier(e, near, at(u + j))[0]).concat(near ? [] : [0, 1].map(i => this.soldier(e, true, i)[0])), e.pic, job, 1); if (!REEL.all.has(key)) for (const j of [1, -1, 2, -2, 3, -3]) { const o = REEL.all.get(this.soldier(e, near, at(Math.max(0, u + j)))[0]); if (o) { s = o; break } } e.pic = s; if (!s) { g.restore(); return }
    g.drawImage(s.c, s.x, s.y, s.w, s.h); if (flash) { g.globalCompositeOperation = 'lighter'; g.globalAlpha *= flash; g.drawImage(s.c, s.x, s.y, s.w, s.h); if (flash > .6) g.drawImage(s.c, s.x, s.y, s.w, s.h) } g.restore()
  }
  /** Orders what this fight will need, long before it does: his steps, the moves he favours now, and everyone who lives here. */
  plan() {
    if (!REEL.painter || this.calm) return; const l = this.lair, me = this.self(), now = [me, this.kits && Object.values(this.kits).map(a => JSON.stringify(a.gear)).join(), this.realm, this.deck?.list, this.deck?.next, REEL.painter && 1].join(); if (now === this.planned) return; this.planned = now; REEL.forget()
    let later = false // his steps and his first chain come quickly. The rest leaves room for everything else the phone has to do.
    const him = (word, job) => { const key = me + word; if (!REEL.has(key)) REEL.ask({ key, ...this.who(), ...job, later }, 0) }, them = k => { for (const near of [false, true]) for (let i = 0; i < ROUND; i++) { const [key, job] = this.soldier({ k }, near, i); if (!REEL.has(key)) REEL.ask({ key, ...job(), later }, 0) } }
    // First every third picture, so he moves early on, only a little coarsely. Then what lies between.
    const early = l => [0, 1, 2].flatMap(n => l.filter((_, i) => i % 3 === n))
    for (const [w, job] of early(this.steps())) him(w, job)
    for (const k of [...(this.deck?.list || []), this.deck?.next]) if (k) { for (const [w, job] of early(this.frames(k, true))) him(w, job); later = true } for (let i = 0; i < 24; i++) him('idle' + i, { pose: 'breath', u: (i + .5) / 24, shut: false })
    for (const k of new Set([...this.E.filter(e => !e.boss).map(e => e.k), ...l.waves.flat()])) if (RIVALS[this.side][k]) them(k)
    // The other two weapons: his steps and one chain with each, so he can change without a pause when the next ones are weak to something else.
    if (this.kits) { const was = [this.gear, this.deck]; for (const a of ORDER.slice(ORDER.indexOf(this.arm) + 1).concat(ORDER).slice(0, 2)) if (this.kits[a]) { this.gear = this.kits[a].gear; this.deck = this.decks?.[a]; const me = this.self(), list = this.hand(this.known()); (this.decks ||= {})[a] = this.deck; const him = (word, job) => { const key = me + word; if (!REEL.has(key)) REEL.ask({ key, ...this.who(), ...job, later }, 0) }; for (const [w, job] of early(this.steps())) him(w, job); for (const [w, job] of early(this.frames(list[0], true))) him(w, job) } [this.gear, this.deck] = was }
    { const at = this.sharply(() => [this.self(), this.who()]); for (const [w, job] of this.upClose) if (!REEL.has(at[0] + w)) REEL.ask({ key: at[0] + w, ...at[1], ...job, later }, 0) }
  }
  corpse(o) { const g = this.g, u = o.t / o.life, f = FOE[o.e.k], cy = -midOf(o.e), R = f.r * o.e.s, a = o.a, sep = EASE.o(clamp(u * 2.4)) * 13; for (const s of [-1, 1]) { g.save(); g.globalAlpha = clamp((1 - u) * 3.5); g.translate(o.x, GY - o.z + cy); if (o.e.boss) { if (s < 0) { const q = clamp((o.t - .06) / (LANDS - .06)), v = clamp((o.t - LANDS) / .2), hop = Math.sin(Math.PI * v) * 5; g.translate(R * 1.25 * q, -cy * .62 * q * q - hop); g.rotate(.95 * q * q - hop * .012) } } else { g.translate(-Math.sin(a) * s * sep * .7 + s * 3 * u + 16 * u, Math.cos(a) * s * sep * (s > 0 ? .5 : 1) + (s < 0 ? u * u * 30 : 0)); g.rotate(s * u * .5) } const w = new Path2D(), c = Math.cos(a), n = Math.sin(a), pt = (x, y) => [x * c - y * n, x * n + y * c]; [[-200, 0], [200, 0], [200, s * 200], [-200, s * 200]].forEach((q, i) => i ? w.lineTo(...pt(...q)) : w.moveTo(...pt(...q))); g.clip(w); g.translate(-o.e.x, -(GY - o.e.z) - cy); this.foe(o.e); g.restore() } }
  cutGlow(o) { const u = o.t / o.life, g = this.g, r = midOf(o.e) * 1.35; if (u > .4) return; g.save(); g.translate(o.x + 8 * u, GY - o.z - midOf(o.e)); g.rotate(o.a); const w = 3.4 * (1 - u / .4); g.fillStyle = this.R.blade[0]; g.fill(poly([[-r, 0], [0, -w], [r, 0], [0, w]], 0)); g.restore() }
  above(room = 400) { const g = this.g, q = new Path2D(); q.rect(-room, -400, this.W + room * 2, GY + 403); g.clip(q) }
  ribbon() {
    const g = this.g, T = this.trail, B = this.fx; if (T.length < 8 || this.way === 'bow' || this.arcs.some(a => !a.fly && a.t < .2)) return; g.save(); this.above()
    const lay = (from, col, cutA, al) => { const c0 = Math.floor(T.length * cutA); if (T.length - c0 < 4) return; const o = [], i = []; for (let n = c0; n < T.length; n++) { const p = T[n], u = (n - c0) / (T.length - c0 - 1), w = mix(1, from, u); o.push([p.x, p.y]); i.unshift([mix(p.bx, p.x, w), mix(p.by, p.y, w)]) } g.globalAlpha = al * (this.emit ? .5 : 1); g.fillStyle = col; g.fill(band(o, i)) }; const a = T[0], b = T[T.length - 1]; if (Math.hypot(a.x - b.x, a.y - b.y) > 26) { lay(.15, B[3], 0, .45); lay(.42, B[2], .1, .7); lay(.72, B[1], .3, .85); lay(.88, B[0], .45, 1) } g.restore()
  }
  arc(a) {
    const g = this.g, B = this.fx, u = a.t / a.life, grow = a.fly ? 1 : EASE.s(clamp(u * 2.4)), fade = 1 - clamp((u - .4) / .6), tail = a.fly ? 0 : clamp((u - .2) / .8) * .9, N = 34; g.save(); this.above(); g.translate(a.x, a.y)
    const C = (th, tl, r = 1) => { const h = mix(a.a0, a.a1, grow), s = mix(a.a0, h, tl), o = [], i = []; for (let n = 0; n <= N; n++) { const v = n / N, t = mix(s, h, v), w = (a.fly ? Math.sin(Math.PI * v) ** .8 : Math.sin(Math.PI * Math.min(1, v * .94 + .02)) ** .8 * (.2 + .8 * v)) * th * fade; o.push([Math.cos(t) * a.r * r, Math.sin(t) * a.r * r * a.f]); i.unshift([Math.cos(t) * a.r * r * (1 - w), Math.sin(t) * a.r * r * a.f * (1 - w)]) } return band(o, i) }
    if (!this.emit) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .3 * fade; g.fillStyle = B[2]; g.fill(C(.78, a.fly ? 0 : clamp(tail - .1), 1.07)); g.restore(); g.globalAlpha = .8 * fade; g.fillStyle = B[1]; g.fill(C(.035, a.fly ? 0 : clamp(tail + .1, 0, .9), 1.16)); g.fill(C(.05, a.fly ? 0 : clamp(tail + .2, 0, .9), .5)) }
    for (const [th, c, t, al] of [[.5, B[3], 0, .4], [.4, B[2], .06, .75], [.24, B[1], .16, .9], [.12, B[0], .28, 1]]) { g.globalAlpha = al * (this.emit ? .7 : 1); g.fillStyle = c; g.fill(C(th, a.fly ? 0 : clamp(tail + t, 0, .96))) } g.restore()
  }
  bit(p) {
    if (p.wait > 0) return; if (this.spark(p)) return; const g = this.g, R = this.R, B = this.fx, u = p.t / p.life, f = 1 - u, E = this.emit; if (E && ['ash', 'dust'].includes(p.k)) return; g.save(); g.translate(p.x, p.y); const dot = (r, c) => this.chip('dot', c, 0, 0, r)
    switch (p.k) {
      case 'dot': g.globalAlpha = f; dot(p.s * .8, B[2]); break
      case 'flare': { const s = p.s * (.95 - u * .4) * (E ? .6 : 1); g.rotate(p.rot); const star = (r, q, n) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI, d = i % 2 ? r * q : r * (i % 4 ? .8 : 1.15); return [Math.cos(a) * d, Math.sin(a) * d] }), .5); g.globalAlpha = .8; g.fillStyle = B[2]; g.fill(star(s * 1.25, .3, 6)); g.globalAlpha = 1; g.fillStyle = B[0]; g.fill(star(s, .34, 6)); break }
      case 'spark': { const v = Math.hypot(p.vx, p.vy) || 1, l = (5 + v * .05) * f; g.strokeStyle = u < .45 ? B[0] : B[2]; g.lineCap = 'round'; g.lineWidth = p.s * 1.5 * (1 - u * .5); g.beginPath(); g.moveTo(0, 0); g.lineTo(-p.vx / v * l, -p.vy / v * l); g.stroke(); break }
      case 'mote': g.globalAlpha = f ** .5; dot(p.s * 1.7 * (1 - u * .6), B[2]); dot(p.s * .9 * (1 - u * .6), B[0]); break
      case 'orb': g.fillStyle = (p.c || B)[2]; g.rotate(this.t * 4); g.fill(poly([[0, -p.s * 1.7], [p.s, 0], [0, p.s * 1.7], [-p.s, 0]])); g.fillStyle = (p.c || B)[0]; g.fill(poly([[0, -p.s * .9], [p.s * .5, 0], [0, p.s * .9], [-p.s * .5, 0]])); break
      case 'ash': g.globalAlpha = f; dot(p.s * .8 * (1 - u * .5), u < .3 ? B[2] : BEAST[R.id][0]); break
      case 'dust': g.globalAlpha = f * .55; dot(p.s * (1 + u * .9), blend(R.turf, '#fff3d6', .5)); break
      case 'ring': g.globalAlpha = f; g.strokeStyle = p.c || (u < .4 ? B[1] : B[2]); g.lineWidth = Math.max(.6, 5 * f); g.stroke(oval(0, 0, p.s + EASE.o(u) * 56)); break
      case 'shock': { const r = p.s + EASE.o(u) * 160; g.globalAlpha = f; g.strokeStyle = B[1]; g.lineWidth = Math.max(.6, 6 * f); g.stroke(oval(0, 0, r, r * .17)); break }
      case 'spike': { const h = p.s * EASE.s(clamp(u * 4)) * (1 - clamp((u - .55) / .45)); g.rotate(p.rot); g.fillStyle = B[3]; g.fill(poly([[-10, 2], [-5, -h * .55], [1, -h], [6, -h * .5], [11, 2]])); g.fillStyle = B[2]; g.fill(poly([[-1, 2], [1, -h], [6, -h * .5], [11, 2]])); g.fillStyle = B[0]; g.fill(poly([[2, 2], [1.4, -h * .9], [4, -h * .42], [6, 2]])); break }
      case 'cut': g.rotate(p.rot); { const l = p.s * EASE.s(clamp(u * 3)), k = (w, c) => { g.fillStyle = c; g.fill(poly([[-l / 2, 0], [0, -w], [l / 2, 0], [0, w]], 0)) }; k(6 * f + 1, B[2]); k(3 * f + 1, B[0]) } break
      case 'lance': { const l = p.s * EASE.s(clamp(u * 3)); for (const [y, k] of [[0, 1], [-9, .4], [10, .34]]) { const d = (w, c) => { g.fillStyle = c; g.fill(form([[l * (1 - k) * .4, y, 1], [l * .5, y - w], [l * mix(.75, 1, k), y * .4, 1], [l * .5, y + w]])) }; d(11 * f * k + 1, B[2]); d(5.5 * f * k + .6, B[0]) } break }
    } g.restore()
  }
  /** A slim bar over a monster that has been hurt. */
  plate(e) { if (e.boss || e.hp >= e.max || e.hp <= 0) return; const g = this.g, w = 44, x = e.x - w / 2, y = GY - e.z - (FOE[e.k].h * 2 + 28) * e.s; g.fillStyle = 'rgba(12,8,20,.85)'; g.fillRect(x - 2, y - 2, w + 4, 10); g.fillStyle = '#e23b4a'; g.fillRect(x, y, w * clamp(e.hp / e.max), 6); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y, w * clamp(e.hp / e.max), 2) }
  motes() {
    const g = this.g, was = g.globalAlpha, c = { leaf: '#dcee8a', drop: '#c8fbff', sand: '#ffdca0', spore: '#ff9cf0', snow: '#ffffff', ember: this.R.blade[2], star: '#fff3c8' }[this.R.amb]; g.fillStyle = c
    for (const p of this.P) if (p.k === 'amb') { const a = Math.sin(Math.PI * clamp(p.t / p.life * 1.02)); g.globalAlpha = a * (p.a === 'sand' ? .35 : .85); if (p.a === 'sand') g.fillRect(p.x, p.y, p.s, .9); else if (p.a === 'leaf') this.chip('leaf', c, p.x, p.y, p.s, p.rot); else this.chip('dot', c, p.x, p.y, p.s * (p.a === 'star' ? .7 : .9)) } g.globalAlpha = was
  }
  tile(c, par) { const g = this.g, o = ((this.cam * par % TW) + TW) % TW; for (let x = -o - (o < 30 ? TW : 0); x < this.V + 30; x += TW) g.drawImage(c, x, c.y, TW + .6, c.h) }
  // While he stands and fights the scenery does not move, so it is painted once and reused.
  back() {
    const g = this.g, key = [this.u, this.realm, this.veil, this.V, this.sharp].join(), o = this.bg ||= {}, k = this.u, m = 24; if (o.key === key && o.cam === this.cam) { g.drawImage(o.c, -m, -m, o.c.width / k, o.c.height / k); return }
    if (o.last !== this.cam) { o.last = this.cam; o.key = ''; return this.scenery() } o.c ||= document.createElement('canvas'); const w = Math.ceil((this.V + m * 2) * k), h = Math.ceil((H + m * 2) * k); if (o.c.width !== w || o.c.height !== h) { o.c.width = w; o.c.height = h }
    const q = o.c.getContext('2d', { alpha: false }); q.setTransform(k, 0, 0, k, m * k, m * k); this.g = q; this.scenery(); this.g = g; o.key = key; o.cam = this.cam; g.drawImage(o.c, -m, -m, w / k, h / k)
  }
  scenery() {
    const S = this.set = paintScene(this.R, this.sharp), g = this.g, W = this.V, k = this.u, o = this.sky ||= {}, m = 24
    // Sky, sun and glow never move, so they are one picture.
    if (o.S !== S || o.k !== k || o.W !== W) { o.S = S; o.k = k; o.W = W; o.c ||= document.createElement('canvas'); o.c.width = Math.ceil((W + m * 2) * k); o.c.height = Math.ceil((HZ + 6 + m) * k); const q = o.c.getContext('2d', { alpha: false }); q.setTransform(k, 0, 0, k, m * k, m * k); for (let x = -30; x < W + 30; x += TW) q.drawImage(S.sky, x, -10, TW + .6, HZ + 18); if (this.R.sun) { const x = W * this.R.sun[0], y = this.R.sun[1], r = this.R.sun[2]; q.drawImage(S.glow, x - r * 5, y - r * 5, r * 10, r * 10); q.drawImage(S.sun, x - S.D / 2, y - S.D / 2, S.D, S.D) } }
    g.drawImage(o.c, -m, -m, o.c.width / k, o.c.height / k); S.layers.forEach((c, i) => this.tile(c, SPEED.layers[i])); S.floor.forEach((c, i) => this.tile(c, SPEED.floor[i]))
  }
  /** The scenery is painted about as large as it is shown, so there is nothing to smooth. Only on a small stage is it shrunk enough to need it. */
  get plain() { return this.u > 1.1 ? 'low' : 'medium' }
  /** Whether anything gives off light right now. Often nothing does, and then the glow over the whole picture can be left out. */
  get ablaze() { return !!(this.arcs.length || this.shots.length || this.dead.length || this.trail.length > 7 || this.P.some(p => !DIM.has(p.k))) }
  /** From the view's units to the fighters'. The ground stays where it is. */
  near() { this.g.translate(0, GY * (1 - ZOOM)); this.g.scale(ZOOM, ZOOM) }
  scene(emit) {
    const g = this.g, p = this.pose(); this.emit = emit; g.save()
    if (!emit) {
      g.imageSmoothingQuality = this.plain; this.back(); g.imageSmoothingQuality = 'medium'; if (this.slow > 0 || this.ult) { g.fillStyle = 'rgba(5,3,10,.4)'; g.fillRect(-30, -20, this.V + 60, H + 40) }
      this.near();
      this.shadow(this.hx + this.c.ox, 27 * (1 + this.c.jy / 170)); const d = this.pet && this.dog; if (d?.s) this.shadow(d.X, (WINGED.has(d.id) ? 15 : 27) * d.s * (1 - (WINGED.has(d.id) ? 0 : d.z) / 170)); for (const e of this.E) this.shadow(e.x, FOE[e.k].r * 1.3 * e.s * (1 - e.z / 200)); for (const q of this.P) if (q.k === 'circle') this.bit(q); this.motes(); artifactSky(this)
      for (const e of [...this.E].sort((a, b) => FOE[b.k].r * b.s - FOE[a.k].r * a.s)) this.foe(e); for (const e of this.E) this.plate(e)
      for (const o of this.ghosts) { g.globalAlpha = .45 * (1 - o.t / .2); g.drawImage(o.c, o.x, o.y, o.w, o.h) } g.globalAlpha = 1
      for (const a of this.arcs) if (a.f < 1) this.arc(a); const pal = () => this.companion(d.id, { x: d.X, z: d.z, at: d.at, still: d.still, bite: d.bite, s: d.s }); if (d?.s && !d.far) pal(); this.glory(this.grand(), this.c.jy); artifactBack(this); for (const q of this.P) if (this.behind(q)) this.bit(q); drawChain(this, true); this.figure(p); drawChain(this); artifactFront(this); if (d?.s && d.far) pal()
      for (const o of this.dead) this.corpse(o); this.ribbon(); if (this.look(p).loose) this.outlined(() => this.blade(p)); for (const a of this.arcs) if (a.f === 1) this.arc(a); for (const s of this.shots) this.missile(s); for (const o of this.dead) this.cutGlow(o); for (const q of this.P) if (q.k !== 'amb' && q.k !== 'circle' && !this.behind(q)) this.bit(q)
      g.restore(); g.save(); g.imageSmoothingQuality = this.plain; this.tile(this.set.front, SPEED.front)
    } else {
      this.near(); for (const e of this.E) this.foe(e); for (const o of this.dead) this.cutGlow(o); for (const a of this.arcs) this.arc(a); for (const s of this.shots) this.missile(s); this.ribbon(); if (this.look(p).loose) this.blade(p)
      this.figure(p); for (const q of this.P) if (q.k !== 'amb') this.bit(q)
    } this.emit = 0; g.restore()
  }
  /** Light and sparks that would cover him are drawn behind him. In front of him is only what has passed the point where his blow lands, and what is small and solid. */
  behind(q) { return COVERS.has(q.k) && q.x - REACH[q.k] * q.s < this.hx + this.c.ox + 34 }
  // A one-colour copy of the hero, left behind by very fast moves.
  echo() { const s = this.shot0?.gone ? null : this.shot0; if (this.lite || this.ghosts.length > 5 || !s) return; const c = this.echoes.pop() || document.createElement('canvas'), g = c.getContext('2d'); c.width = s.c.width >> 1; c.height = s.c.height >> 1; g.drawImage(s.c, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = this.fx[2]; g.fillRect(0, 0, c.width, c.height); this.ghosts.push({ t: 0, c, x: s.x + this.hx + this.c.ox - s.px, y: s.y, w: s.w, h: s.h }) }
  // One thing on its own, such as a relic, a tool or a habit. A small test drawing finds its edges, then it is drawn once at full size.
  icon(cv, id, room = .92) {
    const it = ICONS[id]; if (!it) return; const was = this.g, pc = this.pace; this.pace = this.sway = 0
    const paint = () => { const g = this.g; g.save(); it.draw(this.kit('icon', { X: GLOW[it.x] || this.R.blade })); g.restore() }
    const t = document.createElement('canvas'), q = t.getContext('2d', { willReadFrequently: true }), N = 220; t.width = t.height = N; q.translate(60, 60); this.g = q; this.outlined(paint)
    const d = q.getImageData(0, 0, N, N).data; let a = N, b = N, c = 0, e = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 20) { a = Math.min(a, x); c = Math.max(c, x + 1); b = Math.min(b, y); e = Math.max(e, y + 1) }
    const w = c - a, h = e - b, z = Math.min(cv.width / w, cv.height / h) * room, m = cv.getContext('2d'); m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, cv.width, cv.height); m.setTransform(z, 0, 0, z, cv.width / 2 - (a + w / 2 - 60) * z, cv.height / 2 - (b + h / 2 - 60) * z); this.g = m; this.outlined(paint); m.setTransform(1, 0, 0, 1, 0, 0); this.g = was; this.pace = pc
  }
  idle(dt) { this.t += dt; this.glint(dt); if (!this.still) this.embers(this.grand(), dt); this.blink -= dt; if (this.blink < -.12) this.blink = $r(1.6, 4); this.cloth(dt, 34 + Math.sin(this.t * .9) * 16); for (const p of this.P) { p.t += dt; p.vy += p.g * dt; if (p.d) { const q = Math.exp(-p.d * dt); p.vx *= q; p.vy *= q } p.x += p.vx * dt; p.y += p.vy * dt } this.P = this.P.filter(p => p.t < p.life) }
  draw() {
    const m = this.cv.getContext('2d'), k = this.u, cw = this.cv.width, ch = this.cv.height; m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over'; m.imageSmoothingEnabled = true; m.imageSmoothingQuality = this.shot ? 'high' : 'medium'; this.g = m; this.budget = this.lite ? 1 : 2; if (this.app && !this.shot) this.plan()
    const bloom = (view, amt, s) => { const a = this.em, g = a.getContext('2d'); const size = (c, w, h) => { const q = c.getContext('2d'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h } else { q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, w, h) } }; size(a, Math.ceil(cw * s), Math.ceil(ch * s)); this.g = g; view(g, s); const b = this.em2, q = b.getContext('2d'); size(b, a.width >> 1, a.height >> 1); q.globalAlpha = .17; q.globalCompositeOperation = 'lighter'; for (const [x, y] of [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2], [-3, -3], [3, 3], [3, -3], [-3, 3], [0, 5], [0, -5]]) q.drawImage(a, x, y, b.width, b.height); this.g = m; m.setTransform(1, 0, 0, 1, 0, 0); m.globalCompositeOperation = 'lighter'; m.globalAlpha = amt; m.drawImage(b, 0, 0, cw, ch); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over' }
    if (this.shot) {
      const [z, cx, cy] = this.shot, q = ch * z / H, X = cw / 2 - (this.hx + cx) * q, Y = ch / 2 - (GY + cy) * q, p = this.pose(); m.clearRect(0, 0, cw, ch); m.setTransform(q, 0, 0, q, X, Y); this.shadow(this.hx, 30); this.glory(this.grand()); this.outlined(() => this.man(p))
      m.setTransform(q, 0, 0, q, X, Y); for (const b of this.P) this.bit(b); m.setTransform(1, 0, 0, 1, 0, 0); return
    }
    const z0 = 1 + Math.min(.12, this.zoom * .05), zx = this.V * .4, zy = GY - 60, [Z, X, Y] = this.eyes = view(this) || [1, 0, 0], jx = Math.sin(this.t * 91) * this.shake + zx * (1 - z0) * Z + X, jy = Math.cos(this.t * 77) * this.shake * .7 + zy * (1 - z0) * Z + Y, zz = z0 * Z; m.setTransform(k * zz, 0, 0, k * zz, jx * k, jy * k); this.scene(0)
    if (!this.lite && this.ablaze) bloom((g, s) => { g.setTransform(k * s * zz, 0, 0, k * s * zz, jx * k * s, jy * k * s); this.scene(1) }, R_GLOW[this.tier], .25)
    m.setTransform(k, 0, 0, k, 0, 0); { const q = m.createLinearGradient(0, GY, 0, H); q.addColorStop(0, 'rgba(6,3,12,0)'); q.addColorStop(1, 'rgba(6,3,12,.6)'); m.fillStyle = q; m.fillRect(0, GY, this.V, H - GY); const v = m.createLinearGradient(0, 0, 0, 90); v.addColorStop(0, 'rgba(6,3,12,.34)'); v.addColorStop(1, 'rgba(6,3,12,0)'); m.fillStyle = v; m.fillRect(0, 0, this.V, 90) }
    this.hud(m); m.setTransform(1, 0, 0, 1, 0, 0); this.begun = true
  }
  hud(g) {
    if (this.fallen) { const t = this.fallen.t; g.globalAlpha = t < DOWN ? .55 * clamp(t / .6) + .45 * clamp((t - DOWN + .4) / .4) : 1 - clamp((t - DOWN) / .7); g.fillStyle = '#0a0510'; g.fillRect(-2, -2, this.V + 4, H + 4); g.globalAlpha = 1 }
    const R = this.R, W = this.V, B = R.blade, T = (s, x, y, z, c, al = 'center') => { g.font = `400 ${z}px "Lilita One",Figtree,sans-serif`; g.textAlign = al; g.lineJoin = 'round'; g.strokeStyle = '#150d1a'; g.lineWidth = z * .26; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y) }
    if (this.flash > .02) { g.globalAlpha = Math.min(.75, this.flash); g.fillStyle = B[1]; g.fillRect(0, 0, W, H); g.globalAlpha = 1 } this.lines(g); g.save(); this.g = g; { const [Z, X, Y] = this.eyes || [1, 0, 0]; g.translate(X, Y); g.scale(Z, Z); this.near(); this.numbers(g, T, 1 / Z ** .55) } g.restore(); drawBar(this, g, T, poly)
    if (this.comes?.near && this.lens && !this.bar) { const s = title(this, this.comes.e), t = this.comes.t - .3, z = Math.min(34, W * 1.5 / s.length); if (t > 0) { g.globalAlpha = clamp(t * 5) * clamp(this.lens.p * 2 - .6); T(s, W / 2, 48 - 10 * (1 - EASE.s(clamp(t * 3))), z, '#fff'); g.fillStyle = B[2]; const w = z * 2.4 * EASE.s(clamp(t * 2)); g.fill(poly([[W / 2 - w, 58], [W / 2, 55.5], [W / 2 + w, 58], [W / 2, 60.5]])); g.globalAlpha = 1 } }
    const b = !this.stage && this.E.find(e => e.boss); if (b) { const w = Math.min(230, W - 60), x = (W - w) / 2; this.bh = damp(this.bh ?? 1, b.hp / b.max, 8, 1 / 60); T(tr(R.boss), W / 2, 30, 16, '#fff'); g.fillStyle = R.body; g.fill(poly([[x - 4, 36], [x + w + 4, 36], [x + w, 48], [x, 48]])); g.fillStyle = B[1]; g.fill(poly([[x, 38], [x + w * this.bh, 38], [x + w * this.bh - 2, 46], [x + 1, 46]])); g.fillStyle = B[2]; const v = clamp(b.hp / b.max); g.fill(poly([[x, 38], [x + w * v, 38], [x + w * v - 2, 46], [x + 1, 46]])) } else this.bh = 1
    if (this.hits > 2 && !this.card && !this.app) { const s = 1 + clamp(this.hitT - 1.45, 0, .15) * 2; T(this.hits + ' hits', 14, 34, 21 * s, '#fff', 'left'); if (this.comboName) T(this.comboName, 14, 51, 13, B[1], 'left') }
    this.banner(g); if (this.card > 0) { const u = 2.6 - this.card, al = clamp(u * 3) * clamp(this.card * 2); g.globalAlpha = al; T(tr(R.name), W / 2, 104, Math.min(44, W * .13), '#fff'); g.fillStyle = B[2]; const w = 62 * EASE.s(clamp(u)); g.fill(poly([[W / 2 - w, 119], [W / 2, 116.500], [W / 2 + w, 119], [W / 2, 121.500]])); g.globalAlpha = 1 }
    if (this.word && this.word.t > 0 && !this.say && !this.lens && !(this.card > 1)) { const w = this.word, L = []; g.font = '400 13px "Lilita One",Figtree,sans-serif'; g.textAlign = 'left'; const foe = this.E.find(e => e.boss), edge = foe ? (foe.x - 52 * (foe.big || 2)) * ZOOM : W, mw = Math.max(84, Math.min(150, W * .56, edge - 30)); for (const q of words(w.s)) { const l = L[L.length - 1]; if (l !== undefined && g.measureText(l + q).width < mw) L[L.length - 1] = l + q; else L.push(q) } const bw = Math.max(...L.map(l => g.measureText(l).width)) + 22, bh = L.length * 16 + 12, ty = this.py = damp(this.py ?? 150, Math.min(GY - 78, GY + (this.pose().hd[1] - 46 - GY) * ZOOM), 14, 1 / 60), hx = this.hx * ZOOM, bx = clamp(Math.min(hx - 26, edge + 6 - bw), 8, W - bw - 8), by = Math.max(this.under, ty - bh) + (w.t < .08 ? 4 : 0); if (w.t < 2.9) { g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(bx, by, bw, bh, 9); g.moveTo(hx - 5, by + bh - 1); g.lineTo(hx + 8, by + bh - 1); g.lineTo(hx + 1, by + bh + 8); g.fill(); g.fillStyle = '#1c2450'; L.forEach((l, i) => g.fillText(l, bx + 11, by + 18.5 + i * 16)) } }
    if (this.wipe) { const u = this.wipe.t, S = H * .5, L = W + S * 2, a = u < .5 ? -S : -S + L * EASE.w((u - .5) * 2), z = u < .5 ? -S + L * EASE.w(u * 2) : W + S; g.fillStyle = R.body; g.fill(poly([[a + S, -2], [z + S, -2], [z - S * 0, H + 2], [a, H + 2]])); g.fillStyle = B[1]; const e = u < .5 ? z : a; g.fill(poly([[e + S - 3, -2], [e + S + 5, -2], [e + 5, H + 2], [e - 3, H + 2]])) }
  }
}
const R_GLOW = [.26, .3, .35, .4]
/** Where a line may break: after a space, and in Chinese and Japanese after any sign that no comma or full stop follows. */
const words = s => s.match(/[\u3040-\u9fff][、。，！？…：；」』～ー]*|[^\s\u3040-\u9fff]+\s*|\s+/g) ?? [s]
export { TIERS, CRY, FOE, LAIR, WEAK, RIVALS, REST, RUN, STANCE, Fight, R_GLOW }
