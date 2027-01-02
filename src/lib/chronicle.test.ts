import { describe, expect, it } from 'vitest'
import type { DateKey, State } from './types'
import { addDays, midnight, range } from './dates'
import { blank } from './store'
import { beforeOf, joinMonths, keepMonths, newPage, newThree, pageOf, pagesOf, saidOf, tell, unread } from './chronicle'
import { blankGame, reconcile, settle, view } from '../game/rules/game'
import { fridayOf, threeOf } from '../game/rules/days'
import { deedsOn, streaksOf } from '../game/rules/signals'
import { playDays } from '../game/rules/lab'

const noon = (d: DateKey) => +midnight(d) + 12 * 3600_000, h = (id: string, created: DateKey) => ({ id, name: 'Secret ' + id, icon: 'book', color: 1, schedule: { type: 'daily' as const }, target: 1, source: { kind: 'manual' as const }, created })
const ticks = (id: string, l: DateKey[]) => l.map(d => [d, id] as const)
function made(start: DateKey, done: (readonly [DateKey, string])[], today: DateKey): State { const logs: State['logs'] = {}; for (const [d, id] of done) (logs[d] ??= {})[id] = 1; const s: State = { ...blank(), onboarded: true, habits: [h('a', start), h('b', start)], logs, game: { ...blankGame(), start, at: noon(today), race: 'human', news: {} } }; return { ...s, game: settle(s.game, d => deedsOn(s, d), today, noon(today)) } }
const wrote = (s: State, d: DateKey): State => ({ ...s, game: keepMonths(s, d, () => view(s.game, streaksOf(s, d), d)) })
const S = made('2027-01-05', [...ticks('a', range('2027-01-05', '2027-01-24')), ...ticks('b', range('2027-01-11', '2027-01-15'))], '2027-02-02')

describe('the chronicle', () => {
  it('counts what was done, habits first', () => { const p = pageOf(S, '2027-01', '2027-02-02')!; expect(p).toMatchObject({ n: 25, d: 20, top: [['a', 20], ['b', 5]], week: ['2027-01-11', 12] }); expect(p.worn).toBeUndefined() })
  it('has no page for a month without a habit, and never says so', () => { expect(pageOf(S, '2027-02', '2027-02-02')).toBeNull(); const s = wrote(made('2027-01-05', ticks('a', ['2027-01-06', '2027-03-04']), '2027-04-03'), '2027-04-03'); expect(Object.keys(s.game.months!)).toEqual(['2027-01', '2027-03']); expect(pagesOf(s, '2027-04-03')).toEqual(['2027-01', '2027-03', '2027-04']) })
  it('writes the month down once it is over, with the hero as he was', () => {
    expect(keepMonths(S, '2027-01-31', () => { throw Error() })).toBe(S.game); const s = wrote(S, '2027-02-02'), p = s.game.months!['2027-01']; expect(p.worn).toEqual({}); expect(p.level).toBeGreaterThan(0); expect(wrote(s, '2027-02-02').game).toBe(s.game); expect(wrote(s, '2027-05-02').game.months!['2027-01']).toBe(p)
  })
  it('takes in what comes late for a week, and never gets poorer', () => {
    const s = wrote(S, '2027-02-02'), more = { ...s, logs: { ...s.logs, '2027-01-30': { b: 1 } } }, less = { ...s, habits: s.habits.slice(0, 1) }
    expect(wrote(more, '2027-02-05').game.months!['2027-01'].n).toBe(26); expect(wrote(more, '2027-02-05').game.months!['2027-01'].worn).toEqual(s.game.months!['2027-01'].worn); expect(wrote(more, '2027-02-09').game).toBe(s.game); expect(wrote(less, '2027-02-05').game).toBe(s.game)
  })
  it('gives months from before it came a page without the hero', () => { const s = wrote(made('2026-11-10', ticks('a', ['2026-11-12', '2026-12-01']), '2027-01-20'), '2027-01-20'); expect(Object.keys(s.game.months!)).toEqual(['2026-11', '2026-12']); expect(s.game.months!['2026-12'].worn).toBeUndefined() })
  it('keeps no name of a habit', () => expect(JSON.stringify(wrote(S, '2027-02-02').game.months)).not.toContain('Secret'))
  it('tells of a new page once, and only while it is new', () => {
    const g = wrote(S, '2027-02-02').game; expect(newPage(g, '2027-02-02')).toBe('2027-01'); expect(newPage(g, '2027-02-20')).toBeNull(); const t = tell(g, saidOf('2027-01'), 1); expect(newPage(t, '2027-02-02')).toBeNull(); expect(unread(t)).toBe(true); expect(unread(tell(t, saidOf('2027-01'), 2))).toBe(false)
  })
  it('tells of the three days while they last, and never afterwards', () => { const g = { ...S.game, tops: [60] }, f = fridayOf('2027-02'); expect(newThree(g, f)?.id).toBe(threeOf('2027-02').id); expect(newThree(g, addDays(f, 3))).toBeNull(); expect(newThree({ ...S.game, run: { wave: 5, part: 0 } }, f)).toBeNull() })
  it('joins two devices to the same book, whichever comes first', () => {
    const a = wrote(S, '2027-02-02').game.months!, b = { '2027-01': { ...a['2027-01'], n: 30, worn: undefined }, '2026-12': a['2027-01'] }, x = joinMonths(a, b)!, y = joinMonths(b, a)!
    expect(x).toEqual(y); expect(x['2027-01'].n).toBe(30); expect(x['2027-01'].worn).toEqual(a['2027-01'].worn); expect(Object.keys(x).sort()).toEqual(['2026-12', '2027-01'])
    const g = { ...S.game, months: a }; expect(reconcile(g, S.game).months).toEqual(a); expect(reconcile(S.game, g).months).toEqual(a)
  })
  it('is played along in the lab, and shows who he was before', () => { const m = playDays({ now: noon('2027-01-30'), s: { ...S, game: { ...S.game, at: noon('2027-01-30') } } }, 31), g = m.s.game; expect(Object.keys(g.months!)).toEqual(['2027-01', '2027-02']); expect(beforeOf(g, '2027-02')![0]).toBe('2027-01'); expect(beforeOf(g, '2027-01')).toBeNull(); expect(g.months!['2027-02'].three).toBe(threeOf('2027-02').id) }, 30_000)
})
