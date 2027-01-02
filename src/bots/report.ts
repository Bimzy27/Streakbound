import { costOf, pathOf } from '../game/rules/march'
import { hangs, TOPIC, TOPICS } from '../game/rules/workshop'
import type { DateKey, State } from '../lib/types'
import { addDays, keyOf, range } from '../lib/dates'
import { isDone, isDue, streakOf } from '../lib/streaks'
import { isGoal } from '../lib/rhythm'
import type { DayLine } from '../game/rules/dayline'
import { effortOf, view } from '../game/rules/game'
import { deedsOn } from '../game/rules/signals'
import { gemsOf } from '../game/rules/purse'
import { bestStreak } from '../game/rules/standing'
import { toolCost, TRADES, tradeView } from '../game/rules/trades'
import { BEACON, builtOf, nextOf, PARTS, partsOf, spareOf, WORKS } from '../game/rules/keep'
import { artOf, effortOf as artEffortOf, lent } from '../game/rules/artifact'
import { bookOf } from '../game/rules/book'
import { collected } from '../game/rules/wardrobe'
import { bookStars, FISH } from '../game/rules/water'
import { isOpen, LATER } from '../game/rules/chapters'
import { growAll, loose, NODES, skillsOf } from '../game/rules/tree'
import { gather } from '../game/rules/layers'
import { FOES, foundIn, RANKS, ranksOf } from '../game/rules/spoils'
import { petOf, PETS } from '../game/rules/pets'
import { FORMS } from '../game/rules/evolve'
import { RUNES } from '../game/rules/runes'
import { SPELLS } from '../game/rules/spells'
import { ARMS, STANCES } from '../game/rules/stances'
import { signOf } from '../game/rules/signature'
import { teaches, TRACKS } from '../game/rules/drills'
import { ITEM } from '../game/rules/items'
import { TUNING as T } from '../game/rules/tuning'
import { mustHave } from '../game/rules/waves'
import type { Bot } from './people'

/** What the bots show about the game, in words and numbers a person can act on. Every check says what it compares, so its bounds can be argued with. */
export interface Played { bot: Bot; s: State; lines: DayLine[] } // lines: every day so far, oldest first
export interface Check { state: 'ok' | 'look' | 'early'; name: string; says: string }

const num = (n: number) => n < 1e5 ? Math.round(n).toLocaleString('en') : new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n), pct = (n: number) => `${Math.round(n * 100)}%`, times = (n: number) => `${n >= 10 ? num(n) : n.toFixed(1)}x`
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1), rank = (n: number) => T.ranks[n]?.[0] ?? '?'
/** The share of planned habits that got done, up to yesterday. Goals of so many times count by finished week or month. */
export function keptOf({ s }: Pick<Played, 's'>, today: DateKey): number {
  if (!s.game.start) return 0; let due = 0, done = 0
  for (const h of s.habits) {
    if (isGoal(h.schedule)) { const n = Math.floor(range(s.game.start, addDays(today, -1)).length / (h.schedule.type === 'weekly' ? 7 : 30)) * h.schedule.times; due += n; done += Math.min(n, range(s.game.start, addDays(today, -1)).filter(d => isDone(s, h, d)).length) }
    else for (const d of range(s.game.start, addDays(today, -1))) if (isDue(h, d)) { due++; if (isDone(s, h, d)) done++ }
  }
  return due ? done / due : 0
}
/** Where a bot stood on its n-th day, or on the last visit in the two days before. */
export const onDay = (p: Played, n: number) => [...p.lines].reverse().find(l => l.n <= n && l.n > n - 3)
const reached = (p: Played, is: (l: DayLine) => boolean) => p.lines.find(is)?.n
/** Full days of habits since a wave was reached. */
const since = (p: Played, wave: number) => { const i = p.lines.findIndex(l => l.wave >= wave); return i < 0 ? 0 : p.lines.slice(i + 1).reduce((a, l) => a + l.effort, 0) / T.fullDay }

