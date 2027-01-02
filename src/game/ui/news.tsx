import type { ReactNode } from 'react'
import { get, set } from '../../lib/store'
import { LATER, VOW } from '../rules/chapters'
import { TRACK } from '../rules/drills'
import { isLap, lapName, LAWS } from '../rules/laps'
import { TRADES } from '../rules/trades'
import type { Game, View } from '../rules/types'
import { pageOf } from '../rules/unlocks'
import { ItemIcon } from './bits'
import { face } from './Camp'
import { ALSO, FEATURES } from './Features'

/** What a system that opened is called, what it is, and its picture, each from the one place that has it already: its tile, its profession, its vow or its lesson. */
export function newsOf(id: string, v: View): { name: string; what?: string; art: ReactNode; icon: string | null; page: string } {
  const page = pageOf(id), f = FEATURES.find(x => x.opens === id), drill = TRACK[id.replace(/^drill-/, '')], t = TRADES.find(x => x.id === id), plain = (icon: string) => ({ art: <ItemIcon id={icon} size={46} />, icon })
  if (f) return { name: f.name, what: f.what, art: face(f, v), icon: /^(realm|sigil|daily|tab-)/.test(f.icon) ? null : f.icon, page }
  if (id.startsWith('drill-')) return { name: drill.name, ...plain(drill.icon), page }
  if (isLap(id)) { const n = +id.slice(4), law = LAWS[n - 1]; return { name: lapName(n), what: law.says, ...plain(law.icon), page } }
  return { name: t?.name ?? LATER.find(x => x.id === id)?.name ?? id, what: ALSO[id]?.what, ...plain(t?.icon ?? VOW[id]?.icon ?? 'ascension'), page }
}
/** Writes down what was looked at. It is no choice of the player's, so it never decides which of two devices wins. */
export const remember = (f: (g: Game) => Game) => { const g = get().game; if (f(g) !== g) set(s => ({ ...s, game: f(s.game) })) }
/** The checks that walk through the app want to see its pages, not what it offers by itself on a first visit. Nothing else sets this. */
const CALM = 'streakbound-calm'
export const calm = () => { try { return localStorage.getItem(CALM) === '1' } catch { return false } }
