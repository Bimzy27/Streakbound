import type { DateKey, State } from '../lib/types'
import type { DayLine } from '../game/rules/dayline'
import { ranksOf } from '../game/rules/spoils'
import { addDays, keyOf, midnight, range } from '../lib/dates'
import { bookOf } from '../game/rules/book'
import { collected } from '../game/rules/wardrobe'
import { teaches, TRACKS } from '../game/rules/drills'
import { builtOf, partsOf } from '../game/rules/keep'
import { view } from '../game/rules/game'
import { ownedItems } from '../game/rules/gear'
import { hasTwist, LAP, lapAt } from '../game/rules/laps'
import { mustHave } from '../game/rules/waves'
import { TUNING as T } from '../game/rules/tuning'
import { type Bot, LAUNCH } from './people'
import { catchUp, newBot } from './play'
import { type Check, keptOf, type Played } from './report'

/**
 * How the game should feel to a regular player, and which bots are outside of that. The report in report.ts compares bots with each other; this looks
 * at each one alone, on every day. The page Bots of the owner's Hub shows it, from data.json on the branch `bots`.
 *
 * A regular player keeps between half and nearly all of a few habits, opens the chests and spends what they get. There are hardly any real players
 * yet, so the ranges below are what the game was designed for and judgement, not measurement. Each says why, and the page shows that. They are not
 * taken from what the bots reach: when a number in the game changes, a bot can leave its range, and that is the point.
 */
type Edge = [low: number, high: number]
/** The range on some days, and a straight line between them. */
const LEVEL: [day: number, ...Edge][] = [[1, 1, 3], [3, 2, 5], [7, 5, 9], [14, 8, 13], [21, 11, 18], [30, 13, 23], [45, 18, 30], [60, 22, 37], [90, 28, 48], [180, 42, 75]]
const WAVE: [day: number, ...Edge][] = [[1, 70, 130], [3, 100, 160], [7, 140, 270], [14, 250, 700], [21, 480, 1150], [30, 640, 1500], [45, 930, 1950], [60, 1150, 2400], [90, 1550, 3100], [180, 2400, 5000]]
/** The first and the last day on which a regular player should get each outfit name. */
const RANK: Edge[] = [[1, 1], [1, 8], [4, 16], [9, 26], [16, 40], [22, 65]]
const between = (l: [number, ...Edge][], n: number, i: 1 | 2) => { const k = l.findIndex(x => x[0] >= n); if (k < 0) return l.at(-1)![i]; if (!k) return l[0][i]; const a = l[k - 1], b = l[k]; return a[i] + (b[i] - a[i]) * (n - a[0]) / (b[0] - a[0]) }
/** The first day on which an edge of the wave range gets as far as this wave. */
const dayOf = (wave: number, i: 1 | 2) => { for (let n = 1; n <= 180; n++) if (between(WAVE, n, i) >= wave) return n; return 180 }

export const MEASURES = {
  level: { name: 'Level', why: 'Only habits raise it. A new level every day or two in the first two weeks and about every three days after that. The low edge is somebody who keeps half of a few habits, the high edge somebody who misses nothing.' },
  wave: { name: 'Best wave', why: 'Set by what opens on the way: the last profession at wave ' + T.opens.fish + ' should come between day 12 and 24. Half the habits should still get half to nine tenths as far as all of them.' },
  power: { name: 'Power', why: 'What the bosses at the low and the high edge of the wave range ask for. Below that he stands still at bosses, above it nothing holds him up.' },
  rank: { name: 'Outfit', why: 'Legend is meant to take about a month: day 22 at the earliest, day 65 for somebody who keeps half. The names before it are spread over the way there.' }
} as const
/** What a day feels like, next to how far he is. */
const FEEL = [
  { name: 'Something new', why: 'A level, a better outfit, another climb or a system that opens: at most 3 days without in the first two weeks, 5 after that. Longer than that and there is no reason to look.' },
  { name: 'Stuck at a boss', why: 'Five days at the same one at most, as in the daily report. A boss should be an obstacle, not a wall.' },
  { name: 'New gear', why: 'One find every three days to 2.5 a day, so each is a joy and sorting them no chore.' },
  { name: 'Systems', why: 'Each has the days on which it should open, worked out from the wave range. Too soon is too much at once, too late is nothing to look forward to.' }
]
export type Measure = keyof typeof MEASURES
export function rangeOf(m: Measure, n: number): Edge {
  if (m === 'level') return [Math.floor(between(LEVEL, n, 1)), Math.ceil(between(LEVEL, n, 2))]
  if (m === 'rank') return [RANK.findLastIndex(r => r[1] <= n), RANK.findLastIndex(r => r[0] <= n)]
  const w: Edge = [Math.floor(between(WAVE, n, 1)), Math.ceil(between(WAVE, n, 2))]
  // Asked by the next boss. Between two of them nobody needs that much yet, so the edges give some room.
  // The realms of later laps where bosses are tougher (laps.ts) are an exception nobody is measured by.
  const boss = (x: number) => { const at = Math.ceil(x / T.wave.perBoss) * T.wave.perBoss; return mustHave(at, 0) / (hasTwist(at, 'giants') ? T.laps.tough : 1) ** (1 / T.wave.steep) }; return m === 'wave' ? w : [boss(w[0]) / 3, boss(w[1]) * 3]
}

