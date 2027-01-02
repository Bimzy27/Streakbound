import { joinFinds } from './quests'
import type { DateKey } from '../../lib/types'
import { hangs, learnt, made, topOf, TOPIC, TOPICS } from './workshop'
import { addDays, keyOf, range, weekStart } from '../../lib/dates'
import type { As, Deed, Game, Item, ItemSlot, Kind, Loot, Report, TradeId, Reward, Streak, View } from './types'
import { CLOVER, ITEM, ITEMS, POSITIONS, RARITIES, REALMS, RELICS, slotsFor, STARTER, WEIGHT } from './items'
import { charmed, type Facts, fitting, gather, layersOf, powerOf, strongest } from './layers'
import { type Kit, kitsIn } from './kits'
import { allItems, bothBusy, forgeOf, forges, gearOf, ownedItems, PIECES, rankOf, wear } from './gear'
import { bornAs, type RaceId } from './races'
import { ARMS, STANCE, by, type By, each, isArm, weakAt } from './stances'
import { armed, extra, goldOn, threeOn, toughOn } from './days'
import { hasTwist } from './laps'
import { joinRunes } from './runes'
import { joinSpells, learnAll as studySpells, scrollsLeft, spellsOf } from './spells'
import { canLearn, isOld, pointsLeft, renew, TALENT } from './talents'
import { joinSign, unsigned } from './signature'
import { DISHES, dishCost, goods, HALLS, hallCost, raise, season, sharpen, stock, store, toolCost, TRADES, tradeView, work } from './trades'
import { TUNING as T } from './tuning'
import { gemsIn, tokensOf } from './purse'
import { seed } from './luck'
import { digAll, joinDig, strikesOf } from './mine'
import { carve, firstGrove, heartFree, joinGrove, tend, TOTEMS, totemCost, waiting } from './grove'
import { baitOf, castAll, joinWater } from './water'
import { delveAll, firstDelve, type Hero as Fighter, joinDelve, keysOf, raidChests, raidHaul } from './dungeon'
import { isWar, warChests, warHaul } from './war'
import { duelOf, firstRivals, joinRivals } from './rivals'
import { firstWeekly, freshSigil, joinWeekly } from './weekly'
import { artOf, joinArtifact, stanceOf } from './artifact'
import { joinLooks, looked } from './wardrobe'
import { firstOath, joinOath, oathOf } from './oath'
import { canMarch, firstMarch, joinMarch, stepsOf } from './march'
import { canSet, type Setting } from './jewels'
import { awayBy, feedAll, joinPets, palOf, petsOf, treatsOf } from './pets'
import { bountyAt, firstHunt, hunted, huntPush, joinHunt } from './spoils'
import { bossesBefore, fallsBefore, fight, health, isBoss, lasts, mustHave, place, type Pace } from './waves'
import { allowed, alone, feathersBy, isFull, isOpen, timeToGo, keptByDays, keptOf, OTHERS, paceOf, reached, startWave } from './chapters'
import { canGrow, gift, joinTree } from './tree'
import { strict, teaches, TRACK, TRACKS } from './drills'
import { joinNews, knows } from './unlocks'
import { canAny, joinKeep } from './keep'
import { joinMonths } from '../../lib/chronicle'
import { monthEnd, monthStart } from '../../lib/rhythm'
import { inARow, tr } from '../../lib/words'
export { allItems, forgeOf, ownedItems, rankOf, takeOff, wear } from './gear'

export const blankGame = (): Game => ({ start: null, gold: 0, at: 0, acted: 0, worn: {}, days: {}, loot: {}, ledger: {}, guards: {}, forge: {}, run: { wave: 1, part: 0 }, climb: 0, tops: [], from: 0, feathers: 0, train: {}, study: {}, talents: {}, lab: null, trades: {}, tools: {}, halls: {}, dishes: {}, dig: null, grove: null, water: null, delve: null, march: null, oath: null, artifact: null, looks: null, rivals: null, weekly: null, pets: null, hunt: null, focus: '', feast: '' })
/** Fills in what a newer version added, and leaves out what is gone. */
export const fillGame = (g: Partial<Game> | undefined): Game => ({ ...blankGame(), ...(g && noPicks(g)) })
/** Hair and skin (look) and a way of fighting (path) could once be picked. Old saves and older apps still send them: they are ignored everywhere. */
export const noPicks = <T extends object>(g: T): Omit<T, 'look' | 'path'> => { const { look: _, path: _p, ...rest } = g as T & { look?: unknown; path?: unknown }; return rest }
export const begin = (g: Game, today: DateKey, now: number): Game => { const n = knows(settled(g, today, now)); return isOld(n) ? renew(n, gather(n, today).level) : n }
const settled = (g: Game, today: DateKey, now: number): Game => !g.start ? { ...g, start: today, at: now, gold: T.gold.startWith, worn: { ...STARTER, ...g.worn }, rules: 5, news: { hero: 2 } } : (g.rules ?? 1) >= 5 ? inPlace(g) : { ...((g.rules ?? 1) >= 4 ? inPlace(g) : (g.rules ?? 1) >= 2 ? threeArms(g, now) : fillBare(threeArms(g, now), today)), kept: keptByDays(g, gather(g, today).effort / T.fullDay), rules: 5 }
/** A device with an older app still puts a bow where the sword goes. */
const inPlace = (g: Game): Game => { const i = ITEM[g.worn.weapon ?? '']; return !i || i.slot === 'weapon' || !isArm(i.slot) ? g : { ...g, worn: { ...g.worn, weapon: best(g, 'weapon'), [i.slot]: i.id } } }
const best = (g: Game, slot: ItemSlot) => [...ownedItems(g)].map(id => ITEM[id]).filter(i => i.slot === slot).sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || (b.realm ?? 0) - (a.realm ?? 0))[0]?.id
/**
 * Heroes from before there were three stances carry one weapon. Its place in the other two is filled from the bag, and where nothing there is as good, one of the same quality
 * or the next one up is a present. All three keep the upgrades of the one he had, so nobody comes back weaker than he left.
 */
function threeArms(g: Game, now: number): Game {
  const had = ITEM[g.worn.weapon ?? ''] ?? ITEM.club, q = RARITIES.indexOf(had.rarity), up = forgeOf(g, had.id), own = ownedItems(g), gifts: string[] = []
  for (const slot of ARMS) if (q > 0 && ![...own].some(id => ITEM[id].slot === slot && RARITIES.indexOf(ITEM[id].rarity) >= q)) { const i = ITEMS.filter(i => i.slot === slot && i.realm === undefined && RARITIES.indexOf(i.rarity) >= q).sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity))[0]; if (i) gifts.push(i.id) }
  const n: Game = gifts.length ? { ...g, loot: { ...g.loot, stances: { items: gifts, gold: 0, at: now, v: 3 } } } : g, worn = { ...n.worn, ...Object.fromEntries(ARMS.map(a => [a, a === had.slot ? had.id : best(n, a)])) }, has = forges(n)
  return { ...n, worn, forge: { ...n.forge, ...Object.fromEntries(ARMS.filter(a => (has[a] ?? 0) < up).map(a => [worn[a]!, up])) } }
}
/** Old heroes come with four slots filled. The first time the new rules see one, the empty slots are filled from his bag. What he chose stays on. */
function fillBare(g: Game, today: DateKey): Game {
  const f = gather(g, today), score = fitting(f); let worn = g.worn
  for (const p of POSITIONS) { if (worn[p] || p === 'off' && bothBusy(worn)) continue; let top = score(worn), best = worn; for (const id of f.owned) if (slotsFor(ITEM[id]).includes(p) && !Object.values(worn).includes(id)) { const w = { ...worn, [p]: id }, n = score(w); if (n > top) { top = n; best = w } } worn = best }
  return { ...g, worn }
}

