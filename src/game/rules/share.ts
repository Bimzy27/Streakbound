import type { DateKey } from '../../lib/types'
import { gather, powerOf } from './layers'
import type { Game } from './types'

/** What of his Power comes from where, all of it worked out by leaving something away: what today brought, and what the habits built at all. */
export interface Share { power: number; /** Without anything that was done today: this much is his for good. */ kept: number; /** The same gear and training on a hero who never did a habit. */ bare: number; /** How many times stronger his level makes him. */ level: number }
const less = (g: Game, day: DateKey, e: number): Game => { const d = g.days[day], left = Math.max(0, (d?.e ?? 0) - e); return d?.e ? { ...g, days: { ...g.days, [day]: { ...d, e: left, p: d.p * left / d.e, b: Math.min(d.b ?? 0, left), k: left ? d.k : undefined } } } : g }
export function shareOf(g: Game, day: DateKey): Share {
  const f = gather(g, day), power = powerOf(f).power, no = less(g, day, Infinity), kept = Math.min(power, no === g ? power : powerOf(gather(no, day)).power), never = gather(no, day)
  return { power, kept, bare: Math.min(power, powerOf({ ...never, level: 1, flame: 0, mastery: Object.fromEntries(Object.entries(never.mastery).map(([k, m]) => [k, { ...m, level: 0 }])) as typeof never.mastery }).power), level: power / Math.max(1, powerOf({ ...f, level: 1 }).power) }
}
/** By how much a finished habit has raised his Power today: .05 is 5%. What today brought is shared out by effort, so all of them together are what the bar says, in whatever order they were done. */
export const raised = ({ power, kept }: Pick<Share, 'power' | 'kept'>, effort: number, all: number) => all > 0 ? Math.max(0, (power / Math.max(1, kept)) ** Math.min(1, effort / all) - 1) : 0
/** Rounded so that it can be read in passing. */
export const whole = (x: number) => Math.round(x * 100) / 100
