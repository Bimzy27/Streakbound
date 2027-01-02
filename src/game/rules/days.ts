import type { DateKey } from '../../lib/types'
import { addDays, weekday } from '../../lib/dates'
import type { Game } from './types'
import type { By, StanceId } from './stances'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * Three days a month on which the fight goes differently, asked for by the owner on 2 Jan 2027. Friday to Sunday, in the middle of the month, the same for everybody and known from the date alone: no server, nothing to sign up for.
 * It asks for no habit more than any other day, brings nothing that cannot be had on other days too, and whoever was away is never told that they missed it.
 * Nobody hears of it before the first boss has fallen for good: until then everything is new anyway.
 */
export interface Three { id: string; name: string; says: string; icon: string; only?: StanceId }
const D = T.days
/** In the order of the months. Ids are saved in the chronicle, so add new ones to the end. Seven and twelve have nothing in common, so each comes in another month every year. */
export const THREES: Three[] = [
  { id: 'gold', name: tr('Days of Gold'), says: tr('Waves pay twice the gold, and bosses are tougher.'), icon: 'relic-coin' },
  { id: 'magic', name: tr('Days of Magic'), says: tr('Every enemy is weak to magic.'), icon: 'stance-magic', only: 'magic' },
  { id: 'wounds', name: tr('Days of Blades'), says: tr('Your habits wound bosses twice as deep.'), icon: 'relic-horn' },
  { id: 'ranged', name: tr('Days of Arrows'), says: tr('Every enemy is weak to ranged weapons.'), icon: 'stance-ranged', only: 'ranged' },
  { id: 'goods', name: tr('Days of Plenty'), says: tr('Your habits bring twice the ore, timber and fish.'), icon: 'mat-wood' },
  { id: 'melee', name: tr('Days of Steel'), says: tr('Every enemy is weak to melee weapons.'), icon: 'stance-melee', only: 'melee' },
  { id: 'spoils', name: tr('Days of the Hunt'), says: tr('Your habits bring twice the spoils.'), icon: 'layer-hunt' }
]
export const THREE = Object.fromEntries(THREES.map(x => [x.id, x])) as Record<string, Three>
/** '2027-01' */
export const monthOf = (d: DateKey) => d.slice(0, 7)
export const nextMonth = (m: string) => monthOf(addDays(m + '-28', 5)), lastMonth = (m: string) => monthOf(addDays(m + '-01', -1))
const count = (m: string) => +m.slice(0, 4) * 12 + +m.slice(5) - 1, FIRST = count('2027-01')
export const threeOf = (m: string): Three => THREES[((count(m) - FIRST) % THREES.length + THREES.length) % THREES.length]
/** The first of the three: the first Friday from the 12th on. */
export const fridayOf = (m: string): DateKey => { const d = `${m}-12`; return addDays(d, (11 - weekday(d)) % 7) }
export const isThree = (d: DateKey) => { const f = fridayOf(monthOf(d)); return d >= f && d <= addDays(f, 2) }
const knows = (g: Pick<Game, 'run' | 'tops'>) => Math.max(g.run.wave, ...g.tops) > T.wave.perFall
/** What is on today, if anything. */
export const threeOn = (g: Pick<Game, 'run' | 'tops'>, d: DateKey): Three | null => isThree(d) && knows(g) ? threeOf(monthOf(d)) : null
/** The one that is on or comes next, and in how many days: 0 while it is on. left: days that are left of it, today included. */
export function threeAhead(g: Pick<Game, 'run' | 'tops'>, d: DateKey): { three: Three; from: DateKey; wait: number; left: number } | null {
  if (!knows(g)) return null; let m = monthOf(d); if (d > addDays(fridayOf(m), 2)) m = nextMonth(m); const from = fridayOf(m), gap = (a: DateKey, b: DateKey) => Math.round((Date.parse(b) - Date.parse(a)) / 86400e3), wait = Math.max(0, gap(d, from))
  return { three: threeOf(m), from, wait, left: wait ? 3 : 3 - gap(from, d) }
}
/** His strength on such a day: where everybody is weak to one weapon, only that one counts. */
export const armed = <X extends By>(m: X, on: Three | null): By => on?.only && typeof m !== 'number' ? m[on.only] : m
/** How much more of something today's habits bring, 1 for as much again. */
export const extra = (g: Pick<Game, 'run' | 'tops'>, d: DateKey, id: 'wounds' | 'goods' | 'spoils') => threeOn(g, d)?.id === id ? 1 : 0
export const toughOn = (on: Three | null) => on?.id === 'gold' ? D.tough : 1, goldOn = (on: Three | null) => on?.id === 'gold' ? D.gold : 1
