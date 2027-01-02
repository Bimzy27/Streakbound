import type { DateKey, Habit, State } from '../lib/types'
import { addDays, keyOf } from '../lib/dates'
import { isDone, on, slipped, stepOf, streak, valueOn, wanted } from '../lib/streaks'
import { bank, seen, view } from '../game/rules/game'
import { streaksOf } from '../game/rules/signals'
import { isCalm, tracks } from '../lib/extras'
import { dayBoss, nextBoss } from '../game/rules/dayboss'
import { timed } from '../lib/timer'
import { locale, tr } from '../lib/words'

/** What a tap on a habit does: count it on the spot, start its app, or open the right screen. */
export type Act = 'tick' | 'add' | 'launch' | 'food' | 'workout' | 'home'
export interface WidgetHabit { id: string; name: string; icon: string; color: number; v: number; goal: number; step: number; act: Act; to: string }
/** The outlook for the widget. It runs without the app, so it holds the next days as they will be if nothing is done. */
/** diary: whether the person logs food, or the plate for it stays away. */
export interface Snapshot { diary: boolean; level: number; dark: number; ai: boolean; chests: number; waves: [at: number, wave: number, part: number][]; days: { d: DateKey; streak: number; habits: WidgetHabit[]; /** the boss of that day, and who comes after him */ foe: string; next: string }[]; words: Record<'lang' | 'wave' | 'level' | 'streak' | 'chests' | 'food' | 'photo' | 'voice' | 'more' | 'done' | 'yet' | 'of' | 'foe' | 'next', string> & { stored: string[] } }
/** A tap on the widget: a finished habit, or one step of one that is counted. */
export interface Tap { n: string; id: string; d: DateKey; add?: number }

const COLORS = [0xff2f86ff, 0xfff2682a, 0xff00ad8a, 0xffd48c00, 0xfff0559b, 0xff22ad38, 0xff9a7dff, 0xfff2565c] // --s-1..8 in the dark theme
const DAYS = 8, EVERY = 15 * 60_000

/** Other apps only tick a habit when Streakbound can see them, so without that a tap is a plain tick. */
function actOf(h: Habit, seen: (pkg: string) => boolean): [Act, string] {
  // Whether somebody held out is asked in the evening, in the app.
  if (h.avoid) return ['home', '']
  switch (h.source.kind) {
    case 'app': if (h.source.watch) break; return seen(h.source.packageName) ? ['launch', h.source.packageName] : [h.target > 1 ? 'add' : 'tick', '']
    case 'food': return ['food', '']
    case 'workout': return ['workout', '']
    case 'steps': return ['home', '']
  }
  // A timer is started in the app, where it can be seen running.
  return [timed(h) ? 'home' : h.target > 1 ? 'add' : 'tick', '']
}

export function snapshot(s: State, now: number, o: { ai: boolean; dark: number; seen: (pkg: string) => boolean }): Snapshot {
  const calm = isCalm(s), today = keyOf(new Date(now)), all = s.habits.filter(h => !h.archived), v = view(bank(s.game, now).game, streaksOf(s), today)
  // The fight goes on for as long as he is paid for being away, then he waits.
  const waves: Snapshot['waves'] = []
  for (let g = s.game, t = now, end = now + v.away * 3600_000; t <= end; t += EVERY) {
    g = bank(g, t).game; const last = waves[waves.length - 1], at = seen(g, keyOf(new Date(t))), part = Math.round(at.part * 100) / 100
    if (!last || last[1] !== at.wave || last[2] !== part) waves.push([t, at.wave, part])
    if (!s.game.start) break
  }
  const days = Array.from({ length: DAYS }, (_, i) => {
    const d = addDays(today, i)
    // A weekly habit that has reached its goal can rest, and one that is not due does not need a button.
    const due = all.filter(h => wanted(s, h, d) && !slipped(s, h, d))
    // Always in the person's own order. A button that moves after a tap gets the next tap wrong.
    const habits = due.map((h): WidgetHabit => { const [act, to] = actOf(h, o.seen); return { id: h.id, name: h.name, icon: h.icon, color: COLORS[(h.color - 1) % 8], v: h.timer ? Math.floor(valueOn(s, h, d)) : valueOn(s, h, d), goal: h.target, step: stepOf(h), act, to } })
    return { d, streak: Math.max(0, ...all.map(h => streak(s, h, d)).filter(k => k.unit === 'day').map(k => k.current)), habits, foe: calm ? '' : dayBoss(s, d)?.name ?? '', next: calm ? '' : nextBoss(s, d)?.name ?? '' }
  })
  // Android has no words of its own for these, so they come along in the language of the app. `stored` has one sentence for each number of taps.
  const words: Snapshot['words'] = {
    lang: locale ?? 'en', wave: tr('Wave {n}'), level: tr('Level {n}'), streak: `${tr('Streak')} {n}`, chests: v.rewards.length ? tr('{n} chest to open|{n} chests to open', { n: v.rewards.length }) : '',
    stored: Array.from({ length: Math.min(40, Math.max(0, ...days.map(d => d.habits.length))) }, (_, i) => tr('Tap to unleash {n} habit|Tap to unleash {n} habits', { n: i + 1 })),
    food: tr('Log food'), photo: tr('Log food with a photo'), voice: tr('Log food by voice'), more: tr('More habits'), done: tr('Done'), yet: tr('Not done yet'), of: tr('{n} of {max}'), foe: tr('Boss of the day: {foe}'), next: tr('Next up: {foe}')
  }
  return { diary: tracks(s, 'food'), level: v.level, dark: o.dark, ai: o.ai, chests: v.rewards.length, waves, days, words }
}

/** Whether the widget needs a new outlook. The old one runs on by itself, so it only grows old when something else happened than it foretold, or after half an hour. */
export function outdated(old: Snapshot, at: number, now: Snapshot, t: number): boolean {
  const { waves: before, ...a } = old, { waves, ...b } = now
  return t < at || t - at > 30 * 60_000 || JSON.stringify(a) !== JSON.stringify(b) || before.findLast(w => w[0] <= t)?.[1] !== waves[0]?.[1]
}

/** Writes the taps into the log, on the day they were made. What another device already finished stays as it is. */
export function applyTaps(s: State, taps: Tap[]): State {
  let logs = s.logs
  for (const t of taps) {
    const h = s.habits.find(x => x.id === t.id), at = { ...s, logs }
    if (!h || h.archived || isDone(at, h, t.d)) continue
    const goal = on(h, t.d).target, n = t.add ? Math.min(goal, valueOn(at, h, t.d) + t.add) : goal
    logs = { ...logs, [t.d]: { ...logs[t.d], [h.id]: n } }
  }
  return logs === s.logs ? s : { ...s, logs }
}