// ---- effort
/**
 * What each deed is worth today, in effort. A session of a weekly goal counts as much as any other habit of its day, and adds a little to the day as a whole:
 * less, the more the week asks for, so goals of so many times a week never beat habits for every day.
 */
export function worth(all: Deed[]): Map<string, number> {
  const deeds = all.filter(d => !d.small)
  const core = deeds.filter(d => !d.extra).length, did = deeds.filter(d => d.extra && d.part).length, week = deeds.find(d => d.week)?.week ?? 7, more = Math.min(T.extraDeed, T.extraSpare / Math.max(1, week - 7))
  const first = core ? T.fullDay : Math.max(T.extraAlone, Math.min(T.dayCap, Math.round(T.extraWeek / week))), share = (n: number) => core ? (first + n * more) / (core + n) : n ? (first + (n - 1) * more) / n : first
  return new Map(all.map(d => [d.id, d.small ? T.small.effort : d.extra && !d.part ? share(did + 1) : share(did)]))
}
export function effortOf(deeds: Deed[]) {
  const w = worth(deeds)
  return Math.min(T.dayCap, Math.round(deeds.reduce((a, d) => a + d.part * w.get(d.id)!, 0)))
}
function kindsOf(deeds: Deed[]) {
  const w = worth(deeds), k: Partial<Record<Kind, number>> = {}
  for (const d of deeds) if (d.part) k[d.kind] = Math.round((k[d.kind] ?? 0) + d.part * w.get(d.id)!)
  return k
}
/**
 * Writes down what was done, and spends it: a finished habit pushes him ahead at once and shortens his study.
 * Today follows the ticks both ways, though a surge is only paid once. Earlier days can only grow, so editing or
 * deleting a habit never takes away what was earned. A past day on which nothing was due is written down as rest. Returns the same object when nothing changed.
 */
export function settle(g: Game, deedsOn: (d: DateKey) => Deed[], today: DateKey, now: number): Game {
  if (!g.start) return g
  const from = addDays(today, -T.backfillDays), change: Game['days'] = {}
  // A past day never falls, so a tick that is moved from day to day would pay on each of them: a weekly goal pays for as many days of its week as it has, a monthly one for as many of its month.
  const paidIn = ({ id, month }: Deed, d: DateKey) => { const w = weekStart(d); return (month ? range(monthStart(d), monthEnd(d)) : range(w, addDays(w, 6))).filter(k => k !== d && (change[k] ?? g.days[k])?.x?.includes(id)).length }
  let fresh = 0, crowned = 0
  for (const d of range(from > g.start ? from : g.start, today)) {
    const old = g.days[d], deeds = deedsOn(d).filter(x => !(x.extra && x.part && x.times) || paidIn(x, d) < x.times), e = effortOf(deeds)
    if (d < today && !e && !old?.e && !old?.r && deeds.every(x => x.free)) { change[d] = old ? { ...old, r: 1 } : { e: 0, p: 0, b: 0, r: 1 }; continue }
    const news = !old ? e > 0 : d === today ? e !== old.e : e > old.e
    if (!news && (!old || old.k || !e)) continue
    const paid = old?.b ?? 0, end = news ? e : old!.e
    fresh += Math.max(0, end - paid); if (paid < T.fullDay && end >= T.fullDay) crowned++; const x = [...new Set([...d < today && old?.x || [], ...deeds.filter(x => x.extra && x.part).map(x => x.id)])]; change[d] = { e: end, p: old?.p ?? 0, b: Math.max(paid, end), k: kindsOf(deeds), ...(x.length && { x }) }
  }
  // A wave he reached by fighting alone opens things too, without waiting for the next habit.
  if (!Object.keys(change).length) { const b = bank(g, now).game, n = openCrafts(b, today); return n === b ? g : n }
  let n: Game = { ...bank(g, now).game }
  n = { ...n, days: { ...n.days, ...change }, lab: n.lab && fresh ? { ...n.lab, until: n.lab.until - fresh / T.fullDay * T.study.habitHours * HOUR } : n.lab }
  const plume = fresh ? gift(n, 'plume') - gift({ ...n, worn: undefined }, 'plume') : 0; if (plume > 0) n = { ...n, quill: (n.quill ?? 0) + fresh * plume }
  n = openCrafts(n, today); n = hunted(n, fresh * (1 + +hasTwist(n.run.wave, 'spoils') + extra(n, today, 'spoils'))); const f = gather(n, today), p = powerOf(f), { power } = p
  if (change[today]) n.days[today] = { ...n.days[today], p: power }
  return finishLab(fresh ? { ...n, trades: work(f, fresh / T.fullDay * T.trades.habit * (1 + gift(n, 'hours')) * (1 + +hasTwist(n.run.wave, 'goods') + extra(n, today, 'goods'))), ...push(today, crowned && gift(n, 'word') ? { ...n, run: { ...n.run, word: true } } : n, (surgeOf(f, p.surge) * fresh / T.fullDay + crowned * gift(n, 'crown')) * 3600, p.might, p.bosses, rateOf(f, power, p.gold)) } : n, now)
}

/**
 * Gives a profession that has just opened its own beginnings, with a little to do right away. Only effort from here on counts for it, so an old hero
 * keeps every level and every good but is not handed hundreds of strikes at once.
 */
function openCrafts(g: Game, day: DateKey): Game {
  const mine = isOpen(g, 'mine'), wood = isOpen(g, 'wood'), fish = isOpen(g, 'fish'), delve = isOpen(g, 'dungeons'), march = !g.march && reached(g, 'march'), oath = !g.oath && reached(g, 'oath'), rivals = !g.rivals && reached(g, 'rivals'), weekly = !g.weekly && reached(g, 'weekly'), hunt = !g.hunt && isOpen(g, 'hunt'); if (!(hunt || march || oath || rivals || weekly || !g.dig && mine || !g.grove && wood || !g.water && fish || !g.delve && delve)) return g
  const { effort } = gather(g, day)
  return { ...g, hunt: g.hunt ?? (hunt ? firstHunt(g) : null), dig: g.dig ?? (mine ? { from: effort - T.dig.start * T.dig.effort, spent: 0, floor: 1, open: 0, stones: {} } : null), grove: g.grove ?? (wood ? firstGrove(effort) : null), water: g.water ?? (fish ? { from: effort - T.water.start * T.water.effort, spent: 0, log: {} } : null), delve: g.delve ?? (delve ? firstDelve(effort) : null), march: g.march ?? (march ? firstMarch(effort) : null), oath: g.oath ?? (oath ? firstOath() : null), rivals: g.rivals ?? (rivals ? firstRivals(day) : null), weekly: g.weekly ?? (weekly ? firstWeekly(day) : null) }
}

