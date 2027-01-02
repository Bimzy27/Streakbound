import type { DateKey, FoodEntry, Habit, State } from '../lib/types'
import { keepMonths } from '../lib/chronicle'
import { addDays, keyOf, midnight, range, weekday } from '../lib/dates'
import { blank } from '../lib/store'
import { change, on } from '../lib/streaks'
import { isGoal, spanOf } from '../lib/rhythm'
import { ascend, bank, become, begin, blankGame, delve, open, settle, view, wearBest } from '../game/rules/game'
import { isOpen, timeToGo, offers, vowsAtOnce } from '../game/rules/chapters'
import { gather } from '../game/rules/layers'
import { growAll } from '../game/rules/tree'
import { openAll, spend } from '../game/rules/lab'
import { mark } from '../game/rules/book'
import { seek } from '../game/rules/quests'
import { discover } from '../game/rules/pets'
import { buy, credit, dailyChests, lead, mend, rescue, tokensOf, useMend } from '../game/rules/purse'
import { TUNING } from '../game/rules/tuning'
import { ARTIFACTS, take } from '../game/rules/artifact'
import { GOALS, sign, unsigned } from '../game/rules/signature'
import { noteDeed } from '../game/rules/oath'
import { noteWeek } from '../game/rules/weekly'
import { deedsOn, streaksOf } from '../game/rules/signals'
import { dayLine, type DayLine } from '../game/rules/dayline'
import { type Bot, LAUNCH } from './people'

/**
 * How a bot lives and plays. What it does on a day follows from its id and the date alone, and everything it writes looks like what the app writes:
 * ticks, amounts, meals, workouts, steps and minutes in other apps. So playing in one go or in ten pieces ends in exactly the same place.
 */
