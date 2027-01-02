import type { DateKey, State } from './types'
import { addDays, range, weekStart } from './dates'
import { monthEnd } from './rhythm'
import { isDone } from './streaks'
import type { Game, Month, View } from '../game/rules/types'
import { isThree, lastMonth, monthOf, nextMonth, THREE, threeOf, threeOn } from '../game/rules/days'
import { TUNING } from '../game/rules/tuning'
import { lookOf } from '../game/rules/wardrobe'

/**
 * The chronicle, asked for by the owner on 2 Jan 2027: one page for each month that is over, kept for good. Habits come first, then what the hero became with them.
 * It only tells what was done, never what was missed, and a month with nothing in it has no page. Saved are plain facts on the hero (`months`), because logs can be changed later and the
 * look of the hero is known only while the month ends. Habits stand in it by their id, so no name leaves the habit itself.
 */
export const FRESH = 7 // days in which a page still takes in what comes late, such as steps from a phone that was off

const monthly = (at: number) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
/** What a month held. With v also who the hero is now, for the month that runs or has just ended. */
export function pageOf(s: State, m: string, today: DateKey, v?: Pick<View, 'power' | 'level' | 'best' | 'realm'>): Month | null {
  const g = s.game, from = `${m}-01`, end = monthEnd(from), days = range(from, end < today ? end : today), top = new Map<string, number>(), weeks = new Map<DateKey, number>(); let n = 0, d = 0
  for (const k of days) {
    let here = 0; for (const h of s.habits) if (k >= h.created || s.logs[k]?.[h.id] !== undefined) if (isDone(s, h, k)) { here++; top.set(h.id, (top.get(h.id) ?? 0) + 1) }
    if (here) { n += here; d++; const w = weekStart(k); weeks.set(w, (weeks.get(w) ?? 0) + here) }
  }
  if (!n) return null
  const loot = Object.entries(g.loot).filter(([, l]) => monthly(l.at) === m), week = [...weeks].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0], pets = Object.entries(g.pets?.own ?? {}).filter(([, p]) => p && monthly(p.at) === m).map(([id]) => id)
  const three = days.some(k => isThree(k) && threeOn(g, k) && (g.days[k]?.e ?? 0) > 0) ? threeOf(m).id : undefined
  return {
    n, d, full: days.filter(k => (g.days[k]?.e ?? 0) >= TUNING.fullDay).length, week, top: [...top].sort((a, b) => b[1] - a[1]), boss: loot.filter(([id]) => /^b\d/.test(id)).length,
    items: loot.reduce((a, [, l]) => a + l.items.length, 0) + Object.values(g.finds ?? {}).filter(x => monthly(x) === m).length, power: Math.round(Math.max(v?.power ?? 0, ...days.map(k => g.days[k]?.p ?? 0))),
    ...(pets.length && { pets }), ...(three && { three }), ...(v && { level: v.level, wave: v.best, realm: v.realm, worn: lookOf(g), ...(g.race && { race: g.race }) })
  }
}
/** Every month since the hero began that is over. */
const over = (g: Game, today: DateKey) => { const l: string[] = []; if (g.start) for (let m = monthOf(g.start); m < monthOf(today); m = nextMonth(m)) l.push(m); return l }
/** Two readings of the same month: whichever knows more of its habits, with the look of the hero from the first that has one. */
export function joinMonth(a: Month, b: Month): Month { const [x, y] = b.n > a.n || b.n === a.n && JSON.stringify(b) > JSON.stringify(a) ? [b, a] : [a, b]; return { ...x, ...(!x.worn && y.worn && { level: y.level, wave: y.wave, realm: y.realm, worn: y.worn, race: y.race }), boss: Math.max(x.boss, y.boss), items: Math.max(x.items, y.items), power: Math.max(x.power, y.power) } }
export function joinMonths(a?: Game['months'], b?: Game['months']): Game['months'] { if (!a || !b) return a ?? b; const o = { ...b, ...a }; for (const m in a) if (b[m]) o[m] = joinMonth(a[m], b[m]); return o }

/** Writes down every month that is over and has no page yet, and looks at the last one again while it is fresh. Whoever was away longer than that is still who he was when it ended. The same hero comes back when there is nothing to write. */
export function keepMonths(s: State, today: DateKey, v: () => View): Game {
  const g = s.game, last = lastMonth(monthOf(today)), fresh = today < addDays(monthOf(today) + '-01', FRESH); let months = g.months
  for (const m of over(g, today)) {
    const had = months?.[m]; if (had && !(m === last && fresh)) continue
    const now = pageOf(s, m, today, m === last && (fresh || g.months) ? v() : undefined); if (!now) continue
    // What was ticked late counts, what was taken back or deleted since does not make the page poorer.
    if (!had) months = { ...months, [m]: now }; else if (now.n > had.n) months = { ...months, [m]: { ...joinMonth(now, had), n: now.n } }
  }
  return months === g.months ? g : { ...g, months }
}

/** The pages there are, oldest first, the running month last. */
export const pagesOf = (s: State, today: DateKey) => { const l = Object.keys(s.game.months ?? {}).sort(), m = monthOf(today); return s.game.start && !l.includes(m) ? [...l, m] : l }
/** Who he was before a month: as the page before shows him, or null for how he began. */
export const beforeOf = (g: Game, m: string): [string, Month] | null => { const l = Object.keys(g.months ?? {}).filter(k => k < m && g.months![k].worn).sort(), k = l[l.length - 1]; return k ? [k, g.months![k]] : null }

// ---- what was said about it, beside the other news of the game (g.news)
export const saidOf = (m: string) => `month-${m}`, saidThree = (m: string) => `three-${m}`
/** The page that was just finished and is still to be told of. An old one that is only written down now, after an update, is not news. */
export const newPage = (g: Game, today: DateKey) => { const m = lastMonth(monthOf(today)); return g.news && g.months?.[m] && !g.news[saidOf(m)] && today < addDays(monthOf(today) + '-01', FRESH * 2) ? m : null }
/** Whether its last page was never opened. */
export const unread = (g: Game) => { const l = Object.keys(g.months ?? {}).sort(), m = l[l.length - 1]; return !!m && g.news?.[saidOf(m)] === 1 }
/** The three days, on the first of them he is here for. */
export const newThree = (g: Game, today: DateKey) => { const t = threeOn(g, today), m = monthOf(today); return g.news && t && !g.news[saidThree(m)] ? t : null }
export const tell = (g: Game, id: string, n: 1 | 2): Game => g.news && (g.news[id] ?? 0) < n ? { ...g, news: { ...g.news, [id]: n } } : g
export const wasThree = (p: Month) => p.three && Object.hasOwn(THREE, p.three) ? THREE[p.three] : null

