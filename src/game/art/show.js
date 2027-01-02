import { Fight } from './fight.js'
import { Duel } from './duel.js'
import { duelPieces, heroPieces, lairPieces, need, petPieces, sideOf } from './painted.js'
import { figure } from './heroes.js'
import { sight } from './scenes.js'
import { REEL } from './reel.js'
import { auraPieces } from './artifact.js'
import { Pot } from '../rules/coin'
/** What a fight needs before it can show itself: him, the place, and the monsters of this realm. Soldiers come a moment later. */
/** Who a look is of. Three kits are the same hero with other weapons. */
const whose = ({ race, gear, kits }) => figure(race, gear || Object.values(kits || {})[0]?.gear)
const stock = ({ race, gear, kits, hero = whose({ race, gear, kits }), realm, veil, pet, champ }, duel) => Promise.all([sight(realm, veil), need([...(kits ? Object.values(kits).flatMap(a => [...heroPieces(hero, a.gear), ...auraPieces(a.gear)]) : [...heroPieces(hero, gear), ...auraPieces(gear)]), ...(champ ? heroPieces(figure(champ.race, champ.gear), champ.gear) : duel ? duelPieces(realm) : [...petPieces(pet?.id), `spoil-${realm}`, ...(veil ? [6, 7, 8].map(n => `boss${realm}-${n}`) : []), ...lairPieces(sideOf(hero), realm, true).filter(n => /^boss|@/.test(n))])])])
/* Runs one live fight on a canvas: the clock, what waits its turn, and how fine it is drawn on this phone. It is told things in plain
   messages and never asked anything back, so it works the same in a thread of its own (show-worker.js) as on the page. */
