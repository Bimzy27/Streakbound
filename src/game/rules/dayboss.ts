import type { DateKey, State } from '../../lib/types'
import { addDays, range, toDate } from '../../lib/dates'
import { isDone, isGuarded, slipped, streak, wanted } from '../../lib/streaks'
import { REALMS } from './items'
import { MILES } from './miles'
import { TUNING as T } from './tuning'
import type { Game, View } from './types'

/**
 * The boss of the day. His health is split into as many pieces as habits are wanted that day, and each of them breaks one, so a full day always fells him. He stands beside the waves:
 * he gives nothing and takes nothing, the habits are worth what they always were (waves.ts has the bosses that can win). Nothing of it is saved. Who he is follows from the date, what
 * is left of him from the habits, so every device says the same and a late tick still reaches the boss of its own day.
 */
export interface Foe { realm: number; name: string }
export interface DayBoss extends Foe { day: DateKey; of: number; left: number; /** Pieces that can still be broken: a habit that was to be left out and was not cannot. */ open: number }
/** What a blow does to him, as the stage shows it (ui/link.ts). */
export interface Blow { of: number; left: number; text: string; name: string; realm: number; last: boolean }

const DAY = 864e5
/** A different realm every day, and all 21 before one comes back. */
export function foeOf(g: Pick<Game, 'start'>, day: DateKey): Foe {
  const n = g.start ? Math.round((+toDate(day) - +toDate(g.start)) / DAY) : 0, i = (n % 21 + 21) % 21, realm = i % REALMS.length
  return { realm, name: REALMS[realm].bosses[Math.floor(i / REALMS.length)] }
}
const asked = (s: State, day: DateKey) => s.habits.filter(h => !h.archived && (h.created <= day || s.logs[day]?.[h.id] !== undefined) && wanted(s, h, day))
/** Null on a day that asks for nothing. */
export function dayBoss(s: State, day: DateKey): DayBoss | null {
  const l = asked(s, day); if (!s.game.start || !l.length) return null
  const left = l.filter(h => !isDone(s, h, day)); return { ...foeOf(s.game, day), day, of: l.length, left: left.length, open: left.filter(h => !slipped(s, h, day)).length }
}
/** What the habits that were just finished did to him, one after the other. Nothing for one that came on top when he lay there already. */
export function blows(s: State, day: DateKey, fresh: string[]): Map<string, Blow> {
  const b = dayBoss(s, day), out = new Map<string, Blow>(); if (!b) return out
  const l = asked(s, day), ids = fresh.filter(id => l.some(h => h.id === id && isDone(s, h, day))); let of = b.of, left = b.left
  // One that nobody had asked for any more brings its own piece along.
  const extra = ids.filter(id => { const h = s.habits.find(h => h.id === id)!; return !wanted({ ...s, logs: { ...s.logs, [day]: { ...s.logs[day], [id]: 0 } } }, h, day) }), real = ids.filter(id => !extra.includes(id))
  if (b.of > extra.length) of -= extra.length; else if (ids.length) real.push(...extra)
  left += real.length; for (const id of real) { left--; out.set(id, { of, left, text: `−${Math.round(100 / of)}%`, name: b.name, realm: b.realm, last: !left }) }
  return out
}
/** The next day that asks for something, within a week, and who waits there. */
export function nextBoss(s: State, day: DateKey): DayBoss | null {
  for (const d of range(addDays(day, 1), addDays(day, 7))) { const b = isGuarded(s, d) ? null : dayBoss(s, d); if (b) return b }
  return null
}
/** From this hour on tomorrow shows by itself, also when something of today is open. */
export const EVENING = 19
/** The one thing worth saying about that day: a streak that comes to a round number, something that is about to open, a chest that is nearly full, or else how many habits it takes. */
export type Waits = { what: 'streak'; n: number; id: string } | { what: 'opens'; name: string; wave: number } | { what: 'chest'; p: number } | { what: 'habits'; n: number }
export function waits(s: State, v: Pick<View, 'ahead' | 'wave' | 'toChest'>, next: DayBoss, day: DateKey): Waits {
  const near = next.day === addDays(day, 1) ? asked(s, next.day).map(h => ({ id: h.id, k: streak(s, h, day) })).filter(x => x.k.unit === 'day' && isDone(s, s.habits.find(h => h.id === x.id)!, day) && MILES.includes(x.k.current + 1)).sort((a, b) => b.k.current - a.k.current)[0] : undefined
  if (near) return { what: 'streak', n: near.k.current + 1, id: near.id }
  const opens = v.ahead[0]; if (opens && opens.wave - v.wave <= 25) return { what: 'opens', name: opens.name, wave: opens.wave }
  const full = 1 - v.toChest / T.effortPerChest; return full >= .5 ? { what: 'chest', p: full } : { what: 'habits', n: next.of }
}
