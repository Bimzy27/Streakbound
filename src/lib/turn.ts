/**
 * Whatever speaks up by itself over the whole screen asks here for its turn, so there is never more than one of them and none lies over something that is open. Who stands further up
 * goes first, and only the first one waits for its moment. OFFERS want something from the player: one of them a visit is enough, and it keeps its distance from what came before it.
 */
const ORDER = ['milestone', 'report', 'story', 'clan', 'unlock', 'cheer', 'oath', 'swap', 'packs', 'secure', 'upgrade'] as const
export type Who = typeof ORDER[number]
const OFFERS: Who[] = ['swap', 'packs', 'secure', 'upgrade'], FAR = 8000, LONG = 30 * 60_000
interface Ask { go: () => void; /** How long nothing else may have been open. */ rest: () => number; /** What on the page has to be over first. */ after?: string }
/** True while a big push is played on the stage (stops.ts). Only a milestone and the report go before it, and the push waits for them. */
export const staging = { on: false }
/** What the stage is playing right now: a link of the chain on its way to the hero, his blow, or the camera close to him. Everything that speaks up by itself lets it end first. The stage says so while it is there. */
export const playing: { on: (() => boolean) | null } = { on: null }
/** Somebody was just welcomed back after days away. Nothing new is told until they did a habit: one thing to start with is enough. */
export const lull = { on: false }
let offered = false

/** An offer that stands on the page as a card counts too: it was answered, so nothing else is offered in this visit. */
export const offers = { made: () => offered, answered: () => { offered = true } }

const asking = new Map<Who, Ask>(); let clear = 0, came = false, beat: ReturnType<typeof setInterval> | undefined
/** Something lies over the page right now. */
export const covered = () => !!document.querySelector('dialog[open], .trove')
/** Who goes now, if anybody. calm: for how long nothing was open. after: one of what it waits for is on the page. came: something had its turn in this visit. */
export function nextUp(list: ReadonlyMap<Who, Ask>, calm: number, now: { staging: boolean; came: boolean; offered: boolean; on: (what: string) => boolean }): Who | null {
  const who = ORDER.find(w => list.has(w) && !(now.offered && OFFERS.includes(w))); if (!who) return null
  const { rest, after } = list.get(who)!; if (now.staging && who !== 'milestone' && who !== 'report' || after && now.on(after)) return null
  return calm >= Math.max(rest(), now.came && OFFERS.includes(who) ? FAR : 0) ? who : null
}
function look() {
  if (document.hidden || covered()) { if (!document.hidden) came = true; clear = 0; return } clear ||= Date.now(); if (playing.on?.()) return
  const who = nextUp(asking, Date.now() - clear, { staging: staging.on, came, offered, on: x => !!document.querySelector(x) }); if (!who) return
  const { go } = asking.get(who)!; asking.delete(who); came = true; clear = 0; if (OFFERS.includes(who)) offered = true; go(); rest()
}
const rest = () => { if (!asking.size) { clearInterval(beat); beat = undefined } }
/** Asks for a turn. Give the result back to an effect: it takes the question back. */
export function askTurn(who: Who, go: () => void, wait: number | (() => number) = 1200, after?: string): () => void {
  const mine: Ask = { go, rest: typeof wait === 'number' ? () => wait : wait, after }; asking.set(who, mine); clear ||= covered() ? 0 : Date.now(); beat ??= setInterval(look, 100); if (!mine.rest()) queueMicrotask(look)
  return () => { if (asking.get(who) === mine) asking.delete(who); rest() }
}
// Back after a while is a new visit.
if (typeof document !== 'undefined') { let gone = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) gone = Date.now(); else if (Date.now() - gone > LONG) came = offered = false }) }
