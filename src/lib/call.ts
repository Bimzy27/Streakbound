import type { State } from './types'
import { addDays, today } from './dates'
import { isGuarded } from './streaks'
import { momentOf } from './when'
import { deedsOn } from '../game/rules/signals'
import { dayBoss, type DayBoss } from '../game/rules/dayboss'
import { isCalm } from './extras'
import { tr } from './words'

/**
 * The one call in the evening, for the whole day and only when something of it is still open. Off until somebody says yes (`settings.call`), and never more than one a day, so nobody
 * switches the channel off. It is booked ahead from the last time the app was open: every evening of the first week, then three more, and then it is quiet. It never speaks of guilt.
 */
export const DAYS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 14, 21], FROM = 80_000, DEFAULT = '20:00', NEAR = 60 * 60_000
/** The boss it speaks of is the one of that day (rules/dayboss.ts), and how many habits he still stands for. Somebody who chose the calm view never hears of him. */
const text = (i: number, { name: foe, left: n, open }: DayBoss) => ({ title: [tr('{foe} is waiting', { foe }), tr('Still time today'), tr('Ready for {foe}?', { foe }), tr('A little push is enough')][i % 4], body: open < n ? tr('Every finished habit leaves its mark on {foe}.', { foe }) : [tr('{n} habit and {foe} falls.|{n} habits and {foe} falls.', { n, foe }), tr('{foe} can take {n} more habit.|{foe} can take {n} more habits.', { n, foe }), tr('{n} habit and {foe} falls.|{n} habits and {foe} falls.', { n, foe }), tr('Even the smallest habit of today counts.')][i % 4] })
const plain = (i: number, open: number) => ({ title: [tr('Still time today'), tr('A little push is enough')][i % 2], body: i % 2 ? tr('Even the smallest habit of today counts.') : tr('{n} habit is still open.|{n} habits are still open.', { n: open }) })
const quiet = (i: number) => [{ title: tr('Your habits are still here'), body: tr('Nothing you earned is lost.') }, { title: tr('A little push is enough'), body: tr('Pick it up again whenever it suits you.') }, { title: tr('Here when you are'), body: tr('This was the last reminder. Everything stays as you left it.') }][i]
const away = (i: number, foe: string) => [{ title: tr('Your hero fought on'), body: tr('Come and see how far. Nothing you earned is lost.') }, { title: tr('{foe} is still there', { foe }), body: tr('Pick it up again whenever it suits you.') }, { title: tr('Your hero is here when you are'), body: tr('This was the last reminder. Everything stays as you left it.') }][i]
/** Something of this day asks to be done, and nothing else rings for it within the hour. */
function open(s: State, day: string, at: Date) {
  const left = new Set(deedsOn(s, day).filter(d => d.part < 1 && !d.free && !d.skip && !d.slip).map(d => d.id)); if (!left.size || isGuarded(s, day)) return false
  return !s.habits.some(h => left.has(h.id) && h.reminder && Math.abs(+momentOf(day, h.reminder) - +at) < NEAR)
}
export function calls(s: State, now: number): { id: number; title: string; body: string; at: Date }[] {
  const time = s.settings.call; if (!time || !s.game.start) return []
  const calm = isCalm(s), turn = Object.keys(s.game.days).length // so that the same evening keeps its words however often it is booked
  return DAYS.flatMap((n, i) => {
    // The later ones look for a day that asks for something.
    for (let d = n; d <= (n > 7 ? n + 3 : n); d++) { const day = addDays(today(), d), at = momentOf(day, time); const foe = dayBoss(s, day); if (foe && +at > now && open(s, day, at)) return [{ id: FROM + i, at, ...(calm ? n > 7 ? quiet(i - 8) : plain(turn + n, foe.open) : n > 7 ? away(i - 8, foe.name) : text(turn + n, foe)) }] }
    return []
  })
}