/** seen: the accounts to look through for faults, when they are not the ones the pace is judged by. */
export function checks(all: Played[], today: DateKey, seen = all): Check[] {
  const by = Object.fromEntries(all.map(p => [p.bot.id, p])), out: Check[] = [], add = (name: string, ok: boolean | null, says: string) => out.push({ name, state: ok === null ? 'early' : ok ? 'ok' : 'look', says })
  /** Compares two bots on the latest of these days that both have reached. */
  const both = (a: string, b: string, days = [30, 21, 14, 7]) => { for (const n of days) { const x = by[a] && onDay(by[a], n), y = by[b] && onDay(by[b], n); if (x && y) return { n, x, y } } return null }
  const pair = (name: string, a: string, b: string, f: (x: DayLine, y: DayLine, n: number) => [boolean, string], days?: number[]) => { const c = both(a, b, days); if (c) add(name, ...f(c.x, c.y, c.n)); else add(name, null, 'Not enough days yet.') }

  // Do habits decide? Every pair of bots on the same day: the one that kept clearly more should not be behind.
  const at = [30, 14, 7].map(n => ({ n, l: all.filter(p => !p.bot.climbs && p.bot.opens !== 'never' && p.bot.spends !== 'gear').flatMap(p => { const l = onDay(p, n); return l && l.climb === 0 ? [{ who: p.bot.name, kept: mean(range(p.s.game.start!, l.day).map(d => p.s.game.days[d]?.e ?? 0)), wave: l.wave }] : [] }) })).find(x => x.l.length >= 5)
  if (at) { let good = 0, n = 0; const odd: string[] = []; at.l.forEach((a, i) => at.l.slice(i + 1).forEach(b => { const [more, less] = a.kept > b.kept ? [a, b] : [b, a]; if (more.kept - less.kept < 10) return; n++; if (more.wave >= less.wave) good++; else odd.push(`${more.who} behind ${less.who}`) })); add('More effort means more progress', !n ? null : good / n >= .9, `On day ${at.n}, ${good} of ${n} pairs are in the right order.${odd.length ? ` Not: ${odd.slice(0, 3).join(', ')}.` : ''}`) } else add('More effort means more progress', null, 'Not enough days yet.')
  pair('Half the habits still feels worth it', 'half', 'perfect', (x, y, n) => [x.wave / y.wave >= .5 && x.wave / y.wave <= .9, `On day ${n}, ${by.half.bot.name} (half) is at wave ${num(x.wave)} against ${num(y.wave)} for ${by.perfect.bot.name} (everything): ${pct(x.wave / y.wave)}. Wanted: 50 to 90%.`])
  pair('Doing nothing gets you little', 'idle', 'perfect', (x, y, n) => [x.wave / y.wave < .3, `On day ${n}, ${by.idle.bot.name} is at wave ${num(x.wave)} without a single habit, ${pct(x.wave / y.wave)} of the best. Wanted: under 30%.`])
  pair('The number of habits does not decide', 'one', 'eight', (x, y, n) => [x.level / y.level > .7 && x.level / y.level < 1.3, `On day ${n}, one habit gives level ${x.level} and eight give level ${y.level}. Wanted: within 30%.`])
  pair('A weekly goal is worth keeping', 'gym-only', 'half', (x, y, n) => [x.level >= y.level * .7, `On day ${n}, three gym visits a week (all kept) give level ${x.level}. Half of five habits gives level ${y.level}. Wanted: at least 70% of that.`])
  pair('Rarer habits and leaving something out count too', 'rhythms', 'one', (x, y, n) => [x.level >= y.level * .7 && x.level <= y.level * 1.3, `On day ${n}, no cigarettes, every third day and four times a month give level ${x.level}. One daily habit gives level ${y.level}. Wanted: within 30%.`])
  pair('Setting out again pays, but is not a must', 'perfect-climber', 'perfect', (x, y, n) => [x.wave / y.wave >= (n < 30 ? 1 : 1.05) && x.wave / y.wave <= 1.4, `On day ${n}, with the same habits, setting out again gets ${pct(x.wave / y.wave)} as far (wave ${num(x.wave)} against ${num(y.wave)}) with ${times(x.power / y.power)} the power. Wanted: 105 to 140% of the way, so it pays but nobody has to.`], [60, 45, 30, 21, 14])
  pair('Upgrades matter, but not too much', 'casual-gear', 'steady', (x, y, n) => [x.wave / y.wave > .38, `On day ${n}, wearing the best without any upgrades, and never setting out again, reaches wave ${num(x.wave)} against ${num(y.wave)}: ${pct(x.wave / y.wave)}. Wanted: over 38%.`])

  // Pace, for someone who keeps nearly everything
  const s = by.steady; if (s) {
    const legend = reached(s, l => l.rank >= T.ranks.length - 1), day = s.lines.at(-1)?.n ?? 0; add('Legend takes about a month', legend ? legend >= 22 && legend <= 45 : day > 45 ? false : null, legend ? `${s.bot.name} became a Legend on day ${legend}. Wanted: day 22 to 45.` : `${s.bot.name} is ${rank(s.lines.at(-1)?.rank ?? 0)} on day ${day}.`)
    const l = view(s.s.game, [], today).layers.filter(x => x.id !== 'level'), worn = l.find(x => x.id === 'gear')!.mult, [next] = l.filter(x => x.id !== 'gear').sort((a, b) => b.mult - a.mult); add('Gear leads, but does not dwarf the rest', day < 21 ? null : worn >= 4 && worn <= 25 && worn / next.mult <= 6, `On day ${day}, gear makes ${s.bot.name} ${times(worn)} as strong, and the next best, ${next.name}, ${times(next.mult)}. Wanted: 4 to 25x, and at most six times the next one.`)
    const opens = ([['Ascension', T.opens.feathers], ['relics', T.opens.relics], ['dungeons', T.opens.dungeons], ['mining', T.opens.mine], ['the workshop', T.opens.study], ['woodcutting', T.opens.wood], ['fishing', T.opens.fish]] as [string, number][]).map(([n, w]) => [n, reached(s, l => l.wave >= w)] as const); const on = opens.flatMap(([, d]) => d ?? []); add('Something new opens, one thing at a time', opens.at(-1)![1] ? opens.at(-1)![1]! <= 24 && opens.at(-1)![1]! >= 12 && new Set(on.slice(1)).size === on.length - 1 && on[0] === 1 && on.every((d, i) => !i || d - on[i - 1] <= 8) : null, `${s.bot.name} got ${opens.map(([n, d]) => `${n} ${d ? `on day ${d}` : 'not yet'}`).join(', ')}. After that a vow opens at wave ${LATER.map(l => T.opens[l.id]).join(', ')}. Wanted: feathers on the first day, then never two on a day, a week apart at most, the last between day 12 and 24, and new drills at the trainer after that.`)
    // A chapter is over after a week of full days. The feathers in it should grow, and buy something every time.
    const told = s.s.game.chapters ?? []; add('Ascensions last about a week and pay more each time', told.length < 4 ? null : told.slice(1).every(c => c.d >= T.feathers.full && c.d <= 20) && told[told.length - 1].f > told[1].f && growAll(s.s.game) === s.s.game && new Set(told.flatMap(c => c.v)).size >= 2, `${s.bot.name} ascended ${told.length} times with ${told.map(c => c.f).join(', ')} feathers, under ${new Set(told.flatMap(c => c.v)).size} different vows, and has ${loose(s.s.game)} feathers left. Wanted: the first on day one, then a week each, more feathers later on, all of them spent, and more than one kind of vow.`)
    const web = s.s.game.tree ?? []; add('The skill tree gives something new for months', told.length ? skillsOf(s.s.game).length > 0 && (web.length < NODES.length || s.lines.length > 110) : null, `${s.bot.name} has ${web.length} of ${NODES.length} nodes and ${skillsOf(s.s.game).length} new skills after ${told.length} chapters. Wanted: a skill from the first chapter, and nodes left after a hundred days.`)
  }
  // Bosses can win. They should stop everyone now and then, and let go of whoever keeps habits within days.
  const held = (p: Played) => { let most = 0, run = 0; p.lines.slice(-60).forEach((l, i, a) => { const same = l.wave % T.wave.perBoss === 0 && a[i - 1]?.wave === l.wave && a[i - 1].climb === l.climb; run = same ? run + 1 : 0; most = Math.max(most, run) }); return most }, tries = ['steady', 'perfect', 'half'].flatMap(k => by[k] ?? [])
  if (tries.length) { const n = Math.min(...tries.map(p => p.lines.length)), weak = tries.map(p => mean(p.lines.map(l => l.power < mustHave(Math.ceil(l.wave / T.wave.perBoss) * T.wave.perBoss, 0) ? 1 : 0))), long = tries.map(p => held(p) + 1); add('Bosses stop people, but not for long', n < 14 ? null : weak.every(m => m >= .2) && long.every(x => x <= 5), `${tries.map((p, i) => `${p.bot.name} ended ${pct(weak[i])} of the days too weak for the next boss, and stood at the same one for ${long[i]} days at most`).join('. ')}. Wanted: over 20% of the days, and never more than 5 days at one boss.`) }
  const stuck = all.filter(p => { const now = p.lines.at(-1), was = now && [...p.lines].reverse().find(l => l.day <= addDays(now.day, -7)); return now && was && now.day >= addDays(today, -1) && mean(p.lines.filter(l => l.day > was.day).map(l => l.effort)) >= 40 && now.level === was.level && now.rank === was.rank })
  add('Nobody who tries is stuck', !stuck.length, stuck.length ? `No new level or rank for a week in spite of habits: ${stuck.map(p => p.bot.name).join(', ')}.` : 'Everyone who kept habits this week gained a level or a rank.')
  const rich = all.filter(p => p.bot.spends !== 'never' && p.bot.spends !== 'gear' && (p.lines.at(-1)?.gold ?? 0) > 50_000 && (p.lines.at(-1)?.gold ?? 0) > toolCost(Math.min(...TRADES.map(t => p.s.game.tools?.[t.id] ?? 0)))); add('Gold has a use', rich.length < 3, rich.length ? `${rich.length} bots who buy every upgrade hold over 50,000 gold and more than their next tool costs: ${rich.map(p => `${p.bot.name} ${num(p.lines.at(-1)!.gold)}`).slice(0, 4).join(', ')}.` : 'Nobody who spends is sitting on more than their next tool costs.')
  // Goods pile up once gear, halls and dishes are as far as the level allows. The stronghold takes what is spare: nobody may sit on twice what the next thing to build with it costs.
  { const lords = all.filter(p => p.bot.spends !== 'never' && p.bot.spends !== 'gear' && isOpen(p.s.game, 'keep')), sits = lords.flatMap(p => { const g = p.s.game, has = spareOf(g); return TRADES.filter(t => has[t.id] > 2 * Math.min(...[...WORKS, BEACON].map(w => nextOf(g, w)?.[t.id] ?? Infinity))).map(t => `${p.bot.name} ${num(has[t.id])} ${t.stuff}`) }), most = lords.reduce((a, p) => partsOf(p.s.game) > partsOf(a.s.game) ? p : a, lords[0]); add('Goods have a use', lords.length ? sits.length < 3 : null, lords.length ? `${lords.length} bots build a stronghold. The furthest is ${most.bot.name} with ${partsOf(most.s.game)} of ${PARTS} parts${builtOf(most.s.game, 'beacon') ? ` and the beacon at level ${builtOf(most.s.game, 'beacon')}` : ''}. ${sits.length ? `More than twice the next price lies around at ${sits.slice(0, 4).join(', ')}.` : 'Nobody holds more than twice what the next thing to build costs.'}` : `The stronghold opens at wave ${T.opens.keep}.`) }
  // The trainer takes the gold that comes in later on: something new to learn all along, and never everything learned.
  if (s) { const g = s.s.game, n = s.lines.at(-1)?.n ?? 0, open = TRACKS.filter(t => teaches(g, t)), cap = T.cap.train(s.lines.at(-1)?.level ?? 1), full = open.filter(t => (g.train[t.id] ?? 0) >= cap).length, begun = open.filter(t => g.train[t.id]).length; add('The trainer always has more to teach', n < 21 ? null : open.length >= 9 && begun >= open.length * .6 && full < open.length, `After ${n} days the trainer teaches ${s.bot.name} ${open.length} of ${TRACKS.length} drills. ${begun} are begun in this climb and ${full} are as far as the level allows. Wanted: nine drills in three weeks, most of them in use, and never all of them full.`) }
  // The workshop: a new upgrade opens every few days, and the one at the bottom after about six weeks of it, not after a year.
  if (s) { const g = s.s.game, n = s.lines.at(-1)?.n ?? 0, on = TOPICS.filter(t => hangs(g, t)).length, last = hangs(g, TOPIC.master); add('The workshop leads to the bottom in weeks', n < 21 ? null : on >= 8 && (n >= 45 || !last) && (n < 70 || last), `After ${n} days ${s.bot.name} has ${on} of ${TOPICS.length} upgrades open${last ? ', the last one too' : ''}. Wanted: eight within three weeks, the last one between day 45 and 70.`) }
  // Finds should be few and each one better, so gear is a joy and not a chore.
  if (s && s.lines.length > 7) { const l = onDay(s, 30) ?? s.lines.at(-1)!, each = l.items / l.n; add('Gear is not a chore', each <= 2.2 && each >= .8, `${s.bot.name} found ${l.items} items in ${l.n} days, ${each.toFixed(1)} a day. Wanted: 0.8 to 2.2.`) }
  if (s) { const g = s.s.game, at = tradeView({ g, level: s.lines.at(-1)?.level ?? 1, best: s.lines.at(-1)?.wave ?? 1, feast: true }), lv = s.lines.at(-1)?.level ?? 1, open = at.filter(t => t.open); add('Professions keep pace with habits', open.length < 3 ? null : open.every(t => t.level >= lv * .5), `${s.bot.name} is level ${lv}, with ${at.map(t => `${TRADES.find(x => x.id === t.id)!.name.toLowerCase()} ${t.level}`).join(', ')}. Wanted: at least half his level.`) }
  // Each profession has a road of its own: floors, totems and the fish book. All three should move at a pace that can be felt, and none be over in a month.
  if (s) { const g = s.s.game, n = s.lines.at(-1)?.n ?? 0, floor = g.dig?.floor ?? 0, totems = Object.values(g.grove?.totems ?? {}).reduce((a, b) => a + b, 0), stars = bookStars(g); add('Every profession has a road of its own', n < 25 || !g.water ? null : floor >= n / 4 && floor <= n * 2 && totems >= 3 && stars >= 5 && stars < FISH.length * 3 * .8, `${s.bot.name} is on floor ${floor} of the mine, carved ${totems} totem levels and has ${stars} of ${FISH.length * 3} stars in the fish book after ${n} days. Wanted: a floor every half day to four days, 3 totem levels, 5 stars, and the book not full.`) }

  // Dungeons: about two runs for each full day, each door reached in its turn, and better runs with more strength.
  if (s) { const d = s.s.game.delve, n = s.lines.at(-1)?.n ?? 0, runs = d?.runs ?? [], last = runs.slice(-20), hard = Math.max(0, ...runs.map(r => r.door)); add('Dungeons are worth the keys', n < 10 || !d ? null : d.spent / n >= 1.2 && d.spent / n <= 3 && hard >= 7 && mean(last.map(r => r.score)) >= 25 && mean(last.map(r => r.score)) <= 90, `${s.bot.name} went in ${d?.spent ?? 0} times in ${n} days, behind the ${hard}-day door at the hardest, and does ${Math.round(mean(last.map(r => r.score)))}% of what could be done there with plain choices. Wanted: 1.2 to 3 runs a day, the 7-day door reached, and 25 to 90%.`) }

  // The Oath Weapon: starts in the fourth week or so, takes about a month of full days, and no deed holds it up for long.
  if (s) { const o = s.s.game.oath, n = s.lines.at(-1)?.n ?? 0, full = s.lines.reduce((a, l) => a + l.effort, 0) / T.fullDay, had = Object.keys(o?.done ?? {}).length * 6 + (o?.kind ? o.step : 0), able = Math.floor(since(s, T.opens.oath) / T.oath.days); add('The Oath Weapon takes a month', n < 45 ? null : !!o && had >= able * .7 - 1, `${s.bot.name} has finished ${had} steps after ${n} days with ${Math.round(full)} full ones, ${Math.max(0, able)} would be the most. Wanted: at least 70% of that.`) }
  // The artifact weapon: the last tier, so it has to go on for a long time, and whoever spends the points feels a new one every few days.
  { const a = all.map(b => ({ b, v: b.s.game.artifact && artOf({ g: b.s.game, effort: artEffortOf(b.s.game) }) })).filter(x => x.v), n = a.filter(x => x.v!.level > 1), days = n.map(x => range(keyOf(new Date(x.b.s.game.artifact!.at)), today).length / (x.v!.level - 1)); add('An artifact weapon grows for months', n.length ? days.every(d => d <= 12) && a.every(x => x.v!.left <= 3 || x.b.bot.spends === 'gear') : null, n.length ? `${a.length} bots carry one. A level takes them ${Math.min(...days).toFixed(1)} to ${Math.max(...days).toFixed(1)} days, the furthest is at level ${Math.max(...a.map(x => x.v!.level))}. Wanted: 12 days a level at most, and no more than three points unspent.` : 'nobody has come to wave 1801 yet') }
  // The weekly challenge: won most weeks by who keeps his habits, and by who keeps half of them too, because it goes by their own weeks.
  for (const p of [s, by.half]) if (p) { const x = p.s.game.weekly, n = p.lines.at(-1)?.n ?? 0, won = Object.values(x?.won ?? {}).reduce((a, l) => a + l.length, 0), weeks = x ? Math.floor(range(x.from, today).length / 7) : 0; add(`The weekly challenge suits ${p.bot.name}`, n < 21 ? null : weeks > 0 && won >= Math.floor(weeks * .5), `${p.bot.name} has won ${won} sigils in ${weeks} weeks. Wanted: at least every second week.`) }
  // Rivals: a duel most weeks once they are there, so about a rival a month for who keeps his habits, and never one that cannot be won.
  if (s) { const r = s.s.game.rivals, n = s.lines.at(-1)?.n ?? 0, full = s.lines.reduce((a, l) => a + l.effort, 0) / T.fullDay, won = (r?.beat ?? 0) * T.rivals.wins + (r?.wins ?? 0), weeks = Math.floor(since(s, T.opens.rivals) / 7); add('A rival falls in about a month', n < 70 ? null : !!r && won >= weeks * .5 - 1 && won <= weeks * 1.6 + 2, `${s.bot.name} has won ${won} duels and beaten ${r?.beat ?? 0} rivals after ${n} days with ${Math.round(full)} full ones, about ${Math.max(0, weeks)} weeks of rivals. Wanted: at least every second week.`) }
  // The Long March: something to look forward to after the third week, a fortress about every two weeks of full days, and no trap on the way.
  if (s) { const m = s.s.game.march, n = s.lines.at(-1)?.n ?? 0, full = s.lines.reduce((a, l) => a + l.effort, 0) / T.fullDay, won = m?.won ?? [], each = won.length ? (m!.spent - pathOf(s.s.game).reduce((a, x) => a + costOf(x), 0) - m!.siege) / won.length : 0; add('The Long March goes on for months', n < 25 ? null : !!m && (n < 45 || won.length > 0) && (!won.length || each >= T.march.rows + 1 && each <= T.march.rows + 8), m ? `${s.bot.name} took ${won.length} fortresses in ${n} days with ${Math.round(full)} full ones, ${each ? `${each.toFixed(1)} steps each` : 'the first still ahead'}, and stands at stop ${m.way.length} of ${T.march.rows}. Wanted: open by day 25, the first fortress by day 45, and ${T.march.rows + 1} to ${T.march.rows + 8} steps each.` : `${s.bot.name} has not set out.`) }

  // Pets: the first after a week or so, the shown ones within weeks, and growing one all the way takes a while.
  if (s) { const l = s.s.game.pets?.own ?? {}, n = s.lines.at(-1)?.n ?? 0, first = Math.min(...Object.values(l).map(x => range(s.s.game.start!, keyOf(new Date(x.at))).length)), v = PETS.filter(p => l[p.id]).map(p => ({ name: p.name, level: petOf(gather(s.s.game, today), p.id).level, form: l[p.id].form ?? 0, day: range(s.s.game.start!, keyOf(new Date(l[p.id].at))).length })), top = Math.max(0, ...v.map(x => x.level)); add('Pets turn up one by one and grow', n < 14 ? null : first <= 10 && v.length >= Math.min(6, n / 10) && (n >= 40 || v.some(x => x.level < T.pets.max)) && top >= Math.min(8, n / 8), `${s.bot.name} has ${v.length} of ${PETS.length} after ${n} days: ${v.map(x => `${x.name} on day ${x.day}, level ${x.level}`).join(', ')}. Wanted: the first within 10 days, another every 10 days, and not all fully grown before day 40.`); const forms = v.reduce((a, x) => a + x.form, 0); add('Pets take on greater forms', n < 30 ? null : forms >= 1 && (n > 150 || forms < PETS.length * FORMS * .75), `${s.bot.name}'s pets took on ${forms} of ${PETS.length * FORMS} greater forms in ${n} days: ${v.map(x => `${x.name} ${x.form}`).join(', ')}. Wanted: the first within a month, and a good part still ahead after five months.`) }

  // The bestiary: a rank every day or two at first, the top of it only after a long time, and spoils from more than one realm.
  if (s) { const g = s.s.game, n = s.lines.at(-1)?.n ?? 0, r = Object.values(g.runes ?? {}).reduce((a, x) => a + x.all.length, 0), most = SPELLS.length * RUNES.length; add('Spells take on elements', n < 45 ? null : r >= 1 && r < most * .8, `${s.bot.name} has learned ${r} of ${most} elements in ${n} days. Wanted: the first within 45 days, and most of them still ahead: a bot gives each spell one, a person may collect them.`) }
  if (s) { const g = s.s.game, n = s.lines.at(-1)?.n ?? 0, r = g.hunt ? ranksOf(g) : 0, seen = FOES.filter((_, i) => foundIn(g, i) > 0).length; add('The bestiary fills up slowly', n < 14 ? null : r >= Math.min(12, n / 5) && (n > 150 || r < RANKS * .8) && (n < 45 || seen >= 3), `${s.bot.name} has ${r} of ${RANKS} ranks after ${n} days, with spoils from ${seen} realms. Wanted: one every five days at least up to 12, spoils from three realms after 45 days, and not nearly all of them before five months.`) }

  if (s) { const g = s.s.game, n = s.lines.at(-1)?.n ?? 0, mine = STANCES.map(x => signOf(g, x.id)), v = view(g, [], today); add('Every stance has a signature move', n < 21 ? null : mine.every(Boolean), `${s.bot.name}, level ${v.level}, has ${mine.filter(Boolean).length} of 3 after ${n} days: ${mine.map(m => m?.name ?? 'none').join(', ')}. Wanted: all three within three weeks, and none of them gives Power.`) }

  // Three stances and their spells: a found weapon in each within two weeks, stars after a few weeks, and never everything at once.
  if (s) { const n = s.lines.at(-1)?.n ?? 0, v = view(s.s.game, [], today), arms = ARMS.filter(a => ITEM[s.s.game.worn[a] ?? '']?.rarity !== 'poor').length, known = v.spells.filter(x => x.known), stars = known.reduce((a, x) => a + x.stars, 0), p = Object.values(v.stances).map(x => x.power), most = 2.5 * (1 + T.artifact.own * Math.min(1, (v.artifact?.level ?? 0) / T.artifact.tree)) * (1 + lent(s.s.game, 'own')) /* an artifact weapon is meant to lift its own stance by that much */; add('Every stance grows', n < 14 ? null : arms === 3 && known.length >= 5 && (n < 30 || stars >= known.length) && (n > 120 || stars < 90) && Math.max(...p) / Math.min(...p) < most, `${s.bot.name} has ${arms} real weapons, ${known.length} of ${v.spells.length} spells with ${stars} stars and ${v.scrolls} scrolls left after ${n} days. The strongest stance has ${times(Math.max(...p) / Math.min(...p))} the power of the weakest. Wanted: three weapons and five spells in two weeks, a star for each in a month, all within ${times(most)}: a better weapon arrives in one stance before the others, and an artifact weapon makes its own stance stronger.`) }

  // The Book of Deeds: the first bonus early on, the next ones within reach, and the last page far away.
  if (s) { const n = s.lines.at(-1)?.n ?? 0, at = s.s.game.deeds ?? 0, b = bookOf(s.s.game, view(s.s.game, [], today)); add('The Book of Deeds pays along the way', n < 14 ? null : at >= 10 && (n < 45 || at >= 25) && (n > 120 || at < 100), `${s.bot.name} has filled ${b.n} of ${b.of} pages in ${n} days, and reached the mark at ${at}%. Wanted: the first bonus within two weeks, the second within 45 days, the last not before four months.`) }
  // The wardrobe: the first bonus within two weeks, and always something left to chase for months.
  if (s) { const n = s.lines.at(-1)?.n ?? 0, at = s.s.game.looks?.mark ?? 0, c = collected(s.s.game, view(s.s.game, [], today).owned); add('The wardrobe fills for months', n < 14 ? null : at >= 10 && (n > 120 || at < 100), `${s.bot.name} has found ${c.n} of ${c.of} items in ${n} days, and reached the mark at ${at}%. Wanted: the first bonus within two weeks, the last not before four months.`) }
  // Gems: something to set within the first ten days, and places left for months.
  if (s) { const g = s.s.game, n = s.lines.at(-1)?.n ?? 0, sets = Object.entries(g.ledger).filter(([k]) => k.startsWith('set-')), first = sets.length ? Math.min(...sets.map(([, e]) => range(g.start!, keyOf(new Date(e.at))).length)) : Infinity, most = TRADES.length * T.jewels.tool.length + PETS.length * T.jewels.collar.length; add('Gems have a use', n < 14 ? null : first <= 10 && (n >= 120 || sets.length < most), `${s.bot.name} set ${sets.length} of ${most} gems in ${n} days, the first on day ${first}, and has ${gemsOf(g)} left. Wanted: the first within 10 days, and places left before day 120.`) }

  // The store has to work for someone who never pays: a shield now and then from play alone, but not so many that a streak means nothing.
  if (s) { const g = s.s.game, n = s.lines.at(-1)?.n ?? 0, count = (f: (k: string) => boolean) => Object.keys(g.ledger).filter(f).length, bought = count(k => k.startsWith('buy-')), earned = count(k => k.startsWith('streak-shield')), used = Object.values(g.guards).filter(x => x.k === 'shield').length, worth = T.shop ? (gemsOf(g) + bought * T.shield.price) / T.shield.price : 0, least = T.shop ? 2 : 1, month = (earned + worth) / n * 30; add('Shields come from playing', n < 14 ? null : month >= least && month <= 8, `${s.bot.name} earned enough for ${month.toFixed(1)} shields a month without paying, and used ${used} in ${n} days. Wanted: ${least} to 8.`) }

  const bad = faults(seen, today); add('Habit tracking adds up', !bad.length, bad.length ? bad.slice(0, 5).join(' ') : 'Ticks, synced workouts, steps, meals and app minutes all turned into effort and streaks as they should.')
  return out
}
/** Counts everything a second time, in a plain way, and tells where the app comes to something else. */
export function faults(all: Played[], today: DateKey): string[] {
  const out: string[] = []
  for (const p of all) {
    const { s, bot } = p, g = s.game; if (!g.start) continue
    const last = g.acted ? keyOf(new Date(g.acted)) : g.start
    // Days the last visit still looked at: what was done has to be in the hero's effort. Older ones keep what they were worth under the rules of their time.
    const from = addDays(last, -T.backfillDays)
    for (const d of range(from > g.start ? from : g.start, addDays(last, -1))) { const e = effortOf(deedsOn(s, d)); if (e > (g.days[d]?.e ?? 0)) { out.push(`${bot.name}: ${d} is worth ${e} effort but counted as ${g.days[d]?.e ?? 0}.`); break } }
    for (const h of s.habits) if (h.schedule.type === 'daily') {
      let run = isDone(s, h, today) ? 1 : 0; for (let d = addDays(today, -1); d >= h.created && isDone(s, h, d); d = addDays(d, -1)) run++
      const says = streakOf(h, d => isDone(s, h, d), h.created, today).current; if (says !== run) out.push(`${bot.name}: ${h.name} has a streak of ${run} days but shows ${says}.`)
    }
    const seen = new Set<DateKey>(); for (const l of p.lines) { if (seen.has(l.day)) out.push(`${bot.name}: ${l.day} was counted twice.`); seen.add(l.day); if (l.done > l.due) out.push(`${bot.name}: more done than planned on ${l.day}.`) }
  }
  return out
}

