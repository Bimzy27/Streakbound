import { describe, expect, it } from 'vitest'
import { bank, blankGame, settle, view } from './game'
import { hasTwist, LANDS, LAP, LAPS, LAWS, lapAt, lawOf, twistOf, TWISTS, veilOf } from './laps'
import { armed, fridayOf, isThree, nextMonth, threeAhead, threeOf, threeOn, THREES } from './days'
import { lasts, mustHave, needs, PLAIN } from './waves'
import { STANCES, weakAt } from './stances'
import { announce, pageOf, untold } from './unlocks'
import { addDays, weekday } from '../../lib/dates'
import { TUNING as T } from './tuning'
import type { Deed, Game } from './types'

const HOUR = 3600e3, at = (d: string, h = 12) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).getTime()
const hero = (wave: number, day = '2027-02-03', more: Partial<Game> = {}): Game => ({ ...blankGame(), start: addDays(day, -40), race: 'human', rules: 5, at: at(day, 1), tops: [wave], run: { wave, part: 0 }, days: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [addDays(day, i - 40), { e: 100, p: 500, b: 100 }])), news: {}, ...more })
const deed = [{ id: 'a', name: 'A', kind: 'body', part: 1, done: true } as unknown as Deed]
const first = (realm: number, lap = 1) => lap * LAP + realm * LAP / LANDS + 1, where = (id: string, lap = 1) => first([...Array(LANDS).keys()].find(r => twistOf(lap, r)!.id === id)!, lap)