// ---- the clock
const HOUR = 3600_000
const surgeOf = (f: Facts, by: number) => T.surgeHours * by * (1 + (f.relics.glass ?? 0) * .1 + made(f.g, 'push')) * (1 + huntPush(f.g)) * (1 + looked(f.g, 'push')) * (hasTwist(f.g.run.wave, 'push') ? 1 + T.laps.push : 1)
const awayOf = (f: Facts) => T.gold.away + Math.min(24, (f.relics.lantern ?? 0) * 2) + gift(f.g, 'away') + awayBy(f)
const rateOf = (f: Facts, power: number, by: number) => T.gold.base * by * (power / 100) ** T.gold.power * (1 + (f.relics.coin ?? 0) * .1 + made(f.g, 'gold'))
/** How fast waves go by on a day: his own pace, and what is different on the three days of a month (days.ts). */
const paceAt = (g: Game, day: DateKey): Pace => { const p = paceOf(g); return { ...p, tough: toughOn(threeOn(g, day)), rend: p.rend + extra(g, day, 'wounds') } }
/** What the twist of a realm adds to the gold of a wave (laps.ts). */
const boonAt = (wave: number, hours: number, won: boolean, jack: number, purse: number) => isBoss(wave) ? won && hasTwist(wave, 'giants') ? (T.laps.bounty - 1) * purse : 0 : wave % 5 === 0 && hasTwist(wave, 'hoard') ? (T.laps.hoard - 1) * (hours + (won ? jack : 0)) : 0
function push(day: DateKey, g: Game, secs: number, power: By, boss: By, rate: number, solo = false) {
  const on = threeOn(g, day); power = armed(power, on); boss = armed(boss, on); rate *= goldOn(on); let more = 0; const jack = T.gold.perWave * (1 + gift(g, 'jack')), purse = T.gold.perBoss * (1 + gift(g, 'purse'))
  const { waves, bosses, ...run } = fight(g.run, secs, power, boss, paceAt(g, day), solo, (wave, s, won, down) => { const b = bountyAt(g, wave, down); if (b) more += b * (s / 3600 + (won && !isBoss(wave) ? jack : 0)); if (!down) more += boonAt(wave, s / 3600, won, jack, purse) }), r = { waves, bosses }
  return { run, gold: g.gold + rate * (more + secs / 3600 + (r.waves - r.bosses) * jack + r.bosses * purse) }
}
const finishLab = (g: Game, now: number): Game => g.lab && g.lab.until <= now ? { ...g, lab: null, study: { ...g.study, [g.lab.id]: (g.study[g.lab.id] ?? 0) + 1 } } : g
/**
 * Works out the fight up to now. It gives the same answer however often it is asked, so screens can call it every second
 * and nothing needs saving until the person does something. Each day is fought with that day's spirit.
 */
export function bank(g: Game, now: number): { game: Game; report: Report } {
  const none = { hours: 0, waves: 0, bosses: 0, gold: 0 }
  if (!g.start || !g.at || now <= g.at) return { game: g, report: none }
  let n = g, t = g.at
  const end = Math.min(now, g.at + awayOf(gather(g, keyOf(new Date(g.at)))) * HOUR)
  while (t < end) {
    const day = new Date(t), midnight = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime(), stop = Math.min(end, midnight, n.lab && n.lab.until > t ? n.lab.until : Infinity)
    n = openCrafts(n, keyOf(day)); const f = gather(n, keyOf(day)), { power, might, bosses, gold } = powerOf(f)
    n = finishLab({ ...n, trades: work(f, (stop - t) / HOUR), ...push(keyOf(day), n, (stop - t) / 1000 * alone(n, keyOf(day)), might, bosses, rateOf(f, power, gold), true) }, stop); t = stop
  }
  const title = rankOf(n.worn, n.title).n; n = finishLab({ ...n, at: now, ...(title && { title }) }, now)
  return { game: n, report: { hours: (end - g.at) / HOUR, waves: n.run.wave - g.run.wave, bosses: bossesBefore(n.run.wave) - bossesBefore(g.run.wave), gold: Math.floor(n.gold - g.gold) } }
}

// ---- costs
export const levelNow = (g: Game) => gather(g, Object.keys(g.days).sort().pop() ?? g.start ?? '2000-01-01').level
/** The highest upgrade his level allows. */
export const capOf = (g: Game, what: keyof typeof T.cap) => T.cap[what](levelNow(g))
/** The level that allows the upgrade after the n-th one, or null when there is none. */
export const levelFor = (what: keyof typeof T.cap, n: number) => { for (let l = 1; l < 200; l++) if (T.cap[what](l) > n) return l; return null }
/** An upgrade costs the same whatever is in the slot. A small slot is cheaper. */
export const forgeCost = (i: Pick<Item, 'slot'>, forge: number, g: Pick<Game, 'tree'> = {}) => Math.max(5, Math.round(T.forge.gold * WEIGHT[i.slot] * T.forge.goldGrows ** forge * (1 - gift(g, 'forge')) / 5) * 5)
export const oreCost = (i: Pick<Item, 'slot'>, forge: number, g: Pick<Game, 'tree'> = {}) => forge < T.forge.oreFrom ? 0 : Math.round((1 - gift(g, 'thrift')) * T.forge.ore * WEIGHT[i.slot] * T.forge.oreGrows ** (forge - T.forge.oreFrom))
/** id: which of the trainer's drills. The later one opens, the more it costs. */
export const trainCost = (n: number, g: Pick<Game, 'tree'> = {}, id = 'might') => Math.round(T.train.cost * TRACK[id].price * T.train.grows ** n * Math.min(1, T.train.first * T.train.steps ** n) * (1 - gift(g, 'haggle')))
/** row: how deep in the workshop it hangs. Each row costs more and takes longer. */
export const studyCost = (n: number, row = 0) => Math.round(T.study.gold * T.study.price[row] * T.study.grows ** n / 5) * 5
export const studyHours = (n: number, g: Pick<Game, 'tree'> = {}, row = 0) => T.study.time[row] * T.study.hours[Math.min(n, T.study.hours.length - 1)] * (1 - gift(g, 'scholar'))

