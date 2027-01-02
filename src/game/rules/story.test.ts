import { describe, expect, it } from 'vitest'
import { blank } from '../../lib/store'
import { REALMS } from './items'
import { fallsAt, freed, lineOf, storyOf, swears, tellStory } from './story'
import type { Game } from './types'

const g = (news: Game['news'] = {}): Game => ({ ...blank().game, race: 'human', start: '2027-01-01', news })
describe('the thread of story', () => {
  it('has a short line for every realm on both sides', () => {
    for (const s of ['dawn', 'maw'] as const) { expect(swears(s)).toBeTruthy(); REALMS.forEach((_, i) => { const l = lineOf(s, i); expect(l.split(' ').length, l).toBeLessThanOrEqual(13); expect(l).not.toMatch(/miss|streak|skip|rest\b|lazy|weak|fail|quit|body|eat well/i) }) }
  })
  it('begins once, and goes on when the last boss of a realm falls for good', () => {
    const a = storyOf(g(), 1)!; expect(a).toEqual({ realm: null, ids: ['story'] }); const n = tellStory(g(), a.ids); expect(storyOf(n, fallsAt(0))).toBeNull(); const b = storyOf(n, fallsAt(0) + 1)!; expect(b).toEqual({ realm: 0, ids: ['story-0'] }); expect(storyOf(tellStory(n, b.ids), fallsAt(1))).toBeNull(); expect(freed(fallsAt(6) + 1)).toHaveLength(7)
  })
  it('tells who played for long only the latest', () => { const a = storyOf(g(), fallsAt(4) + 1)!; expect(a.realm).toBe(4); expect(a.ids).toHaveLength(6); expect(storyOf(tellStory(g(), a.ids), fallsAt(5))).toBeNull() })
  it('waits for a hero', () => { expect(storyOf({ ...g(), news: undefined }, 900)).toBeNull() })
})
