import { LAPS } from './laps'
import { describe, expect, it } from 'vitest'
import type { Habit, State } from '../../lib/types'
import { addDays, midnight } from '../../lib/dates'
import { blank } from '../../lib/store'
import { begin, blankGame, effortOf, open, reconcile, settle, view } from './game'
import { askedOf, dailyChests, fullDay } from './purse'
import { deedsOn } from './signals'
import { canSmall, doSmall, SMALL } from './small'
import { TUNING as T } from './tuning'
import type { Game } from './types'
import { announce, isNew, joinNews, openNow, pageOf, untold, visit, waveOf } from './unlocks'

const D = '2027-01-04', T0 = midnight(D).getTime() + 8 * 3600_000, fresh = () => begin(blankGame(), D, T0), at = (g: Game, wave: number): Game => ({ ...g, run: { wave, part: 0 } })
const habit = (p: Partial<Habit> = {}): Habit => ({ id: 'h', name: 'Read', icon: 'book', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: D, ...p })

describe('what opens', () => {
  it('tells a new hero of each system once, the nearest first, and lessons of the trainer apart', () => {
    expect(untold(fresh())).toEqual({ big: [], small: [] }); const g = at(fresh(), 45); expect(untold(g)).toEqual({ big: ['spells', 'feathers', 'hunt'], small: ['drill-edge'] })
    const n = announce(g, ['spells', 'drill-edge']); expect(untold(n)).toEqual({ big: ['feathers', 'hunt'], small: [] }); expect(announce(n, ['spells'])).toBe(n); expect(isNew(n, 'spells')).toBe(true); expect(isNew(visit(n, 'spells'), 'spells')).toBe(false); expect(visit(visit(n, 'spells'), 'spells')).toEqual(visit(n, 'spells'))
  })
  it('a hero from before has seen everything he has, and hears of what comes next', () => {
    const { news: _, ...old } = at(fresh(), 240), g = begin(old, D, T0); expect(untold(g)).toEqual({ big: [], small: [] }); expect(isNew(g, 'spells')).toBe(false); expect(untold(at(g, 401)).big).toEqual(['wood']); expect(isNew(at(g, 401), 'trades')).toBe(true); expect(begin(g, D, T0)).toBe(g)
  })
  it('every system has a wave and a page, and each page is marked at once', () => { const g = at({ ...fresh(), march: {} as Game['march'], oath: {} as Game['oath'], rivals: {} as Game['rivals'], weekly: {} as Game['weekly'] }, 9999), all = openNow(g); expect(all).toHaveLength(Object.keys(T.opens).length + 12 + LAPS.length); for (const id of all) { expect(waveOf(id)).toBeGreaterThan(1); expect(isNew(visit(g, pageOf(id)), pageOf(id))).toBe(false) } })
  it('two devices know together what each of them has seen', () => {
    expect(joinNews({ a: 1, b: 2 }, { a: 2, c: 1 })).toEqual({ a: 2, b: 2, c: 1 }); expect(joinNews(undefined, { a: 1 })).toEqual({ a: 1 })
    const a = announce(at(fresh(), 45), ['spells']), b = visit(at(fresh(), 45), 'hunt'); expect(reconcile(a, b).news).toEqual({ hero: 2, spells: 1, hunt: 2 })
  })
})
describe('the one small thing', () => {
  const app = (game: Game, habits: Habit[] = []): State => ({ ...blank(), onboarded: true, habits, game })
  it('meets the first boss, once for each hero', () => {
    const g = fresh(); expect(canSmall(g)).toBe(true); const n = doSmall(g, 'water', D, T0 + 1000), s = app(n); expect(canSmall(n)).toBe(false); expect(doSmall(n, 'breath', D, T0 + 2000)).toBe(n); expect(doSmall(g, 'nothing', D, T0)).toBe(g)
    const done = settle(n, d => deedsOn(s, d), D, T0 + 2000); expect(done.days[D].e).toBe(T.small.effort); expect(done.run.wave).toBeGreaterThan(T.wave.perBoss); expect(view(done, [], D).rewards.map(r => r.id)).toContain('chest-0')
    expect(settle(done, d => deedsOn({ ...s, game: done }, d), addDays(D, 1), T0 + 864e5).days[addDays(D, 1)]?.e ?? 0).toBe(0); expect(canSmall({ ...done, ledger: {} })).toBe(false)
  })
  it('never counts among the habits of the day', () => {
    const s = app(doSmall(fresh(), 'breath', D, T0), [habit()]), l = deedsOn(s, D); expect(l).toHaveLength(2); expect(askedOf(l).map(d => d.id)).toEqual(['h']); expect(fullDay(l)).toBe(false); expect(effortOf(l)).toBe(T.small.effort)
    const all = { ...s, logs: { [D]: { h: 1 } } }; expect(effortOf(deedsOn(all, D))).toBe(T.fullDay + T.small.effort); expect(dailyChests(s.game, d => deedsOn(app(s.game), d), D)).toEqual([])
  })
  it('two devices cannot be paid twice', () => { const a = doSmall(fresh(), 'water', D, T0 + 5), b = doSmall(fresh(), 'breath', D, T0 + 9); expect(deedsOn(app({ ...a, ledger: { ...a.ledger, ...b.ledger } }), D).map(d => d.name)).toEqual([SMALL[0].name]) })
})
it('the chest of a new hero can be opened before anything else', () => { const g = fresh(), r = view(g, [], D).rewards[0]; expect(open(g, r, T0).loot[r.id].items).toHaveLength(1) })