// ---- rewards. Each source lists what has been earned. Add a source to layer in a new kind of reward.
export const HERO = 'hero-0'
type Source = (f: Facts, streaks: Streak[]) => Reward[]
const effortChests: Source = f => f.effort <= 0 ? [] : Array.from({ length: 1 + Math.floor(f.effort / T.effortPerChest) }, (_, i) => ({ id: `chest-${i}`, grade: 'chest' as const, title: i ? tr('Chest@reward') : tr('First chest'), why: i ? tr('For the habits you kept') : tr('For your first step') }))
/** For making the hero: one piece that is seen at once and that none of the first finds repeats. Heroes from before it have long been dressed. */
const heroChest: Source = f => f.g.news?.hero ? [{ id: HERO, grade: 'chest', title: tr('Hero’s chest'), why: tr('For creating your hero') }] : []
/** Anyone can make as many habits as they like, or delete one and make it again, so each length of streak pays only so many times. */
const streakChests: Source = (f, streaks) => {
  const all = streaks.flatMap(s => (s.unit === 'day' ? T.streakDays : s.unit === 'week' ? T.streakWeeks : T.streakMonths).filter(n => s.best >= n).map(n => ({ id: `streak-${s.id}-${n}`, grade: 'streak' as const, title: tr('Streak chest'), why: inARow(s.name, n, s.unit) }))), had = Object.keys(f.g.loot).filter(id => id.startsWith('streak-')), left = new Map<string, number>()
  return all.filter(r => {
    if (f.g.loot[r.id]) return true
    const n = r.id.slice(r.id.lastIndexOf('-')), free = left.get(n) ?? T.streakMost - had.filter(id => id.endsWith(n)).length
    left.set(n, free - 1); return free > 0
  })
}
/** A streak built up again after a break, which is no record and would bring nothing. Each length pays once in a while, for whichever habit got there first. */
const comebackChests: Source = (f, streaks) => T.comeback.days.flatMap(([n]) => {
  const far = (a: DateKey, b: DateKey) => range(...([a, b].sort() as [DateKey, DateKey])).length > T.comeback.every, paid = Object.keys(f.g.loot).filter(id => id.startsWith('back-') && id.endsWith(`-${n}`)).map(id => id.slice(5, 15))
  const r = streaks.flatMap(s => (s.back ?? []).filter(b => b.n >= n && b.was >= n && b.from >= (f.g.start ?? '') && b.from > addDays(f.day, -T.comeback.back)).map(b => ({ ...b, name: s.name }))).sort((a, b) => a.from < b.from ? -1 : 1).find(b => paid.every(d => far(d, b.from)))
  return r ? [{ id: `back-${r.from}-${n}`, grade: 'streak' as const, title: tr('Comeback chest'), why: tr('{habit}: {n} days in a row again', { habit: r.name, n }) }] : []
})
/** Every boss that falls for good, the first time it does. On a later climb the ones he has beaten before only pay gold on the way past. */
const bossChests: Source = f => [...f.g.tops, f.g.run.wave].flatMap((wave, climb, all) => Array.from({ length: fallsBefore(wave) }, (_, i) => i).slice(fallsBefore(Math.max(1, ...all.slice(0, climb)))).map(i => ({ id: `b${climb}-${i + 1}`, grade: 'boss' as const, title: bossAt(i + 1), why: tr('Wave {n}', { n: (i + 1) * T.wave.perFall }) })))
/** What a full chapter leaves behind. */
const chapterChests: Source = f => (f.g.chapters ?? []).filter(c => isFull(c)).map(c => ({ id: `chapter-${c.c}`, grade: 'streak' as const, title: tr('Spoils of ascension {n}', { n: c.c + 1 }), why: tr('{n} feather|{n} feathers', { n: c.f }) }))
export const SOURCES: Source[] = [heroChest, f => raidChests(f.g), f => warChests(f.g), chapterChests, bossChests, effortChests, streakChests, comebackChests]
const PER = T.wave.fallsPerRealm
export const realmAt = (n: number) => Math.floor((n - 1) / PER) % REALMS.length
export const bossAt = (n: number) => REALMS[realmAt(n)].bosses[(n - 1) % PER]

/** Which line of the odds a chest is filled by: how many full days it took to earn it. Streaks are a line ahead. What a chapter leaves is not, because chapters start in the first week. */
export function oddsFor(r: Reward, g: Game) {
  const days = r.grade === 'chest' ? +r.id.split('-')[1] * T.effortPerChest / T.fullDay : Object.values(g.days).reduce((a, d) => a + d.e, 0) / T.fullDay
  let n = 0; while (T.odds[n + 1] && days >= T.odds[n + 1][0]) n++
  return T.odds[Math.min(T.odds.length - 1, n + (r.grade === 'streak' && !r.id.startsWith('chapter-') ? 1 : 0))][1]
}
/** The quality he already has for a slot, as a place in RARITIES. With two fingers and two pockets the lesser one counts. */
function having(owned: Iterable<string>) {
  const q: Partial<Record<ItemSlot, number[]>> = {}; for (const id of owned) (q[ITEM[id].slot] ??= []).push(RARITIES.indexOf(ITEM[id].rarity))
  return (s: ItemSlot) => (q[s] ?? []).sort((a, b) => b - a)[slotsFor({ slot: s }).length - 1] ?? -1
}
/** The finds of a quality that do the most for him as he stands there now. In the first weeks, where none of them can be felt, the ones a quality further. */
function felt(g: Game, from: Item[], q: number, young: boolean): Item[] {
  const f = gather(g, Object.keys(g.days).sort().pop() ?? g.start ?? ''), fit = fitting({ ...f, owned: new Set([...f.owned, ...from.map(i => i.id)]) }), was = fit(g.worn), at = (n: number) => from.filter(i => i.rarity === RARITIES[n]).map(i => ({ i, by: fit(wear(g, i.id).worn) / was - 1 })), top = (l: { by: number }[]) => Math.max(...l.map(x => x.by))
  let l = at(q); if (young && q < RARITIES.indexOf(T.aim.most) && top(l) < T.aim.felt) { const more = at(q + 1); if (more.length && top(more) > top(l)) l = more }
  const most = top(l); return l.filter(x => x.by >= (most > 0 ? most * T.aim.near : most)).map(x => x.i)
}
/**
 * Decides what is inside. The same reward gives the same thing on every device. A chest holds one find at most, and it is made to matter:
 * better than what he has, and among the ones that do the most for him. Only when nothing better is left does it fill the collection.
 */
