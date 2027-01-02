import type { Side } from './races'
import { REALMS } from './items'
import { announce } from './unlocks'
import { TUNING as T } from './tuning'
import type { Game } from './types'
import { tr } from '../../lib/words'

/**
 * What the fight is about, asked for by the owner on 2 Jan 2027: a shadow with the hero's face walks ahead and puts out the sun. One line at the start, and one from the last boss of each realm as it falls for good.
 * Each side hears it in its own words. The shadow is the dark of the world and never the player's fault: no line may speak of a missed day, a broken streak, rest or a body.
 * Nothing waits for it and it gives nothing. Saved is only that it was told, beside the other news (`g.news`).
 */
const LINES: Record<Side, string[]> = {
  dawn: [tr('A shadow took our light. Then it went on to the sea.'), tr('It walked over the water. It left no wave, only cold.'), tr('Nothing is left for me here. It eats the day itself.'), tr('I saw its face, little light. It was yours.'), tr('It fears only one thing. You keep coming back.'), tr('I forged its crown. I hope your chain holds.'), tr('I was only the dark between two days. Go and light them.')],
  maw: [tr('You hunt the shadow? It took our light and fled to the sea.'), tr('It crossed my sea without a sound. You are louder. Good.'), tr('I take bones. It takes suns. Hit it harder than me.'), tr('I saw its face, little storm. It was yours.'), tr('It fears only one thing. Nothing stops you for good.'), tr('I forged its crown. Go and break it.'), tr('I was only the dark behind you. The road ahead is yours.')]
}
const SWORN: Record<Side, string> = { dawn: tr('The Unbroken swore to light it again, one kept promise at a time.'), maw: tr('The Relentless will take the fire back, one kept promise at a time.') }
export const BEGINS = tr('A shadow with your face is putting out the sun.')
export const swears = (side: Side) => SWORN[side]
export const lineOf = (side: Side, realm: number) => LINES[side][realm]
/** The wave on which the last boss of a realm falls for good, the first time through. */
export const fallsAt = (realm: number) => (realm + 1) * T.wave.fallsPerRealm * T.wave.perFall
/** The realms whose last boss has fallen. */
export const freed = (best: number) => REALMS.map((_, i) => i).filter(i => best > fallsAt(i))
/** What can be told now: the beginning, or the boss that fell last. Whatever came before it counts as told, so nobody who played for months hears seven in a row. */
export function storyOf(g: Game, best: number): { realm: number | null; ids: string[] } | null {
  if (!g.news) return null
  const done = freed(best), ids = ['story', ...done.map(i => `story-${i}`)].filter(id => !g.news![id]), last = done.at(-1)
  return !ids.length ? null : last === undefined ? { realm: null, ids } : ids.includes(`story-${last}`) ? { realm: last, ids } : null
}
export const tellStory = (g: Game, ids: string[]) => announce(g, ids)
