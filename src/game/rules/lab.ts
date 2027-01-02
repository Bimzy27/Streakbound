import { RACES } from './races'
import type { Guest } from './invite'
import { attuneAll, SPELLS } from './spells'
import { RUNES } from './runes'
import { topOf, TOPICS } from './workshop'
import type { DateKey, State } from '../../lib/types'
import { addDays, keyOf } from '../../lib/dates'
import { blank, fromTemplate, TEMPLATES } from '../../lib/store'
import { TRACKS } from './drills'
import { spellAll, ascend, bank, begin, blankGame, delve, open, settle, tradeAll, view, wearBest, workAll } from './game'
import { isFull, offers } from './chapters'
import { growAll, NODES } from './tree'
import { allItems, ownedItems } from './gear'
import { buyAll, workOn } from './camp'
import { build as raiseOn, buildAll, WORKS } from './keep'
import { carveNext, chaseAll, isChased } from './chase'
import { ITEM, ITEMS, KINDS, REALMS, RELICS, STARTER } from './items'
import { gather } from './layers'
import type { RaceId } from './races'
import { deedsOn, streaksOf } from './signals'
import { learnAll } from './talents'
import { signAll } from './signature'
import { settleRaid, weekOf } from './dungeon'
import { lead } from './purse'
import { mark } from './book'
import { FORTRESSES, marchAll } from './march'
import { effortFor, FOES, realmOf } from './spoils'
import { duelAll, firstRivals, monday } from './rivals'
import { firstWeekly, noteWeek, THEMES, themeOf } from './weekly'
import { artEffort, type ArtKind, artLevel, artOf, imbueAll, take as takeArtifact } from './artifact'
import { firstOath, forgeOath, noteDeed, OATHS, STEPS, swearTo, type OathKind } from './oath'
import { canSet, nextGem, setGem, type Setting } from './jewels'
import { seek } from './quests'
import { discover, evolveAll, feedAll, growthFor, PETS } from './pets'
import { TUNING as T } from './tuning'
import { DISHES, HALLS, TRADES } from './trades'
import { STONES, stonesFor } from './mine'
import { keepMonths } from '../../lib/chronicle'
import { TOTEMS } from './grove'
import { FISH } from './water'
import type { Game, Kind, Loot, March, Slot, TradeId, View } from './types'
import { fallsBefore } from './waves'

/**
 * What the test lab can do to a hero (../ui/Lab.tsx). Cheats write the same saved facts a player would leave behind, so every rule reads them as
 * usual. Profiles are played with the real rules from the first day on, so they follow by themselves when a number changes.
 */