export function roll(r: Reward, g: Game, now: number): Loot {
  if (r.grade === 'daily') return { items: [], gold: 0, gems: gemsIn(r, g), at: now, v: 3 }
  if (r.grade === 'raid') { const f = gather(g, keyOf(new Date(now))), p = powerOf(f); return { items: [], ...(isWar(r.id) ? warHaul(f, rateOf(f, p.power, p.gold), r.id) : raidHaul(f, rateOf(f, p.power, p.gold), r.id.slice(5))), at: now, v: 3 } }
  const owned = ownedItems(g), rnd = seed(`${r.id}/${g.start}`), has = having(owned), one = <X,>(l: X[]): X | undefined => l[Math.floor(rnd() * l.length)], n = +r.id.split('-').pop()!
  const least = (l: Item[]) => { const low = Math.min(...l.map(i => has(i.slot))); return l.filter(i => has(i.slot) === low) }
  const rich = (1 + gift(g, 'coffers')) * (1 + looked(g, 'chest'))
  if (r.id === HERO) return { items: [T.heroFind], gold: 0, at: now, v: 3 }
  if (r.grade === 'boss') {
    // One piece of the realm's set. What the other laps and bosses left behind comes later.
    const left = ITEMS.filter(i => i.realm === realmAt(n) && !owned.has(i.id)), own = left.filter(i => PIECES[(n - 1) % PER].includes(i.slot)), piece = one(least(own.length ? own : left))
    return { items: piece ? [piece.id] : [], relic: RELICS[r.id === 'b0-1' ? 0 : Math.floor(rnd() * RELICS.length)].id, gold: Math.round(T.bossGold * T.bossGoldGrows ** n * rich), gems: T.gems.boss, at: now, v: 3 }
  }
  if (r.id.startsWith('back-')) { const b = T.comeback.days.find(([d]) => d === n)![1]; return { items: [], gold: b.gold * rich, gems: b.gems, mats: goods({ g, level: levelNow(g) }, b.hours), at: now, v: 3 } }
  // A chapter's chest is a streak chest of the best kind, with a relic on top.
  const told = r.id.startsWith('chapter-'), more = 1 + gift(g, 'trunk'), gold = rich * (told ? T.chapter.gold * more : r.grade === 'streak' ? T.streakGold : T.chestGold), luck = Object.values(g.loot).filter(l => l.relic === 'clover').length * charmed(g), know = { g, level: levelNow(g) }
  if (!told && r.grade === 'streak' && n < T.streakFind) return { items: [], gold, mats: goods(know, T.chestHours.streak), at: now, v: 3 }
  const first = /^chest-/.test(r.id) ? ITEM[T.firstFinds[n]] : undefined; if (first && !owned.has(first.id) && RARITIES.indexOf(first.rarity) > has(first.slot)) return { items: [first.id], gold, at: now, v: 3 }
  const all = ITEMS.filter(i => i.realm === undefined && !owned.has(i.id)), full = bothBusy(g.worn), arm = stanceOf(g) && STANCE[stanceOf(g)!].arm, better = all.filter(i => i.slot !== arm && RARITIES.indexOf(i.rarity) > has(i.slot) && !(full && i.slot === 'off'))
  // The first finds are fixed (T.firstFinds). After them every third one is a weapon for a stance that still fights with what it had on the first day, or with something two qualities behind the best of the three. So nobody waits long for the three of them and their spells, and none falls far behind.
  const top = Math.max(...ARMS.map(a => has(a)))
  const arms = /^chest-/.test(r.id) && n % 3 === 0 ? better.filter(i => isArm(i.slot) && (!has(i.slot) || has(i.slot) <= top - 2)) : [], from = arms.length ? arms : better.length ? better : all
  const chance = oddsFor(r, g), odds = RARITIES.map((k, i) => (chance[k] ?? 0) * (1 + luck * CLOVER * (i - 1))); let x = rnd() * odds.reduce((a, b) => a + b, 0), pick = odds.findIndex(o => o > 0 && (x -= o) < 0); if (pick < 0) pick = odds.length - 1
  // Nothing of that quality would help him: then it is the next one up that does, or the best of what is left.
  const q = RARITIES.map((_, i) => i).filter(i => from.some(y => y.rarity === RARITIES[i])), rarity = RARITIES[q.find(i => i >= pick) ?? q[q.length - 1]]
  const item = one(felt(g, from, RARITIES.indexOf(rarity), better.length > 0 && Object.values(g.days).reduce((a, d) => a + d.e, 0) < T.aim.days * T.fullDay)), extra = r.grade === 'streak' || !item ? goods(know, told ? T.chapter.hours * more : item ? T.chestHours.streak : T.chestHours.empty) : undefined, relic = told ? RELICS[Math.floor(rnd() * RELICS.length)].id : undefined
  return { items: item ? [item.id] : [], gold: item ? gold : gold * T.nothingNew, ...(relic && { relic }), ...(extra && { mats: extra }), at: now, v: 3 }
}

