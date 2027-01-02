import type { Chapter, Game } from './types'
import { seed } from './luck'
import { marked } from './deeds'
import { gift } from './tree'
import type { Pace } from './waves'
import { TUNING as T } from './tuning'
import { num, pct, tr } from '../../lib/words'

/**
 * Setting out again begins a new chapter, and feathers are what it pays in. Three things make it worth it:
 *   the tree   what feathers buy: nodes that go from chapter to chapter (tree.ts). A feather on its own gives nothing, agreed with the owner.
 *   the chest  every full chapter leaves one behind (chapterChests in game.ts)
 *   vows       each chapter is climbed under one, with a gain and a price. None may be a must (tested), and none touches chests or what a habit is worth.
 */

// ---- what is open. Old players keep what they had when the waves that open things moved.
export type Opens = keyof typeof T.opens
const EARLIER: Partial<Record<Opens, number>> = { relics: 51, mine: 101, study: 151, wood: 251, fish: 401, feathers: 501 }
const bestOf = (g: Game) => Math.max(g.run.wave, ...g.tops)
/** What a hero from before had opened by the waves of that time. */
export const keptOf = (g: Game): Opens[] => (g.rules ?? 1) >= 3 ? (g.kept ?? []) as Opens[] : (Object.keys(EARLIER) as Opens[]).filter(k => bestOf(g) >= EARLIER[k]!)
/** Whether his best wave has brought something in. */
export const reached = (g: Game, id: Opens): boolean => bestOf(g) >= T.opens[id] || keptOf(g).includes(id)
/** These begin with something of their own (openCrafts in game.ts), so they are open once that is there. */
const OWN = ['march', 'oath', 'rivals', 'weekly'] as const
export const isOpen = (g: Game, id: string): boolean => (OWN as readonly string[]).includes(id) ? !!g[id as typeof OWN[number]] : !(id in T.opens) || reached(g, id as Opens)
/** Until rules 5 these opened by full days of habits. Whoever had enough of them then keeps what they opened. */
const BY_DAYS: Partial<Record<Opens, number>> = { weekly: 3, march: 21, hand: 28, oath: 35, table: 45, rivals: 52, old: 60, twin: 84 }
export const keptByDays = (g: Game, full: number): Opens[] => (g.rules ?? 1) >= 5 ? keptOf(g) : [...new Set([...keptOf(g), ...(Object.keys(BY_DAYS) as Opens[]).filter(k => full >= BY_DAYS[k]! && bestOf(g) < T.opens[k])])]

