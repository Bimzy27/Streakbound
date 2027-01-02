import { describe, expect, it } from 'vitest'
import { blankGame, study, studyHours, view } from './game'
import { finishWork } from './lab'
import { workOn } from './camp'
// @ts-expect-error plain JavaScript without types
import { ICONS } from '../art/icons.js'
import { TUNING as T } from './tuning'
import type { Game } from './types'
import { FLOORS, hangs, learnt, made, over, TOPIC, TOPICS, topOf, under } from './workshop'
import { readdirSync } from 'node:fs'

const D = '2026-03-02', T0 = new Date(2026, 2, 2, 8).getTime(), HOUR = 3600_000
/** A hero whose level holds nothing back, with all the gold there is. */
const rich = (study: Game['study'] = {}): Game => ({ ...blankGame(), start: D, at: T0, gold: 1e18, run: { wave: 231, part: 0 }, days: { [D]: { e: 1e7, p: 0 } }, study })
const all = (n: number) => Object.fromEntries(TOPICS.map(t => [t.id, t.id === 'master' ? 0 : n]))
describe('the workshop', () => {
  it('has seven rows: three of five, then down to one', () => { expect(FLOORS.map(f => f.length)).toEqual([5, 5, 5, 4, 3, 2, 1]); expect(new Set(TOPICS.map(t => t.id)).size).toBe(25) })
  it('hangs on one below a row as wide as its own, on two below a wider one', () => { for (const t of TOPICS) { expect(over(t), t.id).toHaveLength([0, 1, 1, 2, 2, 2, 2][t.row]); if (t.id !== 'master') expect(under(t).length, t.id).toBeGreaterThan(0) } expect(over(TOPIC.temper)).toEqual([TOPIC.smith]); expect(over(TOPIC.master).map(t => t.id)).toEqual(['titan', 'conquest']) })
  it('opens at level 5 of all it hangs on, not at their top', () => {
    const n = T.study.link; expect(hangs(rich({ smith: n - 1 }), TOPIC.temper)).toBe(false); expect(hangs(rich({ smith: n }), TOPIC.temper)).toBe(true)
    expect(hangs(rich({ shields: n }), TOPIC.forging)).toBe(false); expect(hangs(rich({ shields: n, souls: n }), TOPIC.forging)).toBe(true)
    const shut = rich({ smith: n - 1 }); expect(study(shut, 'temper', T0)).toBe(shut); expect(study(rich({ smith: n }), 'temper', T0).lab?.id).toBe('temper')
  })
  it('is worth more the deeper it hangs, and costs more', () => { for (const k of ['gear', 'attrs', 'boss', 'push', 'gold', 'off', 'tough'] as const) { const l = TOPICS.filter(t => t.kind === k).map(t => t.each); expect(l, k).toEqual([...new Set(l)].filter(Boolean).sort((a, b) => a - b)) } expect(T.study.price).toEqual([...T.study.price].sort((a, b) => a - b)) })
  it('ends in one that makes all the others stronger', () => { const g = rich(all(5)); expect(made({ study: { ...g.study, master: 5 } }, 'gear') / made(g, 'gear')).toBeCloseTo(1 + 5 * TOPIC.master.each); expect(view({ ...g, study: { ...g.study, master: 5 } }, [], D).power).toBeGreaterThan(view(g, [], D).power) })
  it('takes no level away from who had them before', () => { const g = rich({ blade: 25, smith: 21 }); expect(learnt(g, 'blade')).toBe(25); expect(study(g, 'smith', T0).lab?.id).toBe('smith'); expect(study(g, 'blade', T0)).toBe(g); expect(topOf(TOPIC.temper)).toBe(T.study.top) })
  it('reaches the last one after about six weeks, and the top of all after a year and a half', () => {
    // Three looks a day and nine habits in ten done, as in the bots (steady).
    let g = rich(), last = 0, done = 0
    for (let d = 0; d < 900 && !done; d++) for (const h of [0, 5.5, 13]) {
      const now = T0 + (d * 24 + h) * HOUR; if (g.lab) g = { ...g, lab: { ...g.lab, until: g.lab.until - T.study.habitHours * .9 / 3 * HOUR } }
      if (g.lab && g.lab.until <= now) g = finishWork(g)
      if (!g.lab) g = workOn(g, now)
      if (!last && hangs(g, TOPIC.master)) last = d; if (!g.lab && TOPICS.every(t => learnt(g, t.id) >= topOf(t))) { done = d; break }
    }
    expect(last).toBeGreaterThan(35); expect(last).toBeLessThan(50); expect(done).toBeGreaterThan(450); expect(done).toBeLessThan(600)
  })
  it('takes longer in a deeper row', () => expect(studyHours(3, {}, 6)).toBe(studyHours(3) * T.study.time[6]))
  it('has a picture for each', () => { const painted = readdirSync(new URL('../../assets/items', import.meta.url)).map(f => f.replace('.webp', '')); for (const t of TOPICS) expect(painted.includes(t.icon) || t.icon in ICONS, t.icon).toBe(true) })
})