const HOUR = 3600_000
/** Always the same number from 0 to 1 for the same words. */
export function luck(...words: (string | number)[]) { let h = 2166136261; for (const c of words.join('/')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const firstDay = (b: Bot) => addDays(LAUNCH, -b.before), nth = (b: Bot, d: DateKey) => d < firstDay(b) ? 0 : range(firstDay(b), d).length
export const habitsOf = (b: Bot): Habit[] => b.habits.map((t, i) => ({ ...t, id: `${b.id}-${i}`, color: i % 8 + 1, created: firstDay(b) }))
/** A new account, set up but without a day played. */
export const newBot = (b: Bot): State => ({ ...blank(), onboarded: true, habits: habitsOf(b), game: become(blankGame(), b.race, 0, b.as) })

const life = (b: Bot, d: DateKey) => b.life ? Math.max(0, b.life(nth(b, d))) : 1
/** The chance that this habit gets done on a day. Now and then a whole day goes wrong, as it does for people. */
function chance(b: Bot, d: DateKey) {
  if (b.keep >= 1) return life(b, d); const bad = luck(b.id, d, 'mood') < .08 ? .35 : 1.03
  return Math.min(.99, b.keep * life(b, d) * (weekday(d) > 4 ? b.weekend ?? 1 : 1) * bad)
}
/** Whether a habit gets done that day. Goals of so many times are planned for the week or the month as a whole. */
function does(b: Bot, h: Habit, d: DateKey) {
  if (!life(b, d)) return false
  if (!isGoal(h.schedule)) return luck(b.id, d, h.id) < chance(b, d)
  const days = range(...spanOf(h.schedule, d)).sort((x, y) => luck(b.id, x, h.id, 'week') - luck(b.id, y, h.id, 'week')).slice(0, h.schedule.times)
  return days.includes(d) && luck(b.id, d, h.id) < chance(b, d)
}
/** The moments the app is opened on a day. */
export function visits(b: Bot, d: DateKey): number[] {
  if (!life(b, d)) return []
  return b.hours.map((h, i) => midnight(d).getTime() + Math.round((h + luck(b.id, d, i, 'when') * .8) * HOUR)).filter((_, i) => i === b.hours.length - 1 || luck(b.id, d, i, 'skips') < .9)
}
const MEALS: [string, FoodEntry['meal'], number][] = [['Oats with fruit', 'Breakfast', 380], ['Chicken and rice', 'Lunch', 620], ['Pasta', 'Dinner', 710], ['Yoghurt', 'Snacks', 150], ['Soup and bread', 'Dinner', 480], ['Eggs on toast', 'Breakfast', 420]]

/** Writes down what is known of a day by now: ticks as they are made, and what the phone counted by itself. */
function live(b: Bot, s: State, d: DateKey, now: number): State {
  const n: State = { ...s, logs: { ...s.logs }, daily: { ...s.daily }, appUsage: { ...s.appUsage } }, open = midnight(d).getTime(), over = now >= midnight(addDays(d, 1)).getTime()
  for (const x of n.habits) {
    if (d < x.created) continue
    const h = on(x, d), did = does(b, h, d), at = open + (Math.min(b.hours.at(-1)!, b.hours[Math.floor(luck(b.id, d, h.id, 'at') * b.hours.length)]) - .2) * HOUR, src = h.source
    if (src.kind === 'steps') {
      // The phone counts all day, whether the goal is reached or not. Nobody walks exactly 8,000.
      const all = Math.round(did ? h.target * (1 + luck(b.id, d, 'steps') * .6) : h.target * (.2 + luck(b.id, d, 'steps') * .7)), part = over ? 1 : Math.min(1, Math.max(0, ((now - open) / HOUR - 6) / (b.hours.at(-1)! - 6))), steps = Math.floor(all * part)
      if (steps > (n.daily[d]?.steps ?? 0)) n.daily[d] = { ...n.daily[d], steps }
      continue
    }
    // What is left out is only known in the evening, and a day with a slip is written down as one.
    if (h.avoid) { const v = did ? h.target : 0; if (now >= open + b.hours.at(-1)! * HOUR && life(b, d) && n.logs[d]?.[h.id] !== v) n.logs[d] = { ...n.logs[d], [h.id]: v }; continue }
    const late = src.kind === 'manual' && luck(b.id, d, h.id, 'late') < (b.late ?? 0) && nth(b, d) > 1, known = late ? midnight(addDays(d, 1)).getTime() : at
    if (now < known) continue
    if (src.kind === 'app') { const min = did ? src.minMinutes + Math.floor(luck(b.id, d, 'min') * 15) : luck(b.id, d, 'peek') < .2 && life(b, d) ? src.minMinutes - 1 : 0; if (min > (n.appUsage[src.packageName]?.[d] ?? 0)) n.appUsage[src.packageName] = { ...n.appUsage[src.packageName], [d]: min }; continue }
    if (src.kind === 'workout') { const id = `${h.id}-${d}`; if (did && !n.workouts.some(w => w.id === id)) n.workouts = [...n.workouts, { id, date: d, type: src.group === 'cardio' ? 'running' : 'strengthTraining', group: src.group, label: src.group === 'cardio' ? 'Run' : 'Weights', minutes: 25 + Math.floor(luck(id) * 40), kcal: 200 + Math.floor(luck(id, 'k') * 200), from: 'health' }]; continue }
    if (src.kind === 'food') {
      const count = did ? 1 + Math.floor(luck(b.id, d, 'meals') * 3) : 0
      for (let i = 0; i < count; i++) { const id = `${h.id}-${d}-${i}`; if (n.foods.some(f => f.id === id)) continue; const [name, meal, kcal] = MEALS[Math.floor(luck(id) * MEALS.length)]; n.foods = [...n.foods, { id, date: d, meal, via: 'text', name, grams: 300, kcal, protein: Math.round(kcal * .06), carbs: Math.round(kcal * .12), fat: Math.round(kcal * .03) }] }
      continue
    }
    // Ticked by hand. A counter that is not finished shows how far it got.
    const v = did ? h.target : h.target > 1 && life(b, d) ? Math.floor(h.target * luck(b.id, d, h.id, 'some') * .9) : 0
    if (v && n.logs[d]?.[h.id] !== v) n.logs[d] = { ...n.logs[d], [h.id]: v }
  }
  return n
}

/** Changes habits the way a person does in the editor. Only on the day itself, so playing on later never does it twice. */
function edit(b: Bot, s: State, d: DateKey): State {
  for (const { on: n, i, to } of b.edits ?? []) {
    const id = `${b.id}-${i}`, h = s.habits.find(x => x.id === id); if (nth(b, d) !== n) continue
    if (!to) s = { ...s, habits: s.habits.filter(x => x !== h), logs: Object.fromEntries(Object.entries(s.logs).map(([k, { [id]: _, ...l }]) => [k, l])) }
    else if (h || 'name' in to) s = change(s, h ? { ...h, ...to } : { ...to as Bot['habits'][number], id, color: i % 8 + 1, created: d }, d)
  }
  return s
}

/** Opens the app once: habits first, then chests, gear and everything there is to spend on. */
function visit(b: Bot, s: State, now: number): State {
  const day = keyOf(new Date(now)), first = firstDay(b), from = addDays(day, -6); s = edit(b, s, day)
  for (const d of range(from > first ? from : first, day)) s = live(b, s, d, now)
  let g = settle(begin(bank(s.game, now).game, day, now), d => deedsOn(s, d), day, now)
  g = credit({ ...s, game: g }, day, now); g = noteDeed(mark(gather(seek(gather(discover(gather(g, day), () => streaksOf(s, day), now), day), () => streaksOf(s, day), now), day)))
  if (b.opens !== 'never') { g = openAll(g, streaksOf(s, day), day, now); for (const r of dailyChests(g, d => deedsOn(s, d), day)) g = open(g, r, now) }
  // The store: a streak that broke is saved while there are shields for it, and gems buy the next one.
  const lost = rescue({ ...s, game: g }, day); if (lost) { const m = mend({ ...s, game: g }, lost, day); if (m) g = useMend(g, m) } if (TUNING.shop && b.spends !== 'never' && !tokensOf(g, 'shield')) g = buy(g, 'shield', `${b.id}-${now}`, now)
  if (b.spends !== 'never') g = delve(g, lead({ ...s, game: g }, day), day, now)
  if (isOpen(g, 'artifact') && !g.artifact && b.spends !== 'never') g = take(gather(g, day), b.artifact ?? ARTIFACTS[Math.floor(luck(b.id, 'artifact') * 3)].id, now)
  // Each goes for something of its own, so every signature move gets played.
  if (b.spends !== 'gear' && b.spends !== 'never') { const { level } = gather(g, day); for (const x of unsigned(g, level)) g = sign(g, `${x.id}-${GOALS[Math.floor(luck(b.id, x.id, 'sign') * 3)]}`, level, day) }
  if (b.spends === 'gear') g = wearBest(g, day); else if (b.spends !== 'never') g = spend(g, day, now)
  if (b.climbs) {
    const v = view(g, [], day); g = growAll(g)
    // A different vow each time, so every one of them gets played.
    if (timeToGo(g, v.told) && v.ascend) { const l = offers(g, g.climb + 1).map(x => x.id), n = Math.floor(luck(b.id, g.climb, 'vow') * l.length); g = growAll(ascend(g, day, b.vows ?? [...l.slice(n), ...l.slice(0, n)].slice(0, vowsAtOnce(g)))) }
  }
  return { ...s, game: { ...noteWeek(keepMonths({ ...s, game: g }, day, () => view(g, streaksOf(s, day), day)), day), acted: now } }
}
/** Plays everything that has happened since the last visit. Returns a line for each day with a visit. */
export function catchUp(b: Bot, s: State, now: number, app = ''): { s: State; lines: DayLine[]; visits: number } {
  const last = s.game.acted, today = keyOf(new Date(now)), lines = new Map<DateKey, DayLine>(); let count = 0
  for (const d of range(last ? keyOf(new Date(last)) : firstDay(b), today)) for (const t of visits(b, d)) if (t > last && t <= now) { s = visit(b, s, t); count++; const l = dayLine(s, d, t, app, 'bot'); if (l) lines.set(d, l) }
  return { s, lines: [...lines.values()], visits: count }
}