// ---- cheats
/** Takes off what is no longer in the bag. */
const tidy = (g: Game): Game => { const o = allItems(g), worn = Object.fromEntries(Object.entries(g.worn).filter(([, id]) => id && o.has(id))) as Partial<Record<Slot, string>>; return { ...g, worn: { ...STARTER, ...worn } } }
/** Puts him at a wave. Going back also takes back the chests of bosses that now stand again, so they can be won once more. */
export function toWave(g: Game, wave: number): Game {
  const falls = fallsBefore(wave), loot = Object.fromEntries(Object.entries(g.loot).filter(([id]) => { const [climb, n] = id.split('-'); return climb !== `b${g.climb}` || +n <= falls }))
  return tidy({ ...g, run: { wave: Math.max(1, Math.floor(wave)), part: 0 }, loot })
}
/** Days that a change in today's habits can no longer rewrite. Cheated effort goes there. */
const settled = (today: DateKey) => addDays(today, -T.backfillDays)
/** Makes sure there is such a day, and says which one is the first. */
function past(g: Game, today: DateKey): [Game, DateKey] {
  const day = addDays(settled(today), -1), start = g.start && g.start < day ? g.start : day
  return [{ ...g, start, days: { ...g.days, [start]: g.days[start] ?? { e: 0, p: 0, b: 0, k: {} } } }, start]
}
/** Raises or lowers the effort of older days until they make this level. What was done in the last week always counts, so it cannot go below that. */
export function toLevel(g: Game, today: DateKey, level: number): Game {
  const [x, first] = past(g, today), cut = settled(today), old = Object.keys(x.days).filter(d => d < cut && (x.days[d].e || d === first)), at = (f: number): Game => ({ ...x, days: { ...x.days, ...Object.fromEntries(old.map(d => { const e = Math.round(Math.max(1, x.days[d].e) * f); return [d, { ...x.days[d], e, b: e }] })) } }), high = (f: number) => gather(at(f), today).level >= level
  let lo = 0, hi = 1; if (high(0)) return at(0)
  while (!high(hi)) { lo = hi; hi *= 2 }
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (high(mid)) hi = mid; else lo = mid }
  return at(hi)
}
/** Three seconds before this boss throws him back. Someone strong enough wins instead. */
export const toLoss = (g: Game): Game => ({ ...g, run: { wave: g.run.wave, part: g.run.part, f: T.duel.falls - 3 } })
/** The level of one kind of habit, such as Lifting. */
export function toMastery(g: Game, today: DateKey, kind: Kind, level: number): Game {
  const [x, first] = past(g, today), cut = settled(today), each = T.mastery.perDay / T.fullDay, days = { ...x.days }; let recent = 0
  for (const d in days) if (d >= cut) recent += (days[d].k?.[kind] ?? 0) * each; else if (days[d].k?.[kind]) days[d] = { ...days[d], k: { ...days[d].k, [kind]: 0 } }
  const need = T.mastery.step * level * (level + 1) / 2 + .001
  days[first] = { ...days[first], k: { ...days[first].k, [kind]: Math.max(0, need - recent) / each } }
  return { ...x, days }
}
const gift = (g: Game, name: string, l: Partial<Loot>): Game => { let n = 0; while (g.loot[`lab-${name}-${n}`]) n++; return { ...g, loot: { ...g.loot, [`lab-${name}-${n}`]: { items: [], gold: 0, at: g.at, v: 2, ...l } } } }
export const give = (g: Game, ids: string[]): Game => { const have = ownedItems(g), items = ids.filter(id => id in ITEM && !isChased(id) && !have.has(id)); return items.length ? gift(g, 'items', { items }) : g }
/** Old chests hold more than they say (see gear.ts), so what is left is written down again. */
export function take(g: Game, ids: string[]): Game {
  const left = [...ownedItems(g)].filter(id => !ids.includes(id)), loot = Object.fromEntries(Object.entries(g.loot).map(([k, l]) => [k, { ...l, v: 2, items: l.items.filter(i => !ids.includes(i)) }]))
  return tidy(give({ ...g, loot }, left))
}
export function toRelic(g: Game, id: string, level: number): Game {
  const loot = { ...g.loot }, have = Object.keys(loot).filter(k => loot[k].relic === id)
  for (const k of have.slice(level)) { const { relic: _, ...rest } = loot[k]; loot[k] = rest }
  let n: Game = { ...g, loot }; for (let i = have.length; i < level; i++) n = gift(n, `relic-${id}`, { relic: id })
  return n
}
export const toForge = (g: Game, ids: string[], level: number): Game => ({ ...g, forge: { ...g.forge, ...Object.fromEntries(ids.map(id => [id, level])) } })
/** Adds gems (g), shields (s) or pauses (p), or takes them away. */
export const toPurse = (g: Game, k: 'g' | 's' | 'p', by: number): Game => ({ ...g, ledger: { ...g.ledger, lab: { ...g.ledger.lab, [k]: (g.ledger.lab?.[k] ?? 0) + by, at: g.at } } })
/** The level of one profession. */
export const toTrade = (g: Game, id: TradeId, level: number): Game => { let w = 0; for (let n = 1; n < level; n++) w += T.trades.next(n); return { ...g, trades: { ...g.trades, [id]: { w, s: g.trades[id]?.s ?? 0 } } } }
export const toStock = (g: Game, id: TradeId, s: number): Game => ({ ...g, trades: { ...g.trades, [id]: { w: g.trades[id]?.w ?? 0, s } } })
/** Something to do in every profession that is open: that many strikes and bait, and trees that are fully grown. */
export function toCrafts(g: Game, today: DateKey, n: number): Game {
  const { effort } = gather(g, today)
  return { ...g, dig: g.dig && { ...g.dig, from: effort - (g.dig.spent + n) * T.dig.effort }, water: g.water && { ...g.water, from: effort - (g.water.spent + n) * T.water.effort }, delve: g.delve && { ...g.delve, from: effort - (g.delve.spent + n) * T.delve.effort }, march: toSteps(g, effort, n), grove: g.grove && { ...g.grove, trees: g.grove.trees.map(t => t && { ...t, at: effort - 16 * T.fullDay }) } }
}
/** As somebody who played before the six new peoples came: one free change, and the sheet that says so. */
export const toSwap = (g: Game): Game => { const { swap: _s, 'swap-told': _t, ...ledger } = g.ledger; return { ...g, ledger } }
/** So many steps for the march, which opens if it has not. */
export const toSteps = (g: Game, effort: number, n: number): March => { const m = g.march ?? { from: 0, spent: 0, fort: 0, way: [], siege: 0 }; return { ...m, from: effort - (m.spent + n) * T.fullDay } }
/** A step of the Oath Weapon with everything it asks for. all: every weapon finished. */
export const toOath = (g: Game, today: DateKey, step: number, now: number): Game => { const { effort } = gather(g, today), o = { ...g.oath ?? firstOath() }, kind = (o.kind || OATHS.find(k => !o.done[k.id])?.id || '') as OathKind | ''; return kind ? { ...g, gold: Math.max(g.gold, 1e9), oath: { ...o, kind, step: Math.min(STEPS.length - 1, step), from: effort - T.oath.days * T.fullDay, base: 0, at: now, met: 1 } } : g }
/** An artifact weapon at this level, with every point it has in its tree if all is set. */
export const toArtifact = (g: Game, today: DateKey, kind: ArtKind, level: number, now: number, all = false): Game => { const f = gather(g, today), n: Game = { ...takeArtifact({ ...f, g: { ...g, artifact: null } }, kind, now) }; n.artifact = { ...n.artifact!, from: f.effort - artEffort(level) }; return all ? imbueAll(n, level) : n }
/** Its level as it is now, for the dial in the lab. */
export const artifactLevel = (g: Game, today: DateKey) => g.artifact ? artLevel(gather(g, today).effort - g.artifact.from).level : 1
/** Everything there is to find, in one pretended chest. */
export const findAll = (g: Game, now: number): Game => ({ ...chaseAll(g, true), loot: { ...g.loot, 'lab-items': { items: ITEMS.map(i => i.id), gold: 0, at: now, v: 3 } } })
export const allOaths = (g: Game, now: number): Game => ({ ...g, oath: { ...firstOath(), done: Object.fromEntries(OATHS.map((k, i) => [k.id, { name: i * 2, at: now }])) } })
/** Before this rival, with so many wins. ready: a duel from last week waits, and what its week asked for is there. */
export const toRival = (g: Game, today: DateKey, beat: number, wins = 0, ready = false): Game => { const r = { ...firstRivals(today), beat, wins }; if (!ready) return { ...g, rivals: r }; const w = r.seen, days = { ...g.days }; for (let i = 0; i < 7; i++) { const d = addDays(w, i); days[d] = { ...days[d] ?? { p: 0 }, e: Math.max(days[d]?.e ?? 0, T.fullDay) } } return { ...g, days, rivals: { ...r, seen: addDays(w, -7) } } }
/** The sigil of this week, won just now. all: every one of them, in all four steps. */
export const toSigil = (g: Game, today: DateKey, all = false): Game => { const x = g.weekly ?? firstWeekly(today), w = monday(today), t = themeOf(w).id; return { ...g, weekly: all ? { ...x, won: Object.fromEntries(THEMES.map((y, i) => [y.id, Array.from({ length: 4 - i % 4 }, (_, k) => addDays(w, -7 * (i + 12 * k))).reverse()])), wear: 'dragon' } : { ...x, won: { ...x.won, [t]: [...(x.won[t] ?? []).filter(y => y !== w), w] }, wear: x.wear ?? t } } }
/** So many invited friends whose streaks have reached this mark. They only live in the page (lib/news.ts), what they bring goes through the real rules. */
export const toFriends = (n: number, mark: number): Guest[] => Array.from({ length: n }, (_, i) => ({ id: `lab-${i}`, reached: i % 3 === 2 && n > 3 && mark > 7 ? 7 : mark, name: ['Grommash', 'Aelwyn', '', 'Snikkit', 'Borin_Stonearm'][i % 5], race: RACES[i % RACES.length].id }))
/** Somewhere else on the Long March: before this fortress, at the start of its map or outside its gate. */
export const toFort = (g: Game, today: DateKey, fort: number, gate = false): Game => { const { effort } = gather(g, today), n: Game = { ...g, march: { ...toSteps(g, effort, 20), fort, way: gate ? Array.from({ length: T.march.rows }, () => 0) : [], siege: 0 } }; return n }
/** A chapter that is ready to end: as many full days of habits in it as it takes. */
export const toFull = (g: Game, today: DateKey): Game => ({ ...g, from: Math.min(g.from, gather(g, today).effort - T.feathers.full * T.fullDay) })
/** The chapter he is in. The ones before it count as full. */
export const toChapter = (g: Game, n: number): Game => { const climb = Math.max(0, n - 1), old = (g.chapters ?? []).filter(c => c.c < climb && isFull(c)); return { ...g, climb, tops: Array.from({ length: climb }, (_, i) => g.tops[i] ?? Math.max(1, ...g.tops)), chapters: old, vow: climb ? g.vow : [] } }
export const finishWork = (g: Game): Game => g.lab ? { ...g, lab: null, study: { ...g.study, [g.lab.id]: (g.study[g.lab.id] ?? 0) + 1 } } : g
/** Every upgrade in the workshop above the last one just far enough to open it. */
export const toLast = (g: Game): Game => ({ ...g, lab: null, study: Object.fromEntries(TOPICS.map(t => [t.id, t.id === 'master' ? 0 : T.study.link])) })
/** Every spell with the same element, learned for nothing. */
export const toRunes = (g: Game, i: number): Game => ({ ...g, runes: i < 0 ? undefined : Object.fromEntries(SPELLS.map(s => [s.id, { on: RUNES[i], all: RUNES.map(r => REALMS.findIndex(x => x.school === r)) }])) })
/** Every spell at this level, whatever it cost. */
export const toSpells = (g: Game, level: number): Game => ({ ...g, spells: Object.fromEntries(SPELLS.map(s => [s.id, level - 1])) })
/** Everything there is, for looking at the far end of the game. */
export function maxed(g: Game, today: DateKey, now: number): Game {
  // Relics speed up experience and a level brings chests, so the order matters.
  let n = openAll(toWave(give(g, ITEMS.map(i => i.id)), Math.max(g.run.wave, LAST)), [], today, now)
  for (const r of RELICS) n = toRelic(n, r.id, 10)
  n = openAll(toLevel(n, today, 60), [], today, now)
  for (const k of Object.keys(KINDS) as Kind[]) n = toMastery(n, today, k, 15)
  for (const t of TRADES) n = toStock(toTrade(n, t.id, 40), t.id, 1e6)
  const all = (l: { id: string }[], v: number) => Object.fromEntries(l.map(x => [x.id, v])); n = { ...n, tools: all(TRADES, 20), halls: all(HALLS, T.cap.hall(60)), dishes: all(DISHES, T.cap.hall(60)) }
  n = bank({ ...n, at: Math.min(n.at, now - 1) }, now).game; n = toCrafts({ ...n, dig: n.dig && { ...n.dig, floor: 60, open: 0, stones: Object.fromEntries(STONES.map(s => [s.attr, stonesFor(8)])) }, grove: n.grove && { ...n.grove, heart: 200, totems: all(TOTEMS, 8), trees: (['oak', 'iron', 'birch', 'iron', 'oak'] as const).map(k => ({ k, at: 0 })) }, water: n.water && { ...n.water, log: Object.fromEntries(FISH.map(x => [x.id, { n: 9, best: .9 }])) } }, today, 20)
  n = toKeep(n, 1, 12); n = toArtifact(n, today, 'axe', 40, now, true); n = toRanks(n, 5); n = toSigil(n, today, true); n = toRival(allOaths(toFort(n, today, FORTRESSES.length), now), today, 6)
  n = { ...toForge(n, ITEMS.map(i => i.id), T.cap.forge(60)), feathers: Math.max(n.feathers, 5000), tree: NODES.map(n => n.id), gold: 1e6, study: Object.fromEntries(TOPICS.map(t => [t.id, topOf(t)])), spells: Object.fromEntries(SPELLS.map(s => [s.id, T.spells.max - 1])), train: Object.fromEntries(TRACKS.map(t => [t.id, T.cap.train(60)])), lab: null }
  return mark(gather(allPets(wearBest(learnAll(signAll(chaseAll(n, true), 60), 60), today), today, now, 2), today))
}
/** Every pet, at its best. */
export function allPets(g: Game, today: DateKey, now: number, form = 0): Game {
  const f = gather(g, today), all = PETS.map((p, i) => [p.id, { at: g.pets?.own[p.id]?.at ?? now + i, n: 0, fed: Math.ceil(growthFor(T.pets.max) / T.pets.treat), met: 1 as const, form }]); return { ...g, pets: { from: f.effort - T.pets.effort * (T.pets.start + all.length * Math.ceil(growthFor(T.pets.max) / T.pets.treat)), pal: g.pets?.pal ?? '', own: Object.fromEntries(all) } }
}
/** So many hunts more in the realm he stands in. */
export const toHunt = (g: Game, n: number): Game => ({ ...g, hunt: { e: FOES.map((_, i) => (g.hunt?.e[i] ?? 0) + (i === realmOf(g.run.wave) ? n * T.hunt.effort : 0)) } })
/** Every enemy of every realm at this rank or a little past it. */
export const toRanks = (g: Game, rank: number): Game => ({ ...g, hunt: { e: FOES.map((_, i) => effortFor(g, i, rank)) } })
/** So many treats, whatever he did for them. */
export const toTreats = (g: Game, today: DateKey, n: number): Game => g.pets ? { ...g, pets: { ...g.pets, from: gather(g, today).effort - T.pets.effort * (n + Object.values(g.pets.own).reduce((a, x) => a + x.fed, 0)) } } : g
/** Every pet he has, in this form, whatever it costs. */
export const toForms = (g: Game, form: number): Game => g.pets ? { ...g, pets: { ...g.pets, own: Object.fromEntries(Object.entries(g.pets.own).map(([id, x]) => [id, { ...x, form }])) } } : g
export const findPet = (g: Game, today: DateKey, now: number): Game => { const f = gather(g, today), p = PETS.find(p => !g.pets?.own[p.id]); return p ? { ...g, pets: { from: g.pets?.from ?? f.effort - T.pets.start * T.pets.effort, pal: g.pets?.pal ?? '', own: { ...g.pets?.own, [p.id]: { at: now, n: 0, fed: 0 } } } } : g }

