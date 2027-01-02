import type { Game } from './types'
import { isOpen } from './chapters'
import { isLap, LAPS, lapSeen, lapWave } from './laps'
import { teaches, TRACK, TRACKS } from './drills'
import { TUNING as T } from './tuning'

/**
 * What has opened since he last looked. Only the best wave opens anything (chapters.ts, drills.ts): this file remembers what was told, in `g.news`: 1 once it was announced,
 * 2 once its page was opened. Whoever played before there were announcements has everything that was open marked as seen, so nobody meets twenty of them at once.
 */
export type News = Record<string, 1 | 2>
/** Parts of a page that open later than the page itself. */
const PART: Record<string, string> = { mine: 'trades', wood: 'trades', fish: 'trades', hand: 'feathers', table: 'feathers', old: 'feathers', twin: 'feathers' }
const isDrill = (id: string) => id.startsWith('drill-'), isSmall = (id: string) => isDrill(id) || ['hand', 'table', 'old', 'twin'].includes(id)
/** The page where it is found. */
export const pageOf = (id: string) => isDrill(id) ? 'train' : isLap(id) ? 'journey' : PART[id] ?? id
const LATE = TRACKS.filter(t => t.opens > 1)
/** The wave that opens it. */
export const waveOf = (id: string): number => isDrill(id) ? TRACK[id.slice(6)].opens : isLap(id) ? lapWave(id) : T.opens[id as keyof typeof T.opens]
const ALL = [...Object.keys(T.opens), ...LATE.map(t => `drill-${t.id}`), ...LAPS].sort((a, b) => waveOf(a) - waveOf(b))
/** Every system that is open by now, in the order of their waves. What is there from the first wave on is not in it. */
export const openNow = (g: Game) => ALL.filter(id => isDrill(id) ? teaches(g, TRACK[id.slice(6)]) : isLap(id) ? lapSeen(g, id) : isOpen(g, id))
/** A hero from before there were announcements knows what he has. */
export const knows = (g: Game): Game => g.news ? g : seeAll(g)
export const seeAll = (g: Game): Game => ({ ...g, news: { ...g.news, ...Object.fromEntries(openNow(g).map(id => [id, 2 as const])) } })
/** What waits to be announced. Lessons of the trainer and vows are small news and stand apart. */
export const untold = (g: Game) => { const l = g.news ? openNow(g).filter(id => !g.news![id]) : []; return { big: l.filter(id => !isSmall(id)), small: l.filter(isSmall) } }
const mark = (g: Game, ids: string[], n: 1 | 2): Game => { const l = ids.filter(id => (g.news?.[id] ?? 0) < n); return g.news && l.length ? { ...g, news: { ...g.news, ...Object.fromEntries(l.map(id => [id, n])) } } : g }
export const announce = (g: Game, ids: string[]) => mark(g, ids, 1)
/** Its page was opened, and with it everything that is on it. */
export const visit = (g: Game, page: string) => mark(g, openNow(g).filter(id => pageOf(id) === page), 2)
/** Whether a page has something on it he has not looked at yet. */
export const isNew = (g: Game, page: string) => !!g.news && openNow(g).some(id => pageOf(id) === page && g.news![id] !== 2)
/** For the test lab: a hero who was put at this wave knows everything before the last thing that opened. */
export const knowsTo = (g: Game, wave: number): Game => { const l = ALL.filter(id => waveOf(id) <= wave), last = l.filter(id => !isSmall(id)).pop(), { [last ?? '']: _, ...news } = { ...g.news, ...Object.fromEntries(l.map(id => [id, 2 as const])) }; return { ...g, news } }
export const joinNews = (a?: News, b?: News): News | undefined => a && b ? Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(id => [id, Math.max(a[id] ?? 0, b[id] ?? 0) as 1 | 2])) : a ?? b
