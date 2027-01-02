import { describe, expect, it } from 'vitest'
import { keyOf, midnight } from '../../lib/dates'
import { makeCamp, nextUp, type Waiting } from './camp'
import { treatsOf } from './pets'
import { view } from './game'
import { build, playDays, PROFILES } from './lab'
import { gather } from './layers'
import { stepsOf } from './march'
import { baitOf } from './water'
import { strikesOf } from './mine'
import { gemsOf, tokensOf } from './purse'
import { streaksOf } from './signals'
import type { Game } from './types'

const NOW = midnight('2027-03-10').getTime() + 9 * 3600_000, NONE: Waiting = { daily: false, carve: false, camp: false, open: 0 }
const at = (id: string, lazy = 2) => { const m = playDays(build(PROFILES.find(p => p.id === id)!, NOW, { race: 'orc' }), lazy, false), day = keyOf(new Date(m.now)), g = m.s.game, v = view(g, streaksOf(m.s, day), day); return { g, day, v, now: m.now } }

describe('making camp', () => {
  it('does the chores, says what it did, and has nothing left to do afterwards', () => {
    const { g, day, v, now } = at('trades'), t = performance.now(), { g: n, did } = makeCamp(g, day, now, v.rate), ms = performance.now() - t
    expect(did.map(d => d.id)).toEqual(expect.arrayContaining(['mine', 'trades', 'study'])); expect(did.every(d => d.n > 0 && Number.isInteger(d.n))).toBe(true); const f = gather(n, day); expect([strikesOf(f), baitOf(f), treatsOf(f)]).toEqual([0, 0, 0])
    expect(view(n, [], day).power).toBeGreaterThanOrEqual(v.power); expect(makeCamp(n, day, now, v.rate).did).toEqual([]); expect(ms).toBeLessThan(1500)
    for (const [x, some] of [[g, true], [n, false]] as const) { const t = performance.now(); expect(makeCamp(x, day, now, v.rate, true).did.length > 0).toBe(some); const took = performance.now() - t; expect(took).toBeLessThan(200) }
  })
  it('never spends what is scarce or chosen', () => {
    for (const id of ['trades', 'end', 'max', 'second', 'study']) {
      const { g, day, now, v } = at(id), { g: n } = makeCamp(g, day, now, v.rate), same = (x: Game) => [gemsOf(x), tokensOf(x, 'shield'), tokensOf(x, 'pause'), x.ledger, x.tree, x.feathers, x.climb, x.runes, x.delve, x.march, x.rivals, x.oath, x.artifact?.kind, x.sign, x.hunt, x.looks, x.race, Object.values(x.pets?.own ?? {}).map(p => p.form)]
      expect(same(n), id).toEqual(same(g)); expect(n.gold).toBeGreaterThanOrEqual(0); expect(stepsOf(gather(n, day))).toBe(stepsOf(gather(g, day))); if (!Object.keys(g.talents).length) expect(n.talents).toEqual(g.talents)
    }
  }, 30000)
  it('keeps the gold the Oath Weapon waits for', () => {
    const { g, day, now } = at('end'), f = gather(g, day), o: Game = { ...g, gold: 1e6, oath: { kind: 'blade', step: 0, from: f.effort, base: 0, at: now, done: {} } }, { g: n } = makeCamp(o, day, now, 1000), poor = makeCamp({ ...o, oath: null }, day, now, 1000)
    expect(n.gold).toBeGreaterThan(poor.g.gold)
  })
})
describe('the next thing to do', () => {
  it('goes from what waits to be opened over what is new to the chores, and ends in rest', () => {
    const { g, v } = at('max'), calm = { ...v, rewards: [], down: false, pets: v.pets.map(p => ({ ...p, fresh: false })), marks: {}, ready: {} }, seen = { ...g, news: undefined }
    expect(nextUp(g, { ...v, rewards: [{} as never] }, NONE).id).toBe('chest'); expect(nextUp(seen, calm, { ...NONE, daily: true, camp: true })).toEqual({ id: 'daily', page: 'daily' }); expect(nextUp(seen, { ...calm, marks: { gear: true, rivals: true } }, NONE).id).toBe('gear')
    expect(nextUp(seen, { ...calm, ready: { march: true } }, { ...NONE, camp: true }).id).toBe('march'); expect(nextUp(seen, calm, { ...NONE, camp: true, open: 2 }).id).toBe('camp'); expect(nextUp(seen, calm, { ...NONE, open: 2 }).id).toBe('habits'); expect(nextUp(seen, calm, NONE).id).toBe('rest')
  })
  it('leaves only a few gold marks', () => { for (const id of ['trades', 'second', 'study', 'end']) { const { v } = at(id); expect(Object.values(v.marks).filter(Boolean).length, id).toBeLessThanOrEqual(5) } }, 30000)
})