const WATCHED = new Set(), watch = (show, on) => { if (on) WATCHED.add(show); else WATCHED.delete(show); REEL.hush(!WATCHED.size) }
// What this phone can keep up with, learned by the fights before. Without it every change of page would begin with seconds of stutter until the next one found out again. Forgotten after a while, in case the phone was only busy.
let learnt = { at: -1e9 }; const known = () => performance.now() - learnt.at < 600_000 ? { ...(learnt.lite && { lite: true }), ...(learnt.maxDpr && { maxDpr: learnt.maxDpr }), ...(learnt.steady && { steady: true }) } : {}
const learn = o => { learnt = { ...(performance.now() - learnt.at < 600_000 && learnt), ...o, at: performance.now() } }
export class Show {
  /** look: who fights and where, in the words of Fight. size: { w, h, d } in screen units and pixels per unit. */
  constructor(cv, { look, size, wave, duel, still, started, told }) {
    this.still = still; this.told = told; this.size = size; this.queue = []; this.seen = true; watch(this, true)
    const f = this.f = new (duel ? Duel : Fight)(cv, { app: true, calm: still, ...look, ...(still ? {} : known()), room: size }); if (duel) f.onsay = what => told?.('duel', what); else { f.on(...wave); f.onpaid = n => told?.('paid', String(n)); f.ontell = told }; if (look.kits) Object.assign(f, f.suit(look.kits)); this.next = f.realm; this.veil = f.veil ?? 0
    this.stocked = stock(look, duel).then(() => { if (this.over) return; for (let i = 0; i < 30; i++) f.step(1 / 60); f.draw(); f.heard = []; started?.(); if (!still) this.run() })
  }
  /** He changed: other gear, more power, another realm. Shown once the pictures for it are there. The last word counts. */
  look(l) { const mine = this.newest = l; stock(l.race ? l : { hero: this.f.hero, ...l }).then(() => { if (this.over || this.newest !== mine) return; const { realm, veil = 0, race, ...o } = l, now = { ...o, ...(race ? { race, hero: whose(l) } : {}), ...(o.kits ? this.f.suit(o.kits) : {}) }; this.next = realm; this.veil = veil; if (this.still) { Object.assign(this.f, now, { realm, veil }); this.f.heel(1); this.f.draw() } else this.fit = { now, till: performance.now() + 3000 } }, e => console.warn(e)) }
  /** The wave he is in. While a habit still has to strike, it waits: that blow is the one a boss falls by. */
  wave(...w) { if (this.striking) return void (this.held = w); this.held = null; this.f.on(...w); if (this.still) this.f.draw() }
  get striking() { return !this.still && (this.f.acting || this.queue.some(([n]) => n === 'cast' || n === 'wound')) }
  gold(n, rate, fresh) { (this.f.pot ||= new Pot()).tell(n, rate, this.f.t, fresh) }
  /** Tells the fight at the end of a dungeon to begin or to skip to its end. It waits for the pictures. */
  act(name, ...a) { this.stocked.then(() => { if (this.over) return; this.f[name](...a); if (this.still) this.f.draw() }) }
  /** A big moment: cast, wound, worn, shout, surge, fell or levelup. They play one after another. */
  moment(name, ...a) { this.queue.push([name, a]) }
  resize(size) { this.size = this.f.room = size; if (this.f.resize()) this.f.draw() }
  see(on) { this.seen = on; if (!this.over) watch(this, on); this.told?.('note', on ? 'fight on screen' : 'fight rests') }
  stop() { this.over = true; watch(this, false); clearInterval(this.guard); cancelAnimationFrame(this.id); this.f.dispose() }
  run() {
    const f = this.f; let last = performance.now(), wait = 0, busy = 0, seen = [], calm = 0, second = false; const rest = 30, brisk = 13, from0 = last; let ran = 0, missed = 0, cost = 9, quick = false; /* running at full speed: pictures, how many came late, and what one costs lately */ let since = last
    // What the last pictures cost, for whoever wants to know why it stood still (lib/freezes.ts). told() hears of every long wait, and now and then how it goes.
    const log = { n: 0, slow: 0, worst: 0, cost: 0, sum: 0, at: last, step: 0, draw: 0, did: '' }, state = () => `${f.cv.width}x${f.cv.height}${f.lite ? ' lite' : ''}, realm ${f.realm}, ${f.E.length} foes, ${f.P.length} sparks, pictures ${(REEL.bytes / 1e6).toFixed(0)}+${(REEL.packed / 1e6).toFixed(0)} MB, ${REEL.coming.size} unpacking, ${REEL.asked.size + REEL.busy.size} ordered, painter ${!!REEL.painter}`
    // On some Android phones a thread is never told again to draw the next picture, while everything else in it goes on. Then the fight would stand still for good, so the page hears of it.
    let deaf = 0; if (typeof window === 'undefined') this.guard = setInterval(() => { deaf = this.seen ? deaf + 1 : 0; if (deaf >= 8) { deaf = 0; this.told?.('stuck') } }, 100)
    const tick = t => {
      this.id = requestAnimationFrame(tick); deaf = 0; if (!this.seen) { last = t; return }
      if (wait <= 0 && this.queue.length && !f.wipe && !f.acting && !f.lies && !(this.fit && this.queue[0][0] === 'worn')) { const [name, a] = this.queue.shift(); wait = f[name](...a) || 1.25; busy = Math.max(3, wait + .5) } if (f.lens) busy = Math.max(busy, .3)
      // The page waits with whatever it wants to say until the blow and the camera are done. A banner may go on behind it.
      const acts = !!(this.striking || f.lens?.said); if (acts !== !!this.acts) { this.acts = acts; this.told?.('acting', acts ? '1' : '') }
      // Other gear is put on once he can run in it, or he would stand frozen until the first pictures of it are there.
      if (this.fit && (f.fits(this.fit.now) || t > this.fit.till)) { Object.assign(f, this.fit.now); if (f.kits) Object.assign(f, f.suit(f.kits)); this.fit = null }
      if (this.held && !this.striking) this.wave(...this.held)
      // A boss gets to fall before the scenery changes.
      if ((this.next !== f.realm || this.veil !== (f.veil ?? 0)) && !f.wipe && !(f.won > .2)) f.go(this.next, this.veil)
      // Half speed drawing while he stands and strikes saves battery. While he runs the whole world slides past, and there half speed can be seen: that gets about 60 a second
      // on a phone that keeps up (steady: this one does not). A big moment gets every picture the screen can show, up to 90 a second: on a screen with 120 every second one is plenty.
      const gap = t - last, runs = !f.steady && !f.lite && f.pace > .5 && cost < 7; if (busy <= 0 && !(f.going && !f.over) && gap < (runs ? brisk : rest) || gap < 10) return
      if (runs && quick) { ran++; if (gap > 27) missed++; if (ran >= 240) { if (missed > ran * .15) { f.steady = true; learn({ steady: true }); this.told?.('note', 'back to half speed, too slow', performance.timeOrigin + t) } ran = missed = 0 } } quick = runs
      REEL.gaps.push(gap); if (REEL.gaps.length > 5000) { REEL.gaps = []; REEL.held = [] } // for the speed walk
      last = t; wait -= gap / 1000; busy -= gap / 1000; const from = performance.now(), set = f.set; f.step(Math.min(1 / 20, gap / 1000)); if (f.heard.length) { this.told?.('heard', f.heard.join(' ')); f.heard = [] } const mid = performance.now(); f.draw(); const end = performance.now()
      // The wait before this picture belongs to the one before it: long to draw, or drawn quickly and then held up by the phone.
      if (gap > 90) { log.slow++; this.told?.('note', `fight stood still ${Math.round(gap)} ms, the picture before took ${log.step.toFixed(0)}+${log.draw.toFixed(0)} ms${log.did}, page to thread ${Math.round(from - t)} ms (${state()})`, performance.timeOrigin + t) }
      log.step = mid - from; log.draw = end - mid; log.did = f.set !== set ? ', new scenery' : ''; log.n++; log.sum += gap; log.cost += end - from; cost += (end - from - cost) * .05; log.worst = Math.max(log.worst, gap)
      if (end - from > 60) this.told?.('note', `a picture took ${log.step.toFixed(0)}+${log.draw.toFixed(0)} ms to draw${log.did} (${state()})`, performance.timeOrigin + from)
      if (t - log.at > 5000) { log.at = t; this.told?.('tally', `${log.n} pictures, ${(log.sum / log.n).toFixed(0)} ms apart, ${(log.cost / log.n).toFixed(1)} ms each, longest wait ${log.worst.toFixed(0)} ms, ${log.slow} over 90 ms (${state()})`) }
      // Judged by many frames at once, so one slow moment changes nothing. The first seconds do not count, because everything is still being made.
      if (t - from0 < 1500) { since = t; return } seen.push(end - from > 20 || gap > 55); if (t - since < 2500 || seen.length < 5) return
      const late = seen.filter(Boolean).length / seen.length; seen = []; since = t
      // Too slow: first drop the glow, then a little sharpness. Never the frame rate, and never so coarse that edges look blocky.
      if (late > .4) { calm = 0; if (!f.lite) { f.lite = true; learn({ lite: true }) } else if ((f.maxDpr ?? 2) > 1.5 && this.size.d > 1.5) { f.maxDpr = 1.5; learn({ maxDpr: 1.5 }); f.resize(); this.told?.('note', 'made coarser, too slow', performance.timeOrigin + t) } }
      // The glow comes back once after a good while, in case the phone was only busy with something else.
      else if (f.lite && !second && late < .04 && ++calm > 12) { second = true; f.lite = false; learn({ lite: false }) }
    }
    this.id = requestAnimationFrame(tick)
  }
}
