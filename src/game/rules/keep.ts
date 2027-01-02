import type { Game, Mats, TradeId } from './types'
import { capOf, oreCost } from './game'
import { isOpen } from './chapters'
import { forgeOf } from './gear'
import { ITEM } from './items'
import { dishCost, DISHES, hallCost, HALLS, stock, store, TRADES } from './trades'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * The stronghold, asked for by the owner on 2 Jan 2027: a hill that begins with a camp and ends as a castle, built from goods that would only pile up.
 * It gives no Power and nothing waits for it. Only what is spare can be built with: what the next upgrades of gear, halls and dishes cost stays in the store.
 * The beacon never ends, and it is the one thing here that takes gold as well. Saved are only the levels.
 */
export type WorkId = 'keep' | 'wall' | 'gate' | 'tower' | 'mill' | 'smoke' | 'tree' | 'statue' | 'lamp' | 'beacon'
export interface Work { id: WorkId; name: string; costs: Mats[] }
const W = T.keep.works
export const WORKS: Work[] = ([
  ['keep', tr('Castle')], ['lamp', tr('Lanterns')], ['tree', tr('Golden orchard')], ['wall', tr('Walls')], ['tower', tr('Watchtowers')], ['gate', tr('Gate')], ['smoke', tr('Smokehouse')], ['mill', tr('Windmill')], ['statue', tr('Statue')]
] as const).map(([id, name]) => ({ id, name, costs: W[id] }))
export const BEACON: Work = { id: 'beacon', name: tr('Beacon'), costs: [] }
export const PARTS = WORKS.reduce((n, w) => n + w.costs.length, 0)

export const builtOf = (g: Game, id: WorkId) => g.keep?.w[id] ?? 0
export const partsOf = (g: Game) => WORKS.reduce((n, w) => n + Math.min(w.costs.length, builtOf(g, w.id)), 0)
/** What the next step takes, or null when it is finished. */
export const nextOf = (g: Game, w: Work): Mats | null => w.id === 'beacon' ? Object.fromEntries(Object.entries(T.keep.beacon).map(([k, n]) => [k, Math.round(n * (1 + builtOf(g, 'beacon') * T.keep.more))])) : w.costs[builtOf(g, w.id)] ?? null
/** Gold for the beacon, as hours of what the fight brings at the moment. */
export const fuel = (rate: number) => Math.round(rate * T.keep.hours)

/** What has to stay in the store: everything the next step costs wherever his level allows one already, and at least the cheapest of them. */
const held = (l: { cost: number; now: boolean }[]) => l.length ? Math.max(Math.min(...l.map(x => x.cost)), l.reduce((n, x) => n + (x.now ? x.cost : 0), 0)) : 0
export function spareOf(g: Game): Record<TradeId, number> {
  const hall = capOf(g, 'hall'), forge = capOf(g, 'forge'), rows = (ids: { id: string }[], has: Record<string, number>, cost: (n: number) => number) => ids.map(x => ({ cost: cost(has[x.id] ?? 0), now: (has[x.id] ?? 0) < hall }))
  const gear = Object.values(g.worn).filter(id => !!id && !!ITEM[id]).map(id => ({ n: forgeOf(g, id!), id: id! })).filter(x => x.n < T.cap.forge(999)).map(x => ({ cost: oreCost(ITEM[x.id], x.n, g), now: x.n < forge }))
  const keep = { mine: held(gear), wood: held(rows(HALLS, g.halls, hallCost)), fish: held(rows(DISHES, g.dishes, dishCost)) }
  return Object.fromEntries(TRADES.map(t => [t.id, Math.max(0, stock(g, t.id) - keep[t.id])])) as Record<TradeId, number>
}
const covers = (has: Mats, cost: Mats) => Object.entries(cost).every(([k, n]) => (has[k as TradeId] ?? 0) >= n!)
export const canBuild = (g: Game, w: Work, rate: number, has = spareOf(g)) => { const c = nextOf(g, w); return isOpen(g, 'keep') && !!c && covers(has, c) && (w.id !== 'beacon' || g.gold >= fuel(rate)) }
/** One step more. rate: gold an hour, for the beacon. */
export function build(g: Game, id: WorkId, rate: number): Game {
  const w = id === 'beacon' ? BEACON : WORKS.find(x => x.id === id); if (!w || !canBuild(g, w, rate)) return g
  return { ...g, gold: id === 'beacon' ? g.gold - fuel(rate) : g.gold, trades: store(g, nextOf(g, w)!, -1), keep: { ...g.keep, w: { ...g.keep?.w, [id]: builtOf(g, id) + 1 } } }
}
/** Whether anything can be built from what is spare. */
export const canAny = (g: Game) => { if (!isOpen(g, 'keep')) return false; const has = spareOf(g); return WORKS.some(w => canBuild(g, w, 0, has)) }
const size = (c: Mats) => Object.values(c).reduce((a, b) => a + b!, 0)
/** Builds whatever is cheapest for as long as there is something spare. Never the beacon, because that takes gold. */
export function buildAll(g: Game): Game {
  for (let i = 0; i < PARTS; i++) { const has = spareOf(g), w = WORKS.filter(x => canBuild(g, x, 0, has)).sort((a, b) => size(nextOf(g, a)!) - size(nextOf(g, b)!))[0]; if (!w) break; g = build(g, w.id, 0) }
  return g
}
/** From the first stone castle on people live there, who can do the day's work in the mine, the grove and by the water. Only for who wants that. */
export const hasFolk = (g: Game) => builtOf(g, 'keep') > 0
export const toHelp = (g: Game): Game => hasFolk(g) ? { ...g, keep: { w: g.keep!.w, ...(!g.keep!.help && { help: true }) } } : g
/** Two devices: what was built on either stands. Whether the people help follows the one used last. */
export const joinKeep = (own: Game['keep'], other: Game['keep']): Game['keep'] => { if (!own || !other) return own ?? other; const w = { ...own.w }; for (const k in other.w) w[k] = Math.max(w[k] ?? 0, other.w[k]); return { w, ...(own.help && { help: true }) } }