/** The progression systems: when they should turn up for a regular player, and one number for how far somebody is in each. */
interface System { id: string; name: string; layer?: string; unit: string; opens: Edge; at: (s: State, day: DateKey, v: ReturnType<typeof view>) => number | null }
/** What is there from the start may take until the third day to be found. */
const SOON = 3
const byWave = (w: number): Edge => [dayOf(w, 2), Math.max(SOON, dayOf(w, 1))]
const sum = (l: Record<string, number> | undefined) => Object.values(l ?? {}).reduce((a, b) => a + b, 0)
const trade = (id: string) => (_: State, __: DateKey, v: ReturnType<typeof view>) => { const t = v.trades.find(x => x.id === id); return t?.open ? t.level : null }
export const SYSTEMS: System[] = [
  { id: 'gear', name: 'Gear', layer: 'gear', unit: 'items found', opens: [1, SOON], at: s => ownedItems(s.game).size },
  { id: 'train', name: 'Trainer', layer: 'train', unit: 'drills open', opens: [1, SOON], at: s => TRACKS.filter(t => teaches(s.game, t)).length },
  { id: 'talents', name: 'Talents', layer: 'talents', unit: 'points spent', opens: [1, 5], at: (s, _, v) => sum(s.game.talents) + v.points ? sum(s.game.talents) : null },
  { id: 'sign', name: 'Signature moves', unit: 'chosen', opens: [2, 14], at: s => s.game.sign ? Object.keys(s.game.sign).length : null },
  { id: 'spells', name: 'Spells', layer: 'spells', unit: 'known', opens: byWave(T.opens.spells), at: (s, _, v) => v.best >= T.opens.spells ? v.spells.filter(x => x.known).length : null },
  { id: 'feathers', name: 'Ascension', layer: 'feathers', unit: 'times ascended', opens: byWave(T.opens.feathers), at: (s, _, v) => v.best >= T.opens.feathers ? s.game.climb : null },
  { id: 'relics', name: 'Relics', layer: 'relics', unit: 'relics', opens: byWave(T.opens.relics), at: (_, __, v) => v.best >= T.opens.relics ? sum(v.relics) : null },
  { id: 'weekly', name: 'Weekly challenge', unit: 'sigils won', opens: byWave(T.opens.weekly), at: s => s.game.weekly ? Object.values(s.game.weekly.won).reduce((a, l) => a + l.length, 0) : null },
  { id: 'dungeons', name: 'Dungeons', unit: 'runs', opens: byWave(T.opens.dungeons), at: s => s.game.delve?.spent ?? null },
  { id: 'pets', name: 'Pets', unit: 'found', opens: [2, 14], at: s => Object.keys(s.game.pets?.own ?? {}).length || null },
  { id: 'hunt', name: 'Bestiary', unit: 'ranks', opens: byWave(T.opens.hunt), at: s => s.game.hunt ? ranksOf(s.game) : null },
  { id: 'mine', name: 'Mining', layer: 'mine', unit: 'level', opens: byWave(T.opens.mine), at: trade('mine') },
  { id: 'study', name: 'Workshop', layer: 'study', unit: 'upgrades', opens: byWave(T.opens.study), at: (s, _, v) => v.best >= T.opens.study ? sum(s.game.study) : null },
  { id: 'wood', name: 'Woodcutting', layer: 'wood', unit: 'level', opens: byWave(T.opens.wood), at: trade('wood') },
  { id: 'fish', name: 'Fishing', layer: 'fish', unit: 'level', opens: byWave(T.opens.fish), at: trade('fish') },
  { id: 'book', name: 'Book of Deeds', layer: 'book', unit: '% filled', opens: [3, 21], at: (s, _, v) => { const b = bookOf(s.game, v); return s.game.deeds ? Math.floor(b.n / b.of * 100) : null } },
  { id: 'wardrobe', name: 'Wardrobe', layer: 'wardrobe', unit: '% found', opens: [3, 21], at: (s, _, v) => { const { n, of } = collected(s.game, v.owned); return s.game.looks?.mark ? Math.floor(n / of * 100) : null } },
  { id: 'keep', name: 'Stronghold', unit: 'parts built', opens: byWave(T.opens.keep), at: (s, _, v) => v.best >= T.opens.keep ? partsOf(s.game) + builtOf(s.game, 'beacon') : null },
  { id: 'march', name: 'The Long March', unit: 'fortresses', opens: byWave(T.opens.march), at: s => s.game.march ? s.game.march.won?.length ?? 0 : null },
  { id: 'oath', name: 'Oath Weapon', unit: 'steps forged', opens: byWave(T.opens.oath), at: s => s.game.oath ? Object.keys(s.game.oath.done).length * 6 + (s.game.oath.kind ? s.game.oath.step : 0) : null },
  { id: 'artifact', name: 'Artifact weapon', layer: 'artifact', unit: 'level', opens: byWave(T.opens.artifact), at: (_, __, v) => v.artifact?.level ?? null },
  { id: 'chronicle', name: 'Chronicle', unit: 'pages', opens: [2, 33], at: s => s.game.months ? Object.keys(s.game.months).length : null },
  { id: 'laps', name: 'Later laps', unit: 'laps begun', opens: byWave(LAP + 1), at: (_, __, v) => v.best > LAP ? lapAt(v.best) : null },
  { id: 'rivals', name: 'Rivals', unit: 'duels won', opens: byWave(T.opens.rivals), at: s => s.game.rivals ? s.game.rivals.beat * T.rivals.wins + s.game.rivals.wins : null }
]

