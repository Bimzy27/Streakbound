import type { DateKey } from '../../lib/types'
import { artOf, imbueAll } from './artifact'
import { isOpen } from './chapters'
import { TRACKS } from './drills'
import { forgeOf } from './gear'
import { bestFit, forgeCost, spellAll, study, studyHours, tradeAll, train, trainCost, upgrade, workAll } from './game'
import { ITEM } from './items'
import { gather } from './layers'
import { oathOf } from './oath'
import { feedAll } from './pets'
import { waiting } from './grove'
import { strikesOf } from './mine'
import { unsigned } from './signature'
import { learnAll, pointsLeft } from './talents'
import { TUNING as T } from './tuning'
import type { Game, View } from './types'
import { isNew } from './unlocks'
import { baitOf } from './water'
import { hangs, TOPICS } from './workshop'

/** What a sensible player has worked on next: the quickest one that opens something, then whatever is lowest. */
export function workOn(g: Game, now: number): Game {
  const n = (id: string) => g.study[id] ?? 0, late = (id: string) => n(id) >= T.study.link ? 1 : 0
  for (const t of TOPICS.filter(t => hangs(g, t)).sort((a, b) => late(a.id) - late(b.id) || studyHours(n(a.id), g, a.row) - studyHours(n(b.id), g, b.row) || n(a.id) - n(b.id))) { const next = study(g, t.id, now); if (next !== g) return next }
  return g
}
/** Lessons and upgrades of what he wears, the cheapest first. keep: gold that is not touched. */
export function buyAll(g: Game, keep = 0, most = 2000): Game {
  for (let i = 0; i < most; i++) {
    const offers = [...TRACKS.map(t => ({ cost: trainCost(g.train[t.id] ?? 0, g, t.id), buy: () => train(g, t.id) })), ...Object.values(g.worn).filter(id => !!id).map(id => ({ cost: forgeCost(ITEM[id!], forgeOf(g, id!), g), buy: () => upgrade(g, id!) }))].filter(o => o.cost <= g.gold - keep && o.buy() !== g).sort((a, b) => a.cost - b.cost)
    const n = offers.reduce((x, o) => x === g ? o.buy() : x, g); if (n === g) break; g = n
  }
  return g
}

const sum = (o: Partial<Record<string, number>> | undefined) => Object.values(o ?? {}).reduce<number>((a, n) => a + (n ?? 0), 0)
/** One thing that was done: what it is, and how often. */
export interface Chore { id: 'wear' | 'mine' | 'wood' | 'fish' | 'trades' | 'pets' | 'spells' | 'talents' | 'artifact' | 'train' | 'gear' | 'study'; n: number }
/**
 * Make camp: every chore of the game with one tap, asked for by the owner on 2 Jan 2027. Only what comes back by itself and what nobody has to think about is spent: strikes, trees and bait, goods, treats, scrolls, gold.
 * It never touches what is scarce or a choice (gems, feathers, spoils, keys, steps, tokens), never spends the first talent point or picks a move, a vow, a road or an element, and it leaves the gold the next step of the
 * Oath Weapon asks for. A set that is worn for what it does stays on.
 * ask: only whether there is anything to do, apart from what he wears, and at once.
 */