const MARK = { ok: 'OK', look: '**LOOK**', early: 'too early' }
/**
 * fresh: the same bots, played from their first day by the rules as they are now. The live ones lived their early days by older rules, so after a
 * change they would go on showing what it was like before. The pace is judged by the fresh ones, everything else is about the live ones.
 */
export function report(all: Played[], now: number, notes: string[] = [], fresh = all): string {
  const today = keyOf(new Date(now)), list = checks(fresh, today, all), look = list.filter(c => c.state === 'look'), rows = all.map(p => ({ p, l: p.lines.at(-1), kept: keptOf(p, today) })).sort((a, b) => (b.l?.power ?? 0) - (a.l?.power ?? 0))
  const news = rows.flatMap(({ p, l }) => {
    const was = l && [...p.lines].reverse().find(x => x.day < l.day); if (!l || !was || l.day < addDays(today, -1)) return []
    const n = [l.level > was.level && `level ${l.level}`, l.rank > was.rank && `now ${rank(l.rank)}`, l.climb > was.climb && 'ascended', was.streak > 6 && l.streak < was.streak && `lost a ${was.streak} day streak`, ...T.streakDays.filter(d => l.streak >= d && was.streak < d && d > 6).map(d => `${d} days in a row`)].filter(Boolean); return n.length ? [`- ${p.bot.name}: ${n.join(', ')}`] : []
  })
  const young = fresh.map(p => ({ p, kept: keptOf(p, today) })), pace = [3, 7, 14, 21, 30, 45, 60, 90].flatMap(n => { const g = [['Keeps 80% or more', .8, 1.01], ['50 to 80%', .5, .8], ['Under 50%', 0, .5]].map(([name, a, b]) => { const l = young.filter(r => r.kept >= +a && r.kept < +b).flatMap(r => onDay(r.p, n) ?? []); return l.length ? `| ${n} | ${name} | ${l.length} | ${Math.round(mean(l.map(x => x.level)))} | ${num([...l].sort((x, y) => x.wave - y.wave)[Math.floor(l.length / 2)].wave)} | ${rank(Math.round(mean(l.map(x => x.rank))))} |` : '' }).filter(Boolean); return g })
  const past = all.reduce((a, p) => a + p.bot.before, 0)
  return [`# Bots, ${today}`, '', `${all.length} pretend players, none of them real. ${look.length ? `${look.length} of ${list.length} checks need a look.` : 'All checks are fine.'}`, ...notes.map(n => `\n> ${n}`), '',
    '## Checks', '', ...(fresh === all ? [] : ['The first days up to now, played again by the rules as they are today. Faults are looked for in the live accounts.', '']), '| | Check | What the bots show |', '|---|---|---|', ...[...list].sort((a, b) => +(b.state === 'look') - +(a.state === 'look')).map(c => `| ${MARK[c.state]} | ${c.name} | ${c.says} |`), '',
    '## Since the day before', '', ...(news.length ? news : ['Nothing big.']), '',
    '## Pace, by how much they keep', '', '| Day | Players who | Bots | Level | Wave | Outfit |', '|---|---|---|---|---|---|', ...pace, '',
    '## Everyone', '', '| Name | Plays like | Day | Kept | Streak | Level | Best wave | Power | Outfit | Gold | Last seen |', '|---|---|---|---|---|---|---|---|---|---|---|',
    ...rows.map(({ p, l, kept }) => l ? `| ${p.bot.name} | ${p.bot.who} | ${l.n} | ${pct(kept)} | ${bestStreak(p.s, today).days} | ${l.level} | ${num(l.wave)}${l.climb ? `, climb ${l.climb + 1}` : ''} | ${num(l.power)} | ${rank(l.rank)} | ${num(l.gold)} | ${l.day} |` : `| ${p.bot.name} | ${p.bot.who} | | | | | | | | | not started |`), '',
    `Days before 28 December 2026 were played in one go when the bots started (${past} days between them), by the same rules.`, ''].join('\n')
}
