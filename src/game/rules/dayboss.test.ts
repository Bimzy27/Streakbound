import { describe, expect, it } from 'vitest'
import { blank } from '../../lib/store'
import { addDays } from '../../lib/dates'
import type { Habit, State } from '../../lib/types'
import { blows, dayBoss, foeOf, nextBoss, waits } from './dayboss'
import { reconcile, settle } from './game'
import { deedsOn } from './signals'
import { raised, shareOf } from './share'
import { REALMS } from './items'

const D = '2026-03-16' // a Monday
const habit = (id: string, p: Partial<Habit> = {}): Habit => ({ id, name: id, icon: 'star', color: 1, schedule: { type: 'daily' }, target: 1, source: { kind: 'manual' }, created: D, ...p })
const state = (habits: Habit[], logs: State['logs'] = {}, more: Partial<State> = {}): State => { const s = blank(); return { ...s, habits, logs, ...more, game: { ...s.game, start: D, race: 'human', ...more.game } } }

describe('the boss of the day', () => {
  it('has a piece for each habit that is wanted, and a full day always fells him', () => {
    const l = ['a', 'b', 'c'].map(id => habit(id))
    expect(dayBoss(state(l), D)).toMatchObject({ of: 3, left: 3, open: 3, name: REALMS[0].bosses[0] })
    const s = state(l, { [D]: { a: 1, b: 1, c: 1 } }); expect(dayBoss(s, D)).toMatchObject({ of: 3, left: 0, open: 0 })
    expect([...blows(s, D, ['a', 'b', 'c']).values()].map(x => [x.left, x.last, x.text])).toEqual([[2, false, '−33%'], [1, false, '−33%'], [0, true, '−33%']])
    expect(blows(state(l, { [D]: { a: 1, b: 1 } }), D, ['b']).get('b')).toMatchObject({ of: 3, left: 1, last: false })
  })
  it('is another one every day, and all 21 come before one is back', () => {
    const names = Array.from({ length: 21 }, (_, n) => foeOf({ start: D }, addDays(D, n))); expect(new Set(names.map(x => x.name)).size).toBe(21)
    for (let n = 1; n < 21; n++) expect(names[n].realm).not.toBe(names[n - 1].realm); expect(foeOf({ start: D }, addDays(D, 21))).toEqual(names[0]); expect(foeOf({ start: D }, addDays(D, -1)).name).toBeTruthy()
  })
  it('asks for nothing that the day does not ask for', () => {
    const weekly = habit('w', { schedule: { type: 'weekly', times: 1 } }), other = habit('o', { schedule: { type: 'days', days: [3] } }), thu = addDays(D, 3)
    expect(dayBoss(state([habit('a'), other]), D)!.of).toBe(1); expect(dayBoss(state([other]), D)).toBeNull(); expect(nextBoss(state([other]), D)!.day).toBe(thu)
    // A goal of the week that is reached stands aside, one that comes on top of it adds no second fall.
    expect(dayBoss(state([habit('a'), weekly], { [D]: { w: 1 } }), addDays(D, 1))!.of).toBe(1)
    const more = state([habit('a'), weekly], { [D]: { w: 1 }, [addDays(D, 1)]: { a: 1, w: 1 } }); expect(blows(more, addDays(D, 1), ['w']).size).toBe(0); expect(blows(more, addDays(D, 1), ['a']).get('a')).toMatchObject({ left: 0, last: true })
    // Skipped and archived ones too, and something to leave out that did not work leaves him standing, with nothing more to do.
    expect(dayBoss(state([habit('a'), habit('b')], {}, { skips: { [D]: { b: 1 } } } as unknown as Partial<State>), D)!.of).toBe(1)
    expect(dayBoss(state([habit('a'), habit('n', { avoid: true } as Partial<Habit>)], { [D]: { a: 1, n: 0 } }), D)).toMatchObject({ of: 2, left: 1, open: 0 })
    expect(dayBoss(state([]), D)).toBeNull()
  })
  it('still takes a late tick on its own day, and is passed over on a planned rest', () => {
    const t = addDays(D, 1), s = state([habit('a'), habit('b')], { [D]: { a: 1, b: 1 } }); expect(blows(s, D, ['b']).get('b')).toMatchObject({ last: true, name: foeOf(s.game, D).name })
    const r = state([habit('a')]); r.game.guards = { [t]: { k: 'rest', from: t } }; expect(nextBoss(r, D)!.day).toBe(addDays(D, 2))
  })
  it('says what waits tomorrow', () => {
    const s = state([habit('a')], { [D]: { a: 1 }, [addDays(D, 1)]: { a: 1 } }), d = addDays(D, 1), n = nextBoss(s, d)!, v = { ahead: [], wave: 9, toChest: 120 }
    expect(waits(s, v, n, d)).toEqual({ what: 'streak', n: 3, id: 'a' }); const u = state([habit('a')]), m = nextBoss(u, D)!
    expect(waits(u, v, m, D)).toEqual({ what: 'habits', n: 1 }); expect(waits(u, { ...v, toChest: 30 }, m, D)).toEqual({ what: 'chest', p: .75 }); expect(waits(u, { ...v, ahead: [{ id: 'x', name: 'X', wave: 11 }] }, m, D)).toEqual({ what: 'opens', name: 'X', wave: 11 })
  })
  it('is the same on two devices, and no habit is worth more because of him', () => {
    const l = [habit('a'), habit('b')], a = settle(state(l).game, d => deedsOn(state(l, { [D]: { a: 1 } }), d), D, 1000), b = settle(state(l).game, d => deedsOn(state(l, { [D]: { a: 1, b: 1 } }), d), D, 2000)
    expect(foeOf(reconcile(a, b) as typeof a, D)).toEqual(foeOf(a, D)); expect(a.days[D].e).toBe(50); expect(b.days[D].e).toBe(100); expect(Object.keys(a).some(k => /boss|foe/i.test(k))).toBe(false)
  })
})
describe('what the habits did', () => {
  it('splits his Power into what he keeps and what today brought', () => {
    const l = [habit('a'), habit('b')], s = state(l, { [D]: { a: 1, b: 1 } }), g = settle(s.game, d => deedsOn(s, d), D, 1000), x = shareOf(g, D)
    expect(x.kept).toBeLessThan(x.power); expect(x.bare).toBeLessThanOrEqual(x.kept); expect(x.level).toBeGreaterThan(1); const one = raised(x, 50, 100); expect(one).toBeGreaterThan(.02); expect((1 + one) ** 2).toBeCloseTo(x.power / x.kept, 5); expect(raised(x, 0, 0)).toBe(0)
    expect(shareOf(s.game, D).kept).toBe(shareOf(s.game, D).power)
  })
})