export function makeCamp(g: Game, day: DateKey, now: number, rate: number, ask = false): { g: Game; did: Chore[] } {
  const did: Chore[] = [], note = (id: Chore['id'], n: number) => { if (n > 0) did.push({ id, n }) }, at = (x: Game) => gather(x, day), level = at(g).level
  const fit = ask ? g : bestFit(g, day), yes = () => ask && did.length > 0; if (fit !== g) { note('wear', Object.keys(fit.worn).filter(k => fit.worn[k as 'weapon'] !== g.worn[k as 'weapon']).length); g = fit }
  for (const [id, count] of [['mine', strikesOf], ['wood', waiting], ['fish', baitOf]] as const) { const f = at(g), had = count(f), n = workAll(g, day, now, id); if (n !== g) note(id, Math.max(1, had - count(at(n)))); g = n; if (yes()) return { g, did } }
  { const n = tradeAll(g, at(g)); if (n !== g) note('trades', Math.max(1, sum(n.halls) - sum(g.halls) + sum(n.tools) - sum(g.tools) + sum(n.dishes) - sum(g.dishes) + sum(n.grove?.totems) - sum(g.grove?.totems))); g = n; if (yes()) return { g, did } }
  { const fed = (x: Game) => Object.values(x.pets?.own ?? {}).reduce((a, p) => a + p.fed, 0), n = feedAll({ ...at(g), level }); note('pets', fed(n) - fed(g)); g = n; if (yes()) return { g, did } }
  { const n = spellAll(g, day); note('spells', sum(n.spells) - sum(g.spells)); g = n; if (yes()) return { g, did } }
  if (sum(g.talents) && !unsigned(g, level).length) { const n = learnAll(g, level); note('talents', pointsLeft(g, level) - pointsLeft(n, level)); g = n; if (yes()) return { g, did } }
  { const a = artOf(at(g)); if (a?.left && sum(g.artifact?.tree)) { const n = imbueAll(g, a.level); note('artifact', sum(n.artifact?.tree) - sum(g.artifact?.tree)); g = n } }
  // Work that is begun costs half of the gold at most, so the lessons are never left without any.
  const oath = oathOf(at(g), rate), keep = Math.min(oath?.gold ?? 0, g.gold)
  if (isOpen(g, 'study') && !g.lab) { const aside = keep + (g.gold - keep) / 2, poor = { ...g, gold: g.gold - aside }, n = workOn(poor, now); if (n !== poor) { note('study', 1); g = { ...n, gold: n.gold + aside } } if (yes()) return { g, did } }
  const n = buyAll(g, keep, ask ? 1 : undefined), up = (x: Game) => Object.values(x.worn).reduce((a, id) => a + (id ? forgeOf(x, id) : 0), 0)
  note('train', sum(n.train) - sum(g.train)); note('gear', up(n) - up(g)); return { g: n, did }
}

/** The one best thing to do on the side of the game, the first that is true. What can be done by making camp stands at the end. */
export type Next = 'retry' | 'chest' | 'daily' | 'pets' | 'new' | 'gear' | 'rivals' | 'weekly' | 'talents' | 'artifact' | 'oath' | 'feathers' | 'evolve' | 'book' | 'dungeons' | 'march' | 'keep' | 'camp' | 'habits' | 'rest'
export interface Waiting { daily: boolean; carve: boolean; camp: boolean; /** habits of today that are still open */ open: number }
export function nextUp(g: Game, v: View, w: Waiting): { id: Next; page?: string } {
  const m = v.marks, fresh = ['spells', 'trades', 'study', 'artifact', 'weekly', 'dungeons', 'march', 'keep', 'oath', 'rivals', 'hunt', 'relics', 'feathers', 'train'].find(id => isNew(g, id))
  if (v.rewards.length) return { id: 'chest' }; if (v.down && v.strong) return { id: 'retry' }; if (v.pets.some(p => p.fresh)) return { id: 'pets', page: 'pets' }
  if (w.daily) return { id: 'daily', page: 'daily' }; if (fresh) return { id: 'new', page: fresh }; if (m.gear) return { id: 'gear', page: 'gear' }
  for (const id of ['rivals', 'weekly'] as const) if (m[id]) return { id, page: id };
  for (const id of ['talents', 'artifact', 'oath', 'feathers'] as const) if (m[id]) return { id, page: id }
  if (m.pets) return { id: 'evolve', page: 'pets' }; if (w.carve) return { id: 'book', page: 'book' }
  for (const id of ['dungeons', 'march', 'keep'] as const) if (v.ready[id]) return { id, page: id }
  return w.camp ? { id: 'camp' } : w.open ? { id: 'habits' } : { id: 'rest' }
}