describe('later laps', () => {
  it('leave the first one as it was', () => { expect(lawOf(0)).toBeNull(); expect(twistOf(0, 3)).toBeNull(); expect(veilOf(0)).toBe(0); for (let w = 1; w <= LAP; w++) for (const t of TWISTS) expect(hasTwist(w, t.id)).toBe(false); expect(lapAt(LAP)).toBe(0); expect(lapAt(LAP + 1)).toBe(1) })
  it('each have a law of their own, and no boss asks for the same weapon as the time before', () => {
    expect(new Set([1, 2, 3].map(n => lawOf(n)!.id)).size).toBe(3); expect([1, 2, 3].map(veilOf)).toEqual([1, 2, 3]); expect(veilOf(4)).toBe(1)
    for (const lap of [1, 2, 4]) for (let w = 10; w <= LAP; w += 50) expect(weakAt(lap * LAP + w)).not.toBe(weakAt(w))
    const inRealm = (lap: number, r: number) => new Set(Array.from({ length: 150 }, (_, i) => first(r, lap) + i).filter(w => w % 10).map(weakAt)).size; expect(inRealm(2, 0)).toBe(1); expect(inRealm(1, 0)).toBe(3)
    for (let w = first(0, 3); w < first(0, 3) + 150; w++) if (w % 10 && (w + 1) % 10) expect(weakAt(w)).not.toBe(weakAt(w + 1))
    for (const lap of [1, 2, 3]) for (const s of STANCES) { const n = Array.from({ length: LAP }, (_, i) => weakAt(lap * LAP + i + 1)).filter(x => x === s.id).length / LAP; expect(n).toBeGreaterThan(.25); expect(n).toBeLessThan(.45) }
  })
  it('have every twist once, each in another realm than the time before', () => { for (let lap = 1; lap < 9; lap++) { expect(new Set([...Array(LANDS).keys()].map(r => twistOf(lap, r)!.id)).size).toBe(TWISTS.length); for (let r = 0; r < LANDS; r++) expect(twistOf(lap, r)!.id).not.toBe(twistOf(lap + 1, r)!.id) } })
  it('are about as long as they were, and where a boss is tougher it asks for a sixth more at most', () => {
    const g = where('giants') + 9; let now = 0, then = 0; for (let w = LAP + 1; w <= 2 * LAP; w++) { const p = needs(w); now += lasts(w, p, p, PLAIN); then += lasts(w - (w % 10 ? 0 : 0), p, p, PLAIN) / (w % 10 === 0 && hasTwist(w, 'giants') ? T.laps.tough : 1) } expect(now / then).toBeLessThan(1.12); expect(now / then).toBeGreaterThan(.9)
    expect(mustHave(g, 0) / (mustHave(g, 0) / T.laps.tough ** (1 / T.wave.steep))).toBeLessThan(1.17)
  })
  it('pay for what they say', () => {
    const gold = (w: number) => { const g = hero(w), v = view(g, [], '2027-02-03'); return { v, got: (h: number) => bank(g, g.at + h * HOUR).game } }, a = gold(where('hoard') + 4), b = gold(where('goods') + 4); expect((a.got(.02).gold - 0) / a.v.rate).toBeGreaterThan((b.got(.02).gold - 0) / b.v.rate * 3)
    const done = (w: number) => settle(hero(w, '2027-02-03', { trades: { mine: { w: 0, s: 0 } }, hunt: { e: Array(LANDS).fill(0) } }), () => deed, '2027-02-03', at('2027-02-03', 1)), e = (g: Game) => Math.max(...g.hunt!.e), ore = (g: Game) => g.trades.mine!.w
    expect(e(done(where('spoils'))) / e(done(where('goods')))).toBeCloseTo(2); expect(ore(done(where('goods'))) / ore(done(where('spoils')))).toBeGreaterThan(1.8)
    const surge = (w: number) => view(hero(w), [], '2027-02-03').surge; expect(surge(where('push')) / surge(where('goods'))).toBeCloseTo(1 + T.laps.push)
  })
  it('are told once, on the page Journey', () => { const g = hero(LAP + 1, '2027-02-03', { news: undefined }), n = { ...g, news: {} }; expect(untold(n).big).toContain('lap-1'); expect(untold(n).big).not.toContain('lap-2'); expect(untold(announce(n, ['lap-1'])).big).not.toContain('lap-1'); for (const id of LAPS) expect(pageOf(id)).toBe('journey'); expect(LAWS).toHaveLength(LAPS.length) })
})
describe('three days a month', () => {
  it('are a Friday to Sunday in the middle of every month, known ahead and the same for everybody', () => { let m = '2027-01'; for (let i = 0; i < 40; i++, m = nextMonth(m)) { const f = fridayOf(m); expect(weekday(f)).toBe(4); expect(+f.slice(8)).toBeGreaterThanOrEqual(12); expect(+f.slice(8)).toBeLessThanOrEqual(18); expect([-1, 0, 1, 2, 3].map(n => isThree(addDays(f, n)))).toEqual([false, true, true, true, false]); expect(threeOf(m).id).not.toBe(threeOf(nextMonth(m)).id) } })
  it('come round to all seven, and say nothing to a hero of the first hour', () => { let m = '2027-01'; const all = new Set<string>(); for (let i = 0; i < 7; i++, m = nextMonth(m)) all.add(threeOf(m).id); expect(all.size).toBe(THREES.length); expect(threeOn(hero(50), fridayOf('2027-02'))).toBeNull(); expect(threeAhead(hero(50), '2027-02-01')).toBeNull(); const g = hero(60), f = fridayOf('2027-02'); expect(threeAhead(g, addDays(f, -3))).toMatchObject({ wait: 3, from: f }); expect(threeAhead(g, addDays(f, 1))).toMatchObject({ wait: 0, left: 2 }); expect(threeAhead(g, addDays(f, 3))!.three.id).toBe(threeOf('2027-03').id) })
  const month = (id: string) => { let m = '2027-01'; while (threeOf(m).id !== id) m = nextMonth(m); return fridayOf(m) }
  it('do what they say, and only then', () => {
    const d = month('gold'), earned = (day: string) => { const g = hero(301, day); return bank(g, g.at + HOUR).game.gold }; expect(earned(d) / earned(addDays(d, -1))).toBeGreaterThan(1.5)
    const m = month('magic'), v = view(hero(301, m), [], m); expect(v.weak).toBe('magic'); expect(v.stance).toBe('magic'); expect(v.bossPower).toBe(Math.round(v.stances.magic.boss)); expect(view(hero(301, m), [], addDays(m, 3)).weak).toBeNull(); expect(armed(7, threeOf('2027-02'))).toBe(7)
    const o = month('goods'), got = (day: string) => settle(hero(301, day, { trades: { mine: { w: 0, s: 0 } } }), () => deed, day, at(day, 1)).trades.mine!.w; expect(got(o) / got(addDays(o, -1))).toBeGreaterThan(1.8)
  })
  it('end at midnight, however often anybody looks', () => { const s = addDays(month('gold'), 2), g = { ...hero(301, s), at: at(s, 20) }, whole = bank(g, g.at + 8 * HOUR).game; let n = g; for (let i = 1; i <= 16; i++) n = bank(n, g.at + i * HOUR / 2).game; expect(n.run.wave).toBe(whole.run.wave); expect(n.gold / whole.gold).toBeCloseTo(1, 2) })
  it('wound a boss twice as deep', () => { const d = month('wounds'), part = (day: string) => { const g = hero(1000, day); return settle({ ...g, hunt: null }, () => [{ ...deed[0], part: .02 } as Deed], day, g.at).run }, a = part(d), b = part(addDays(d, -1)); expect(a.wave > b.wave || a.part > b.part).toBe(true) })
})
