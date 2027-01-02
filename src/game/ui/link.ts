import { isStill } from '../../components/juice'
import type { Kind } from '../rules/types'
/* The link between a habit and the hero: a link of the teal chain leaves the row that was ticked, flies up into his weapon and winds round it. Then he strikes (art/moments.js). */

/** Where his weapon is on the stage, as a share of its width and height: see hx and GY in art/fight.js. */
const HAND = [.3, .72], SECS = .42
/** How long it takes until it has arrived, in milliseconds. */
export const FLIGHT = SECS * 1000 + 40
const SHAPE = '<svg viewBox="0 0 40 24" width="40" height="24" style="display:block;overflow:visible"><g fill="none" stroke-linecap="round"><rect x="5" y="5" width="30" height="14" rx="7" stroke="#0b2a30" stroke-width="9"/><rect x="5" y="5" width="30" height="14" rx="7" stroke="#18bfae" stroke-width="5"/><path d="M11 4.4h16" stroke="#8ff7e6" stroke-width="2"/></g></svg>'

/** Sends a link from a row (or whatever else was tapped) to the stage, and calls done() as it arrives. Without a row in sight, or with less motion, it arrives at once. */
export function sendLink(from: Element | null | undefined, stage: Element, done: () => void) {
  const a = from?.getBoundingClientRect(), b = stage.getBoundingClientRect(); if (!a || !a.width || isStill() || a.top > innerHeight || a.bottom < 0) return done()
  const l = document.createElement('div'); l.className = 'fx flylink'; l.setAttribute('aria-hidden', 'true'); document.body.append(l); const o = l.getBoundingClientRect(), x0 = a.left + a.width / 2 - o.left, y0 = a.top + a.height / 2 - o.top, x1 = b.left + b.width * HAND[0] - o.left, y1 = b.top + b.height * HAND[1] - o.top, side = x0 < o.width / 2 ? 1 : -1
  // Three links behind each other on one bow, the first one leads. They stretch as they set off and turn as they fly.
  const way = Array.from({ length: 9 }, (_, i) => { const u = i / 8, bow = Math.sin(Math.PI * u) * Math.min(90, Math.abs(y1 - y0) * .3 + 24), x = x0 + (x1 - x0) * u + side * bow, y = y0 + (y1 - y0) * u; return { x, y } })
  for (let n = 0; n < 3; n++) {
    const e = document.createElement('i'); e.style.cssText = 'position:absolute;left:-20px;top:-12px;width:40px;height:24px;will-change:transform'; e.innerHTML = SHAPE; l.append(e)
    e.animate(way.map(({ x, y }, i) => { const q = way[Math.min(8, i + 1)], p = way[Math.max(0, i - 1)], t = Math.atan2(q.y - p.y, q.x - p.x); return { transform: `translate(${x}px, ${y}px) rotate(${t}rad) scale(${i ? 1.15 - i * .05 : .4}, ${(i ? 1.15 - i * .05 : .4) * (n % 2 ? .45 : 1)})`, opacity: 1 } }), { duration: SECS * 1000, delay: n * 38, easing: 'cubic-bezier(.45, 0, .75, .6)', fill: 'both' })
  }
  setTimeout(() => { done(); l.remove() }, FLIGHT)
}

/** A habit that counts for the fight although it is none of today's ticks, such as one that was made up for. el: what was tapped. wound: see art/moments.js. */
export interface Strike { el: Element | null; kind: Kind; label: string; wound?: Wound; /** Which habit of which day it is (lateDone), so that the stage does not celebrate it a second time. */ key?: string }
/** What a blow does to the boss of the day. The stage shows it, the rules decide it. */
export interface Wound { of: number; left: number; text?: string; name?: string; realm?: number; last?: boolean }
const hears = new Set<(s: Strike) => void>()
/** Tells the stage, if one is there. Says whether somebody heard it. */
export const strike = (s: Strike) => { for (const f of hears) f(s); return hears.size > 0 }
export const onStrike = (f: (s: Strike) => void) => { hears.add(f); return () => { hears.delete(f) } }
/** The row of a habit on the page, where its link sets off. */
export const rowOf = (id: string) => document.querySelector(`[data-habit="${CSS.escape(id)}"] .tick`)
/** The chests that wait are opened by the stage, whoever asks for it. */
let chests: (() => void) | null = null
export const openChests = () => chests?.()
export const onChests = (f: () => void) => { chests = f; return () => { if (chests === f) chests = null } }