/** A bot played from its first day by the rules of today, and how far it was in each system at the end of every day it played. */
export interface Lived extends Played { had: Record<DateKey, (number | null)[]>; mult: Record<string, number> }
export function live(bot: Bot, now: number, app = ''): Lived {
  let s = newBot(bot); const lines: DayLine[] = [], had: Lived['had'] = {}, today = keyOf(new Date(now)); let v = view(s.game, [], today)
  // A day at a time ends in the same place as all at once (tested in bots.test.ts).
  for (const day of range(addDays(LAUNCH, -bot.before), today)) {
    const r = catchUp(bot, s, Math.min(now, midnight(addDays(day, 1)).getTime() - 1), app); s = r.s; lines.push(...r.lines)
    if (r.lines.length) { v = view(s.game, [], day); had[day] = SYSTEMS.map(x => x.at(s, day, v)) }
  }
  return { bot, s, lines, had, mult: Object.fromEntries(v.layers.filter(l => l.open).map(l => [l.id, l.mult])) }
}

export type Side = 'in' | 'low' | 'high'
export interface Judged { id: string; name: string; side: Side; says: string }
/** state: fine, meant (outside, but that is how this one plays), look (a regular player would be outside too), new (too early to say). */
export interface Verdict { state: 'fine' | 'meant' | 'look' | 'new'; side: Side | 'mixed'; because: string; out: Judged[] }
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1)
const short = (n: number) => n < 1e4 ? Math.round(n).toLocaleString('en') : new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
const rank = (n: number) => T.ranks[n]?.[0] ?? '?', shown = (m: Measure, n: number) => m === 'rank' ? rank(n) : short(n)
const DAYS = 14 // how far back a feeling goes
/** Why somebody who plays like this is not a regular player. One reason for being behind, one for being ahead. */
function odd(p: Lived, l: DayLine, kept: number): { low: string; high: string } {
  const b = p.bot, gone = range(addDays(l.day, 1 - Math.min(DAYS, l.n)), l.day).filter(d => !p.lines.some(x => x.day === d)).length
  return {
    low: b.opens === 'never' ? 'never opens a chest' : b.spends === 'gear' || b.spends === 'never' ? 'never buys an upgrade' : gone >= 5 ? `was away for ${gone} of the last ${DAYS} days` : kept < .4 ? kept ? `keeps only ${Math.round(kept * 100)}% of the habits` : 'keeps no habits at all' : '',
    high: kept >= .97 ? 'never misses a habit' : ''
  }
}
/** Something new: a level, a better outfit, a system that opens or another climb. */
const news = (p: Lived) => p.lines.filter((l, i) => { const w = p.lines[i - 1]; return !w || l.level > w.level || l.rank > w.rank || l.climb > w.climb || SYSTEMS.some((_, k) => p.had[l.day][k] !== null && p.had[w.day][k] === null) }).map(l => l.n)