// ---- vows
export interface Vow { id: string; name: string; icon: string; gain: string; price: string }
const V = T.vows
export const VOWS: Vow[] = [
  { id: 'giants', name: tr('Vow of Giants'), icon: 'relic-tooth', gain: tr('Relics count double'), price: tr('{p} power against bosses', { p: '−' + pct(1 - V.giants.boss) }) },
  { id: 'dawn', name: tr('Vow of Dawn'), icon: 'relic-horn', gain: tr('Habits push you {p} further', { p: pct(V.dawn.surge - 1) }), price: tr('Fights {p} slower alone', { p: pct(1 - V.dawn.alone) }) },
  { id: 'craft', name: tr('Vow of Craft'), icon: 'layer-trades', gain: tr('Professions work {p} faster', { p: pct(V.craft.work - 1) }), price: tr('Half the gold') },
  { id: 'hand', name: tr('Vow of the Empty Hand'), icon: 'layer-feathers', gain: tr('+{p} feathers at the end', { p: pct(V.hand.feathers - 1) }), price: tr('No trainer') },
  { id: 'table', name: tr('Vow of the Long Table'), icon: 'dish-roast', gain: tr('All four dishes at once'), price: tr('Training counts half') },
  { id: 'old', name: tr('Vow of the Unforgotten'), icon: 'of-tome', gain: tr('+{p} attributes for each vow you have kept', { p: pct(V.old.each) }), price: tr('{p} power against bosses', { p: '−' + pct(1 - V.old.boss) }) }
]
export const VOW = Object.fromEntries(VOWS.map(v => [v.id, v])) as Record<string, Vow>
export const sworn = (g: Game, id: string) => !!g.vow?.includes(id)
/** The different vows he has climbed a full chapter under. */
export const isFull = (c: Pick<Chapter, 'd'>) => c.d >= T.feathers.full
/** Whether the game says it is time to set out again: the first time as soon as he can, on day one, and from then on with a full chapter. */
export const timeToGo = (g: Game, told: number) => !g.climb || isFull({ d: told })
export const vowsKept = (g: Game) => new Set((g.chapters ?? []).filter(c => isFull(c)).flatMap(c => c.v))
/** What the later waves bring to an ascension. */
export const LATER: { id: Opens; name: string }[] = [{ id: 'hand', name: VOW.hand.name }, { id: 'table', name: VOW.table.name }, { id: 'old', name: VOW.old.name }, { id: 'twin', name: tr('Two vows at once') }]
/** What a wave opens that is no layer of his strength. */
export const OTHERS: { id: Opens; name: string }[] = [{ id: 'hunt', name: tr('Bestiary') }, { id: 'weekly', name: tr('Weekly challenge') }, { id: 'dungeons', name: tr('Dungeons') }, { id: 'keep', name: tr('Stronghold') }, { id: 'march', name: tr('The Long March') }, { id: 'oath', name: tr('Oath Weapon') }, { id: 'rivals', name: tr('Rivals') }, ...LATER]
/** How many vows a chapter can carry. */
export const vowsAtOnce = (g: Game) => isOpen(g, 'twin') ? 2 : 1
/** What a vow turns has to be open, or it is all price or all gain. */
const NEEDS: Record<string, Opens> = { giants: 'relics', craft: 'mine', table: 'fish' }
/** Up to three vows to choose from for a chapter. The same on every device, however often it is looked at. None for the first one: starting over is enough to take in then. */
export function offers(g: Game, climb: number): Vow[] {
  if (climb < 2) return []
  const open = VOWS.filter(v => isOpen(g, v.id) && (!NEEDS[v.id] || isOpen(g, NEEDS[v.id]))), rnd = seed(`vow/${g.start}/${climb}`), order = new Map(open.map(v => [v.id, rnd()])), three = [...open].sort((a, b) => order.get(a.id)! - order.get(b.id)!).slice(0, 3)
  return open.length > 1 ? open.filter(v => three.includes(v)) : [] // one alone is no choice
}
/** Only what is offered can be sworn, and never more than he may carry. */
export const allowed = (g: Game, ids: string[], climb: number) => { const o = offers(g, climb); return [...new Set(ids)].filter(id => o.some(v => v.id === id)).slice(0, vowsAtOnce(g)) }
/** For whoever was already on a later climb when vows came, or set out without one. It holds until the next chapter. */
export const swear = (g: Game, ids: string[]): Game => { const v = g.climb && !g.vow?.length ? allowed(g, ids, g.climb) : []; return v.length ? { ...g, vow: v } : g }

/** Chapters that count. Climbs from before they were written down all do, a chapter cut short does not. */
export const told = (g: Game) => Math.max(0, g.climb - (g.chapters ?? []).filter(c => !isFull(c)).length)

// ---- what they change elsewhere
/** How fast he fights when no habit pushes him. */
export const alone = (g: Game, day: string) => (sworn(g, 'dawn') ? V.dawn.alone : 1) * (1 + ((g.days[day]?.e ?? 0) >= T.fullDay ? gift(g, 'storm') + gift(g, 'third') : 0))
export const workBy = (g: Game) => (sworn(g, 'craft') ? V.craft.work : 1) * (1 + gift(g, 'work')) * (1 + marked(g, 'work'))
/** The days of a chapter as feathers count them. What he wears counts for the effort it was there for (`quill`, written down by settle), so putting a set on just before he sets out brings nothing. */
export const feathersBy = (g: Game, days: number) => (sworn(g, 'hand') ? V.hand.feathers : 1) * (days * (1 + gift({ ...g, worn: undefined }, 'plume')) + Math.min(g.quill ?? 0, days * T.fullDay) / T.fullDay)
/** Where the next chapter begins. Never past what he has beaten, so no boss is skipped. */
export const startWave = (g: Game) => Math.max(1, Math.floor(bestOf(g) * Math.min(.9, gift(g, 'way') + gift(g, 'further'))))
/** What makes single waves faster or slower: the ones he knows, and what his skills do. */
export const paceOf = (g: Game): Pace => ({ to: Math.max(0, ...g.tops), known: 1 + gift(g, 'boots') + Math.min(T.tree.scars, told(g)) * gift(g, 'wake'), ...Object.fromEntries((['every', 'rush', 'cut', 'blow', 'dash', 'stride', 'hold', 'rend', 'leap', 'first'] as const).map(k => [k, gift(g, k)])) as Omit<Pace, 'to' | 'known'> })
export const chapterName = (climb: number) => climb ? tr('Ascension {n}', { n: num(climb) }) : tr('First climb')