// ---- playing by itself
type Streaks = Parameters<typeof view>[1]
/** Monday's chest without the server: as if this week were over. */
export const toSpoils = (g: Game, now: number, won: boolean): Game => settleRaid(g, [{ week: Array.from({ length: 99 }, (_, i) => weekOf(now - (i + 1) * 7 * 86400e3)).find(w => !g.delve?.weeks?.[w] && !g.loot[`raid-${w}`])!, share: won ? 1.1 : .7, won }])
export function openAll(g: Game, streaks: Streaks, today: DateKey, now: number): Game { for (const r of view(g, streaks, today).rewards) g = open(g, r, now); return g }
/** What is left goes into the stronghold, and the gold nobody asks for into its beacon. */
const raiseKeep = (g: Game, rate: number): Game => { g = buildAll(g); for (let i = 0; i < 9; i++) { const n = raiseOn(g, 'beacon', rate); if (n === g) break; g = n } return g }
/** The stronghold with everything at this share of its steps. */
export const toKeep = (g: Game, part: number, beacon = 0): Game => ({ ...g, keep: part ? { w: { ...Object.fromEntries(WORKS.map(w => [w.id, Math.round(w.costs.length * part)])), beacon } } : undefined })
/** Spends like a sensible player: talents, the best outfit, a profession, then whatever upgrade is cheapest. */
export function spend(g: Game, today: DateKey, now: number): Game {
  const level = gather(g, today).level; g = wearBest(learnAll(signAll(g, level), level), today)
  { const f = gather(g, today), a = artOf(f); if (a?.left) g = imbueAll(g, a.level) }
  // The Oath Weapon comes before upgrades, or there would never be gold left for it.
  { const f = gather(g, today), kind = OATHS.find(k => g.oath && !g.oath.done[k.id]); g = f.g.oath?.kind ? forgeOath({ ...f, g }, view(g, [], today).rate, now) : kind ? swearTo({ ...f, g }, kind.id, now) : g }
  if (view(g, [], today).layers.find(l => l.id === 'study')?.open) g = workOn(g, now)
  g = buyAll(g)
  for (let i = 0; i < 99; i++) { const l = [...TRADES.map(t => t.id), ...PETS.map(p => `pet-${p.id}` as Setting)].filter(x => canSet(g, x)).sort((a, b) => nextGem(g, a)! - nextGem(g, b)!); if (!l.length) break; g = setGem(g, l[0], now) }
  g = spellAll(workAll(carveNext(g), today, now), today); g = marchAll(gather(g, today), view(g, [], today).rate, now); g = duelAll(gather(g, today), view(g, [], today).rate, today, now); g = tradeAll(g, gather(g, today)); g = feedAll(gather(g, today)); g = evolveAll(gather(g, today)); g = attuneAll(gather(g, today)); return raiseKeep(g, view(g, [], today).rate)
}
/** Ticks off what is planned for today. keep: the share of habits this player gets done. */
export function doToday(s: State, now: number, keep = 1): State {
  const d = keyOf(new Date(now)), n = Object.keys(s.logs).length, todo = deedsOn(s, d).filter((x, i) => x.part < 1 && (keep >= 1 || Math.floor((n * 3 + i + 1) * keep) > Math.floor((n * 3 + i) * keep)))
  const logs = { ...s.logs, [d]: { ...s.logs[d], ...Object.fromEntries(todo.map(x => [x.id, s.habits.find(h => h.id === x.id)!.target])) } }, t = { ...s, logs }
  return { ...t, game: settle(begin(s.game, d, now), k => deedsOn(t, k), d, now) }
}
export const undoToday = (s: State, now: number): State => { const logs = { ...s.logs }; delete logs[keyOf(new Date(now))]; return { ...s, logs } }
export interface Moment { s: State; now: number }
const tomorrow = (now: number) => { const d = new Date(now); d.setDate(d.getDate() + 1); return d.getTime() }
/** Does today's habits, then sleeps until the same time tomorrow. smart: opens chests and spends along the way. */
export function playDay({ s, now }: Moment, smart = true, keep = 1): Moment {
  const day = keyOf(new Date(now)), did = keep > 0 ? doToday(s, now, keep) : s, g = noteWeek(noteDeed(mark(gather(seek(gather(discover(gather(did.game, day), () => streaksOf(did, day), now), day), () => streaksOf(did, day), now), day))), day), then = tomorrow(now)
  const page = keepMonths({ ...did, game: g }, day, () => view(g, streaksOf(did, day), day))
  return { now: then, s: { ...did, game: bank(smart ? spend(delve(openAll(page, streaksOf(did, day), day, now), lead(did, day), day, now), day, now) : page, then).game } }
}
export function playDays(m: Moment, days: number, smart = true, keep = 1): Moment { for (let i = 0; i < days; i++) m = playDay(m, smart, keep); return m }