/** How a bot's n-th day feels next to that of a regular player. kept: the share of its habits it keeps. */
export function judge(p: Lived, i: number, kept: number, fresh = news(p)): Verdict {
  const l = p.lines[i], out: Judged[] = [], n = l.n, add = (id: string, name: string, side: Side, says: string) => { if (side !== 'in') out.push({ id, name, side, says }) }, last = p.lines.slice(0, i + 1).filter(x => x.n > n - DAYS)
  if (n < 3) return { state: 'new', side: 'in', because: 'only just started', out }
  for (const m of Object.keys(MEASURES) as Measure[]) { const [low, high] = rangeOf(m, n), v = l[m]; add(m, MEASURES[m].name, v < low ? 'low' : v > high ? 'high' : 'in', `${shown(m, v)} on day ${n}. Comfortable: ${low === high ? shown(m, low) : `${shown(m, low)} to ${shown(m, high)}`}.`) }
  // What it is like from day to day.
  const tries = mean(last.map(x => x.effort)) >= 20, wait = n - Math.max(...fresh.filter(d => d <= n)), most = n <= 14 ? 3 : 5
  if (tries) add('news', 'Something new', wait > most ? 'low' : 'in', `Nothing new for ${wait} days: no level, outfit or system. Comfortable: ${most} at most.`)
  let held = 0; while (held < i && p.lines[i - held - 1].wave === l.wave && p.lines[i - held - 1].climb === l.climb) held++
  if (tries) add('boss', 'Stuck at a boss', held > 4 ? 'low' : 'in', `At wave ${short(l.wave)} for ${held + 1} days. Comfortable: 5 at most.`)
  if (n >= 7 && p.bot.opens !== 'never') { const each = (l.items - last[0].items) / Math.max(1, n - last[0].n); add('finds', 'New gear', each > 2.5 ? 'high' : tries && each < .35 ? 'low' : 'in', `${each.toFixed(1)} finds a day. Comfortable: one every three days to 2.5 a day, so gear is a joy and not a chore.`) }
  if (l.waiting > 5) add('chests', 'Chests waiting', 'high', `${l.waiting} unopened. Comfortable: 5 at most.`)
  // Systems that should be there by now, or came too soon. Only told while it matters, or every bot would carry its first week with it for good.
  SYSTEMS.forEach((x, k) => {
    const since = p.lines.find(y => p.had[y.day]?.[k] != null)?.n
    if ((since == null || since > n) && n > x.opens[1]) add('opens-' + x.id, x.name, 'low', `Not open on day ${n}. Comfortable: by day ${x.opens[1]}.`)
    else if (since != null && since <= n && since < x.opens[0] && n < x.opens[0] + 3) add('opens-' + x.id, x.name, 'high', `Open since day ${since}. Comfortable: from day ${x.opens[0]}.`)
  })
  if (!out.length) return { state: 'fine', side: 'in', because: '', out }
  const sides = new Set(out.map(x => x.side)), why = odd(p, l, kept), known = [...sides].map(x => x === 'low' ? why.low : why.high || why.low)
  return { state: known.every(Boolean) ? 'meant' : 'look', side: sides.size > 1 ? 'mixed' : out[0].side, because: [...new Set(known.filter(Boolean))].join(' and '), out }
}