// ---- everything the screens need
// The best outfit is only looked for when something about it changed, not every second.
let last: { key: string; worn: Game['worn'] } | null = null
function bestOutfit(f: Facts): Game['worn'] {
  const { worn, forge, loot, talents, train, study, tree, vow, climb, spells, runes, artifact } = f.g, key = JSON.stringify([worn, forge, Object.keys(loot).length, talents, train, study, tree, vow, climb, spells, runes, artifact, f.level, [...f.owned], fallsBefore(f.best)])
  return (last?.key === key ? last : last = { key, worn: strongest(f) }).worn
}
const sameOutfit = (a: Game['worn'], b: Game['worn']) => { const list = (w: Game['worn']) => Object.values(w).filter(Boolean).sort().join(); return list(a) === list(b) }
/** What waits to be done in each profession. */
const craftsOf = (f: Facts): Record<TradeId, number> => ({ mine: strikesOf(f), wood: waiting(f), fish: baitOf(f) })
function readyOf(g: Game, f: Facts, ascend: number, rate: number): Record<string, boolean> {
  return {
    gear: !kitsIn(g.worn).some(k => k.n >= 6) && !sameOutfit(bestOutfit(f), g.worn) /* a set worn for what it does is a choice, so nothing nags about it */ || Object.values(g.worn).some(id => id && upgrade(g, id) !== g), talents: unsigned(g, f.level).length > 0 || pointsLeft(g, f.level) > 0 && Object.keys(TALENT).some(id => canLearn(g, id, f.level)),
    train: TRACKS.some(t => train(g, t.id) !== g), trades: tradeAll(g, f) !== g || Object.values(craftsOf(f)).some(Boolean) || TRADES.some(t => canSet(g, t.id)), keep: canAny(g), dungeons: keysOf(f) > 0 || !!g.delve?.on, march: canMarch(f), oath: !!g.oath && (oathOf(f, rate)?.can ?? Object.keys(g.oath.done).length < 3), artifact: isOpen(g, 'artifact') && (!g.artifact || (artOf(f)?.left ?? 0) > 0), rivals: !!duelOf(g, f.day)?.ready, weekly: freshSigil(g), pets: feedAll(f) !== g || Object.values(g.pets?.own ?? {}).some(x => !x.met) || Object.keys(g.pets?.own ?? {}).some(id => canSet(g, `pet-${id}` as Setting)), study: isOpen(g, 'study') && TOPICS.some(t => study(g, t.id, 0) !== g), spells: isOpen(g, 'spells') && spellsOf(f).some(s => s.can || !s.rune && !!s.runes?.some(r => r.can)), feathers: timeToGo(g, (f.effort - g.from) / T.fullDay) && ascend > 0 || canGrow(g)
  }
}
/** What is worth a gold mark on its tile: something new, or something only he can decide. Chores are none of it, because making camp does them all (camp.ts). */
function marksOf(g: Game, f: Facts, ready: Record<string, boolean>): Record<string, boolean> {
  return { gear: fits(f) !== g, talents: unsigned(g, f.level).length > 0 || ready.talents && !Object.keys(g.talents).length, feathers: ready.feathers, artifact: ready.artifact && (!g.artifact || !Object.keys(g.artifact.tree).length), oath: ready.oath, rivals: ready.rivals, weekly: ready.weekly, pets: Object.values(g.pets?.own ?? {}).some(x => !x.met) || petsOf(f).some(p => p.next?.can) }
}
/** His strongest outfit on him. A set that is worn for what it does stays on, because that was a choice. */
function fits(f: Facts): Game { if (kitsIn(f.g.worn).some(k => k.n >= 6)) return f.g; const worn = bestOutfit(f); return sameOutfit(worn, f.g.worn) ? f.g : { ...f.g, worn } }
export const bestFit = (g: Game, day: DateKey): Game => fits(gather(g, day))
/** Where he stands with the next boss. What it takes is told in his everyday Power, so the two numbers can be held side by side: power against bosses makes the boss's smaller. */
function standing(g: Game, day: DateKey, power: number, might: By, bosses: By): Pick<View, 'at' | 'boss' | 'down' | 'duel' | 'must' | 'strong'> {
  const { run } = g, p = paceAt(g, day), { boss: on, ...at } = place(run, might, p), next = Math.ceil(run.wave / T.wave.perBoss) * T.wave.perBoss, boss = by(bosses, next), least = mustHave(next, isBoss(run.wave) ? run.part : 0, p), strong = boss >= least, must = Math.ceil(least * power / boss)
  return { at, boss: on, down: !!run.down, duel: on ? health(run, bosses, p) : null, must: strong ? Math.min(must, power) : Math.max(must, power + 1), strong }
}
/** Where he will be seen at that moment, for the widget. */
export function seen(g: Game, day: DateKey) { if (!isBoss(g.run.wave)) return g.run; const s = powerOf(gather(g, day)), three = threeOn(g, day), p = paceAt(g, day), { boss: on, ...at } = place(g.run, armed(s.might, three), p); return on ? { wave: at.wave, part: 1 - health(g.run, armed(s.bosses, three), p).foe } : at }
/** Goes back to the boss that threw him back, strong enough or not. */
export const retry = (g: Game): Game => g.run.down ? { ...g, run: { wave: g.run.wave, part: g.run.part } } : g
export function view(g: Game, streaks: Streak[], today: DateKey): View {
  const f = gather(g, today), p = powerOf(f), { power, stances } = p, three = threeOn(g, today), might = armed(p.might, three), bosses = armed(p.bosses, three), gear = gearOf(g, f.owned, f.level, 1), { wave, part } = g.run, next = Math.ceil(wave / T.wave.perFall), tier = T.swordDays.filter(n => f.active >= n).length
  const told = (f.effort - g.from) / T.fullDay, ascend = isOpen(g, 'feathers') ? Math.floor((g.climb ? 0 : T.feathers.first) + feathersBy(g, told) * (T.feathers.each + (wave / T.feathers.per) ** T.feathers.steep)) : 0, full = f.effort / T.fullDay, layers = layersOf(f, power), later = [...layers.filter(l => !l.open), ...OTHERS.filter(o => !isOpen(g, o.id)).map(o => ({ ...o, opens: T.opens[o.id] }))].sort((a, b) => a.opens - b.opens), shut = later[0], pets = petsOf(f), pal = palOf(g)
  const ready = readyOf(g, f, ascend, Math.round(rateOf(f, power, p.gold)))
  const where = standing(g, today, power, might, bosses), stance = three?.only ?? weakAt(where.at.wave)
  return {
    level: f.level, into: f.into, need: T.xpToNext(f.level), power, bossPower: Math.round(by(bosses, Math.ceil(wave / T.wave.perBoss) * T.wave.perBoss)), layers, sheet: stances[stance].sheet, stances, stance, spells: spellsOf(f), scrolls: scrollsLeft(f), gear: Math.round(gear.points), sets: gear.sets, kits: gear.kits, points: pointsLeft(g, f.level), flame: f.flame, boost: f.flame * T.flame.perDay + (f.held.quill ?? 0) * .04, effort: g.days[today]?.e ?? 0, active: f.active, tier, nextTier: T.swordDays[tier] ?? null,
    wave, part, best: f.best, ...where, weak: three?.only ?? null, secs: lasts(wave, might, bosses, paceAt(g, today)) / alone(g, today), realm: realmAt(next), lap: Math.floor((next - 1) / (PER * REALMS.length)), foe: bossAt(next),
    rewards: SOURCES.flatMap(x => x(f, streaks)).filter(r => !g.loot[r.id]), toChest: T.effortPerChest - f.effort % T.effortPerChest, rate: Math.round(rateOf(f, power, p.gold)), away: awayOf(f), surge: surgeOf(f, p.surge),
    combos: T.combos.filter(([, l]) => f.level >= l).map(([n]) => n), owned: f.owned, relics: f.held, charms: f.relics, mastery: f.mastery, keys: keysOf(f), steps: stepsOf(f), pets, treats: treatsOf(f), pal: pal && { id: pal, level: pets.find(p => p.pet.id === pal)!.level, form: pets.find(p => p.pet.id === pal)!.form }, artifact: artOf(f), trades: tradeView(f), crafts: craftsOf(f), feast: f.feast, ascend, full, told, next: shut ? { id: shut.id, name: shut.name, wave: shut.opens } : null,
    ahead: [...later.map(x => ({ id: x.id, name: x.name, wave: x.opens })), ...TRACKS.filter(t => !teaches(g, t)).map(t => ({ id: t.id, name: t.name, wave: t.opens, drill: true as const }))].filter(x => x.wave > f.best).sort((a, b) => a.wave - b.wave), ready, marks: marksOf(g, f, ready)
  }
}

// ---- what the person can do. Call bank() first, so time already fought is not paid at the new strength.
export const open = (g: Game, r: Reward, now: number): Game => { if (g.loot[r.id]) return g; const l = roll(r, g, now); return { ...g, gold: g.gold + l.gold, trades: store(g, l.mats), loot: { ...g.loot, [r.id]: l } } }
/**
 * Who he is. This is chosen once: after that another people, on either side, costs a streak pause. Only who played before there were twelve peoples changes once for free (freeSwap). How he fights is not asked, it follows his gear.
 * The line in the ledger is named after which change it is, so two devices that both make it pay once.
 */