// ---- profiles
/** The last wave of the seven realms, plus one. After it the realms begin again. */
export const LAST = T.wave.perFall * T.wave.fallsPerRealm * REALMS.length + 1
/** about: how long it takes, so that the days before it end around now. until: plays on until this is so. */
export interface Profile { id: string; name: string; says: string; about: number; until?: (v: View, days: number) => boolean; keep?: number; smart?: boolean; after?: (m: Moment) => Moment }
const near = (wave: number) => (v: View) => v.wave >= wave, on = (f: (g: Game, day: DateKey, now: number) => Game) => (m: Moment): Moment => ({ ...m, s: { ...m.s, game: f(m.s.game, keyOf(new Date(m.now)), m.now) } })
/** Two waves before something opens, so the moment itself can be seen. */
const before = (wave: number): Pick<Profile, 'until' | 'after'> => ({ until: near(wave - 2), after: on(g => toWave(g, wave - 2)) })
export const PROFILES: Profile[] = [
  { id: 'boot', name: 'First start', says: 'A new install, with the setup', about: 0 },
  { id: 'new', name: 'Day one', says: 'Setup done, first habit still to do', about: 0 },
  { id: 'feathers', name: 'Third boss', says: `Wave ${T.opens.feathers - 2}, Ascension opens next`, about: 1, ...before(T.opens.feathers) },
  { id: 'relics', name: 'First realm boss', says: `Wave ${T.opens.relics - 2}, relics open next`, about: 1, ...before(T.opens.relics) },
  { id: 'study', name: 'Second realm', says: `Wave ${T.opens.study - 2}, the workshop opens next`, about: 7, until: (v, days) => v.wave >= T.opens.study - 2 && v.full >= T.patron.days && days >= T.patron.days, after: on(g => ({ ...toWave(g, T.opens.study - 2), study: {}, lab: null })) }, // a full week in, so the letter about supporter packs is due too
  { id: 'trades', name: 'All three professions', says: `Wave ${T.opens.fish - 2}, fishing opens next`, about: 12, ...before(T.opens.fish) },
  { id: 'half', name: 'Half the habits', says: '30 days, every other habit done', about: 30, keep: .5 },
  { id: 'hoard', name: 'Nothing opened yet', says: '14 good days, no chest opened, no gold spent', about: 14, smart: false },
  { id: 'back', name: 'Back after a break', says: '30 good days, then 10 days away', about: 40, after: m => playDays(m, 10, false, 0) },
  { id: 'ascend', name: 'Ready to ascend', says: `A full climb, ${T.feathers.full} days or more`, about: 7, until: (v, days) => v.ascend > 0 && v.told >= T.feathers.full && days >= T.patron.days },
  { id: 'second', name: 'Ascended once', says: 'Ascended under a vow, then 7 more days', about: 14, until: v => v.ascend > 0 && v.told >= T.feathers.full, after: m => playDays(on((g, d) => ({ ...growAll(ascend(g, d)), vow: offers(g, 2).slice(0, 1).map(x => x.id) }))(m), 7) },
  { id: 'end', name: 'Endgame', says: `Wave ${LAST - 2}, last boss of the last realm`, about: 27, ...before(LAST) },
  { id: 'max', name: 'Everything maxed', says: 'Level 60, every item, relic and upgrade', about: 9, after: on(maxed) }
]
const HABITS = 5
/** Plays a profile from its first day. now: the real time, which the last day ends close to. */
export function build(p: Profile, now: number, who: { race?: RaceId } = {}): Moment {
  if (p.id === 'boot') return { s: { ...blank(), game: blankGame() }, now }
  const d = new Date(now); d.setDate(d.getDate() - p.about); const first = d.getTime(), day = keyOf(d)
  const habits = TEMPLATES.slice(0, HABITS).map((t, i) => ({ ...fromTemplate(t, i + 1), id: `lab-${t.icon}`, created: day, source: { kind: 'manual' as const } })), b = blank(), profile = { ...b.profile, tracks: { food: true, weight: true } }
  // The one place where a profile gets its character.
  const game = begin({ ...blankGame(), race: who.race ?? 'human', ledger: { swap: { at: first } } }, day, first)
  let m: Moment = { s: { ...b, onboarded: true, profile, habits, game }, now: first }
  if (p.until) for (let i = 0; i < 400 && !p.until(view(m.s.game, [], keyOf(new Date(m.now))), i); i++) m = playDay(m, p.smart, p.keep)
  else if (p.id !== 'new') m = playDays(m, p.id === 'back' ? 30 : p.about, p.smart, p.keep)
  return p.after ? p.after(m) : m
}