const round = (n: number) => n < 1000 ? Math.round(n) : +n.toPrecision(4)
/** Everything the page shows. Plain numbers about pretend players: it goes to a public branch, so nothing about a real one may ever be in here. */
export function comfort(all: Lived[], live: Played[], checks: Check[], now: number, app = '') {
  const today = keyOf(new Date(now)), most = Math.max(...all.map(p => p.lines.at(-1)?.n ?? 1), 30)
  const bots = all.filter(p => p.lines.length).map(p => {
    const kept = keptOf(p, today), fresh = news(p), days = p.lines.map((_, i) => judge(p, i, kept, fresh)), v = days.at(-1)!, l = p.lines.at(-1)!, real = live.find(x => x.bot.id === p.bot.id)?.lines.at(-1), gone = range(l.day, today).length - 1
    // Back inside today does not mean all is well: it stays flagged while a good part of the last two weeks was outside. So a flag does not come and go every day either.
    const rough = days.filter((d, i) => d.state === 'look' && p.lines[i].n > l.n - DAYS), again = v.state === 'fine' && rough.length >= 5, state = again ? 'look' : v.state, side = again ? rough.every(d => d.side === rough[0].side) ? rough[0].side : 'mixed' : v.side
    // Since when it has been like this, so a new one stands out from one that is known. Up to four other days between do not end it.
    let since = l.n, other = 0; for (let i = days.length - 1; i >= 0 && other < 5; i--) if (days[i].state === state) { since = p.lines[i].n; other = 0 } else other++
    return {
      id: p.bot.id, name: p.bot.name, who: p.bot.who, race: p.bot.race, kept: +kept.toFixed(3), last: l.day, state: gone > 3 ? 'gone' : state, side, because: again ? `was outside on ${rough.length} of the last ${DAYS} days` : v.because, out: v.out, since,
      n: p.lines.map(x => x.n), level: p.lines.map(x => x.level), wave: p.lines.map(x => x.wave), power: p.lines.map(x => round(x.power)), rank: p.lines.map(x => x.rank), days: days.map(x => x.state),
      systems: SYSTEMS.map((_, k) => p.lines.map(x => p.had[x.day][k])), mult: Object.fromEntries(SYSTEMS.filter(x => x.layer && p.mult[x.layer]).map(x => [x.id, +p.mult[x.layer!].toFixed(2)])),
      live: real ? { n: real.n, day: real.day, level: real.level, wave: real.wave, power: round(real.power), rank: real.rank, climb: real.climb, streak: real.streak } : null
    }
  })
  return {
    v: 1, at: new Date(now).toISOString(), day: today, app, ranks: T.ranks.map(r => r[0]), measures: MEASURES, feel: FEEL, checks, bots, apart: apart(all),
    range: Object.fromEntries((Object.keys(MEASURES) as Measure[]).map(m => [m, range(LAUNCH, addDays(LAUNCH, most - 1)).map((_, i) => rangeOf(m, i + 1).map(round))])),
    systems: SYSTEMS.map(({ id, name, unit, opens }) => ({ id, name, unit, opens }))
  }
}
/** Two bots with the same habits who only differ in ascending. The leaderboard goes by the cube root of Power, so that is what others see of the gap. */
function apart(all: Lived[]) {
  const [a, b] = ['perfect-climber', 'perfect'].map(id => all.find(p => p.bot.id === id)); if (!a || !b) return null
  const n = Math.min(a.lines.at(-1)?.n ?? 0, b.lines.at(-1)?.n ?? 0), x = a.lines.findLast(l => l.n <= n), y = b.lines.findLast(l => l.n <= n); if (!x || !y || n < 21) return null
  const power = x.power / y.power, rank = Math.cbrt(power)
  return { day: x.n, with: a.bot.name, without: b.bot.name, power: +power.toPrecision(3), wave: +(x.wave / y.wave).toFixed(2), rank: +rank.toFixed(1), most: 2.5, state: rank > 2.5 ? 'look' : 'ok' }
}