export function become(g: Game, race: RaceId, now: number, as: As = bornAs(race)): Game {
  if (!g.race) return { ...g, race, as, ledger: { ...g.ledger, swap: { at: now } } }
  const n = (g.remade ?? 0) + 1
  if (race !== g.race && freeSwap(g)) return { ...g, race, as, remade: n, ledger: { ...g.ledger, swap: { at: now } } }
  return race === g.race || !tokensOf(g, 'pause') ? g : { ...g, race, as, remade: n, ledger: { ...g.ledger, [`become-${n}`]: { p: -1, at: now } } }
}
/** One change of people or side is free for every hero from before the six new peoples came. It never runs out. The line in the ledger says it was used, or that this hero could choose from all twelve. */
export const freeSwap = (g: Game) => !!g.race && !g.ledger.swap
/** Whether that still has to be said. It is said once. */
export const toldSwap = (g: Game, now: number): Game => ({ ...g, ledger: { ...g.ledger, 'swap-told': { at: now } } })
/** Man or woman, which is free to change at any time: it is a look and nothing else. */
export const turn = (g: Game, as: As): Game => ({ ...g, as })
/** His power in another outfit, for comparing before putting something on. */
export function trying(g: Game, today: DateKey): (worn: Game['worn']) => number { return fitting(gather(g, today)) }
export function upgrade(g: Game, id: string): Game {
  if (!ITEM[id]) return g // one from a newer version
  const n = forgeOf(g, id), cost = forgeCost(ITEM[id], n, g), ore = oreCost(ITEM[id], n, g)
  return n >= capOf(g, 'forge') || g.gold < cost || stock(g, 'mine') < ore || !allItems(g).has(id) ? g : { ...g, gold: g.gold - cost, trades: ore ? store(g, { mine: ore }, -1) : g.trades, forge: { ...g.forge, [id]: n + 1 } }
}
/** Upgrades what he wears, the cheapest first, for as long as gold and ore last. */
export function upgradeAll(g: Game): Game {
  for (let i = 0; i < 400; i++) { const next = Object.values(g.worn).filter(id => !!id).map(id => ({ id: id!, cost: forgeCost(ITEM[id!], forgeOf(g, id!), g) })).sort((a, b) => a.cost - b.cost).reduce((x, o) => x === g ? upgrade(g, o.id) : x, g); if (next === g) break; g = next }
  return g
}
/** Spends the timber, the fish and some gold where it is cheapest, so nobody has to go through three pages. only: just one profession. */
export function tradeAll(g: Game, f: Pick<Facts, 'level'>, only?: string): Game {
  const on = (id: string) => (!only || only === id) && isOpen(g, id), hall = T.cap.hall(f.level), low = (m: Record<string, number>, l: { id: string }[]) => [...l].sort((a, b) => (m[a.id] ?? 0) - (m[b.id] ?? 0))[0].id
  for (const t of TRADES) if (on(t.id)) for (let i = 0; i < 200; i++) { const n = sharpen(g, t.id, T.cap.tool(f.level)); if (n === g) break; g = n }
  if (on('wood')) for (let i = 0; i < 400; i++) { const n = raise(g, low(g.halls, HALLS), hall); if (n === g) break; g = n }
  if (on('wood')) g = carveAll(g, hall)
  if (on('fish')) for (let i = 0; i < 400; i++) { const n = season(g, low(g.dishes, DISHES), hall); if (n === g) break; g = n }
  return g
}
/** Does all there is to do in the professions, in a plain way, for whoever would rather not. only: just one of them. */
export function workAll(g: Game, today: DateKey, now: number, only?: TradeId): Game {
  const does = (id: TradeId, f: (x: Facts) => Game) => { if (!only || only === id) g = f(gather(g, today)) }
  does('mine', digAll); does('wood', tend); does('fish', f => castAll(f, new Date(now).getHours())); return g
}
/** Turns heartwood into the totem that is furthest behind, for as long as it lasts. */
export function carveAll(g: Game, cap: number): Game {
  for (let i = 0; i < 400 && g.grove; i++) { const o = g.grove, id = [...TOTEMS].sort((a, b) => (o.totems[a.id] ?? 0) - (o.totems[b.id] ?? 0))[0].id, n = heartFree(o) < totemCost(o.totems[id] ?? 0) ? g : carve(g, id, cap); if (n === g) break; g = n }
  return g
}
/** What he brings to a dungeon: his longest running streak (lead in purse.ts, so a day saved by a shield counts), his Power and his gold an hour. */
export const fighter = (v: Pick<View, 'power' | 'rate' | 'stances'>, streak: number): Fighter => ({ streak, power: v.power, rate: v.rate, might: each(s => v.stances[s.id].power) })
/** Uses every key in a plain way. */
export const delve = (g: Game, streak: number, today: DateKey, now: number): Game => delveAll(gather(g, today), fighter(view(g, [], today), streak), now)
export { dishCost, hallCost, toolCost }
export function train(g: Game, id: string): Game { const n = g.train[id] ?? 0, cost = trainCost(n, g, id); return !strict(g) || !teaches(g, TRACK[id]) || n >= capOf(g, 'train') || g.gold < cost ? g : { ...g, gold: g.gold - cost, train: { ...g.train, [id]: n + 1 } } }
/** Spends gold on whichever drill is cheapest, as long as there is any. */
export function trainAll(g: Game): Game {
  for (let i = 0; i < 2000; i++) { const cost = (id: string) => trainCost(g.train[id] ?? 0, g, id), t = TRACKS.filter(t => train(g, t.id) !== g).sort((a, b) => cost(a.id) - cost(b.id))[0]; if (!t) break; g = train(g, t.id) }
  return g
}
export function study(g: Game, id: string, now: number): Game {
  const t = TOPIC[id]; if (!t || g.lab || !hangs(g, t)) return g; const n = learnt(g, id), cost = studyCost(n, t.row)
  return n >= Math.min(topOf(t), capOf(g, 'study')) || g.gold < cost ? g : { ...g, gold: g.gold - cost, lab: { id, until: now + studyHours(n, g, t.row) * HOUR } }
}
/** Ends the chapter and begins the next one under a vow, with more feathers. The waves and the training start over, but for what the tree keeps. Everything else stays. */
export function ascend(g: Game, today: DateKey, vows: string[] = []): Game {
  const n = view(g, [], today).ascend, { effort } = gather(g, today), keep = gift(g, 'drill'), train = Object.fromEntries(Object.entries(g.train).map(([k, l]) => [k, Math.floor(l * keep + 1e-9)] as const).filter(([, l]) => l))
  return n < 1 ? g : { ...g, feathers: g.feathers + n, tops: [...g.tops, g.run.wave], climb: g.climb + 1, run: { wave: startWave(g), part: 0 }, train, from: effort, quill: 0, vow: allowed(g, vows, g.climb + 1), chapters: [...g.chapters ?? [], { c: g.climb, f: n, d: Math.floor((effort - g.from) / T.fullDay), v: g.vow ?? [] }] }
}
/** Spends every scroll in a plain way. */
export const spellAll = (g: Game, today: DateKey): Game => isOpen(g, 'spells') ? studySpells(gather(g, today)) : g
/** Puts on the strongest outfit he has. */
export const wearBest = (g: Game, today: DateKey): Game => { const f = gather(g, today), worn = bestOutfit(f); return sameOutfit(worn, g.worn) ? g : { ...g, worn } }

/**
 * Puts on what was just found, in whatever way makes him the strongest: as it is, or with other things from the bag that go with it. Never leaves him weaker: when nothing with it is better than what he wears now,
 * it stays in the bag and he comes back as he was. A whole set that is worn for what it does stays on.
 */
export function don(g: Game, ids: string[], today: DateKey): Game {
  const f = gather(g, today), fit = fitting(f), mine = ids.filter(id => f.owned.has(id) && !Object.values(g.worn).includes(id)); if (!mine.length) return g
  const ways = [mine.reduce((x, id) => wear1(x, id), g), ...mine.map(id => wear(g, id))].map(x => x.worn), best = kitsIn(g.worn).some(k => k.n >= 6) ? null : bestOutfit(f); if (best && mine.some(id => Object.values(best).includes(id))) ways.push(best)
  const [top] = ways.map(worn => ({ worn, n: fit(worn) })).sort((a, b) => b.n - a.n); return top.n > fit(g.worn) ? { ...g, worn: top.worn } : g
}
/** Why something found stays in the bag for now: the set it belongs to, when the whole of it would make him stronger than what he wears. null when it is only weaker. */
export function hope(g: Game, id: string, today: DateKey): { name: string; have: number } | null {
  const r = ITEM[id]?.realm; if (r === undefined || ITEM[id].grown) return null
  const set = ITEMS.filter(i => i.realm === r).map(i => i.id), fit = trying({ ...g, loot: { ...g.loot, hope: { items: set, gold: 0, at: 0 } } }, today), has = ownedItems(g)
  return fit(set.reduce(wear1, g).worn) > fit(g.worn) ? { name: REALMS[r].set, have: set.filter(x => has.has(x)).length } : null
}
/** Whether what was just found is among the first finds, which are put on by themselves. */
export const dresses = (g: Game) => Object.values(g.loot).reduce((n, l) => n + l.items.length, 0) <= T.dress

/** Puts on what he has of a set (kits.ts): all the armor, and a weapon, a necklace or something for the other hand only where that makes him stronger. */
export function wearSet(g: Game, kit: Kit, today: DateKey): Game {
  const f = gather(g, today), fit = fitting(f), mine = kit.items.filter(id => f.owned.has(id)), spare = (id: string) => ['weapon', 'ranged', 'magic', 'off', 'neck'].includes(ITEM[id].slot)
  let n = mine.filter(id => !spare(id)).reduce(wear1, g); for (const id of mine.filter(spare)) { const x = wear1(n, id); if (fit(x.worn) > fit(n.worn)) n = x }
  return sameOutfit(n.worn, g.worn) ? g : n
}
const wear1 = (g: Game, id: string) => Object.values(g.worn).includes(id) ? g : wear(g, id)

// ---- two devices
type Hero = Partial<Omit<Game, 'days' | 'loot' | 'forge' | 'ledger' | 'guards'>>
const most = (a: Record<string, number>, b: Record<string, number>) => { const m = { ...a }; for (const k in b) m[k] = Math.max(m[k] ?? 0, b[k]); return m }
/** Work never goes down. The store follows the device used last, because that is where goods were spent. */
const joined = (own: Game, other: Game): Game['trades'] => Object.fromEntries(TRADES.flatMap(({ id }) => { const a = own.trades[id], b = other.trades[id]; return a || b ? [[id, { w: Math.max(a?.w ?? 0, b?.w ?? 0), s: a && (own.acted !== other.acted || !b) ? a.s : Math.max(a?.s ?? 0, b?.s ?? 0) }]] : [] }))
/**
 * Both devices changed the hero. Keeps the choices of the one the person used last, and the progress of whichever got further.
 * Opening the app on a second device is not a choice, so it can never undo an outfit. Either device comes to the same answer.
 */
export function reconcile(mine: Game, remote: Hero): Hero {
  const now = Math.max(mine.at, remote.at ?? 0), a = bank(mine, now).game, b = bank({ ...fillGame(remote), days: mine.days, loot: mine.loot, forge: mine.forge }, now).game
  const order = (x: Game, y: Game) => (x.start ?? '9').localeCompare(y.start ?? '9') || y.acted - x.acted || y.climb - x.climb || y.run.wave - x.run.wave || y.run.part - x.run.part || JSON.stringify(x.run).localeCompare(JSON.stringify(y.run)) || JSON.stringify(x.worn).localeCompare(JSON.stringify(y.worn))
  const further = (x: Game, y: Game) => y.climb - x.climb || y.run.wave - x.run.wave || y.run.part - x.run.part
  const [own, other] = order(a, b) <= 0 ? [a, b] : [b, a], far = further(own, other) <= 0 ? own : other, study = most(own.study, other.study)
  const { days: _d, loot: _l, forge: _f, ledger: _e, guards: _g, ...hero } = own
  // Who he is follows the device where a pause was spent, so a change is never undone and never paid twice.
  const spent = (x: Game) => x.race ? x.remade ?? 0 : -1, who = spent(other) > spent(own) ? other : own, kept = [...new Set([...keptOf(own), ...keptOf(other)])].sort()
  return { ...hero, ...(who.race ? { race: who.race, ...(who.remade ? { remade: who.remade } : {}), ...(who === other && who.race !== own.race && { as: who.as }) } : {}), ...((own.rules || other.rules) && { rules: Math.max(own.rules ?? 1, other.rules ?? 1) }), ...(kept.length && { kept }), ...(far.vow && { vow: far.vow }), ...(far.chapters && { chapters: far.chapters }), ...((own.quill || other.quill) && { quill: own.climb === other.climb ? Math.max(own.quill ?? 0, other.quill ?? 0) : far.quill ?? 0 }), ...((own.news || other.news) && { news: joinNews(own.news, other.news) }), ...joinTree(own, other, far.feathers), ...joinFinds(own, other), ...((own.byname ?? other.byname) !== undefined && { byname: own.byname ?? other.byname }), ...((own.deeds || other.deeds) && { deeds: Math.max(own.deeds ?? 0, other.deeds ?? 0) }), ...((own.title || other.title) && { title: Math.max(own.title ?? 0, other.title ?? 0) }), gold: own.acted === other.acted && own.start === other.start ? Math.max(own.gold, other.gold) : own.gold, run: far.run, climb: far.climb, tops: far.tops, from: far.from, feathers: far.feathers, train: own.climb === other.climb ? most(own.train, other.train) : far.train, study, ...((own.sign || other.sign) && { sign: joinSign(own.sign, other.sign) }), ...((own.spells || other.spells) && { spells: joinSpells(own.spells, other.spells) }), ...((own.runes || other.runes) && { runes: joinRunes(own.runes, other.runes) }), tools: most(own.tools, other.tools), halls: most(own.halls, other.halls), dishes: most(own.dishes, other.dishes), trades: joined(own, other), dig: joinDig(own.dig, other.dig), grove: joinGrove(own.grove, other.grove), water: joinWater(own.water, other.water), delve: joinDelve(own.delve, other.delve), march: joinMarch(own.march, other.march), oath: joinOath(own.oath, other.oath), artifact: joinArtifact(own.artifact, other.artifact), looks: joinLooks(own.looks, other.looks), rivals: joinRivals(own.rivals, other.rivals), weekly: joinWeekly(own.weekly, other.weekly), ...((own.months || other.months) && { months: joinMonths(own.months, other.months) }), ...((own.keep || other.keep) && { keep: joinKeep(own.keep, other.keep) }), pets: joinPets(own.pets, other.pets), hunt: joinHunt(own.hunt, other.hunt), lab: own.lab && (study[own.lab.id] ?? 0) > (own.study[own.lab.id] ?? 0) ? null : own.lab }
}
