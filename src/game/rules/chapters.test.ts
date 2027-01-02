import { describe, expect, it } from 'vitest'
import { addDays, midnight } from '../../lib/dates'
import { bookOf, bynameOf, callHim, mark } from './book'
import { markAt } from './deeds'
import { gather } from './layers'
import { allowed, isOpen, LATER, offers, swear, told, VOWS, vowsAtOnce } from './chapters'
import { ascend, begin, blankGame, fillGame, open, reconcile, settle, train, view } from './game'
import { ITEMS } from './items'
import { doToday, give, maxed } from './lab'
import { AWAY, glimpse, since } from './since'
import { TUNING as T } from './tuning'
import { paid, wayTo } from './tree'
import type { Game } from './types'
import { blank, fromTemplate, TEMPLATES } from '../../lib/store'
import type { State } from '../../lib/types'

const D = '2027-01-04', HOUR = 3600_000, T0 = midnight(D).getTime() + 8 * HOUR
/** A hero with n full days behind him, today included, at a wave. */
const hero = (wave: number, n: number, p: Partial<Game> = {}): Game => ({ ...begin(blankGame(), addDays(D, 1 - n), T0), run: { wave, part: 0 }, days: Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(D, -i), { e: 100, p: 0, b: 100, k: { focus: 100 } }])), ...p })
const see = (g: Game) => view(g, [], D)

describe('what opens when', () => {
  it('never two systems at the same wave, and always says what is next', () => { const w = Object.values(T.opens); expect([...w].sort((a, b) => a - b)).toEqual(w); expect(new Set(w).size).toBe(w.length); expect(see(hero(60, 1)).next).toMatchObject({ id: 'weekly', wave: T.opens.weekly }); expect(see(hero(140, 2, { weekly: { from: D, won: {} } })).next).toMatchObject({ wave: T.opens.mine }); const on = (w: number, n: number) => see(settle(hero(w, n), () => [], D, T0)).next; expect(on(800, 10)).toMatchObject({ wave: T.opens.hand }); expect(on(800, 90)).toMatchObject({ wave: T.opens.hand }); expect(on(T.opens.twin, 1)).toBeNull() })
  it('asks for waves alone, never for full days', () => { const has = (w: number, n: number) => { const g = settle(hero(w, n), () => [], D, T0); return (['weekly', 'march', 'hand', 'oath', 'table', 'rivals', 'old', 'twin'] as const).filter(id => isOpen(g, id)) }; expect(has(T.opens.weekly - 1, 200)).toEqual([]); expect(has(T.opens.march, 0)).toEqual(['weekly', 'march', 'rivals']); expect(has(T.opens.twin, 0)).toHaveLength(8) })
  it('leaves who came by full days what they had opened', () => { const old = { ...hero(500, 50), rules: 4 }, n = begin(old, D, T0); expect(n.kept).toEqual(['march', 'hand', 'oath', 'table']); expect(vowsAtOnce(n)).toBe(1); expect(isOpen(n, 'table')).toBe(true); expect(begin(n, D, T0)).toBe(n); expect(isOpen(settle(n, () => [], D, T0), 'march')).toBe(true); expect(begin({ ...hero(500, 2), rules: 4 }, D, T0).kept).toEqual([]) })
  it('leaves an old player everything he had opened', () => {
    const { rules: _, ...bare } = hero(260, 9), old = { ...bare, rules: 2 }, n = begin(old, D, T0); expect(n.kept).toEqual(['relics', 'mine', 'study', 'wood']); expect(see(n).layers.filter(l => l.open)).toEqual(see(old).layers.filter(l => l.open)); expect(begin(n, D, T0)).toBe(n); expect(isOpen(n, 'fish')).toBe(false); expect(isOpen(hero(260, 9), 'wood')).toBe(false)
    const { days: _d, loot: _l, forge: _f, ledger: _e, guards: _g, ...far } = hero(260, 9, { acted: 9 }); expect(isOpen({ ...fillGame(reconcile(old, far)) }, 'wood')).toBe(true) // whichever device was used last
  })
})
describe('vows', () => {
  it('are offered three at a time, the same ones on every device', () => { const g = hero(T.opens.twin, 3); expect(offers(g, 1)).toEqual([]); for (let c = 2; c < 30; c++) { const o = offers(g, c); expect(o).toHaveLength(3); expect(offers(structuredClone(g), c)).toEqual(o) } expect(new Set(Array.from({ length: 30 }, (_, c) => offers(g, c)).flat()).size).toBe(VOWS.length); expect(offers(hero(900, 90), 2).map(v => v.id)).toEqual(['giants', 'dawn', 'craft']) })
  it('can only be sworn when offered, and two only later', () => { const g = hero(900, 20), far = hero(T.opens.twin, 20); expect(allowed(g, ['hand', 'giants', 'dawn'], 2)).toEqual(['giants']); const o = offers(far, 2).map(v => v.id); expect(allowed(far, o, 2)).toHaveLength(2); expect(swear(g, ['giants'])).toBe(g); const on = swear({ ...g, climb: 2, tops: [900, 900] }, ['giants']); expect(on.vow).toEqual(['giants']); expect(swear(on, ['dawn'])).toBe(on) })
  it('do what they say', () => {
    const g = hero(900, 60, { loot: Object.fromEntries(['heart', 'heart', 'quill'].map((relic, i) => [`b0-${i + 1}`, { items: [], gold: 0, at: 1, relic }])), feast: 'stew', gold: 1e6, train: { might: 5 } }), under = (id: string, x = g) => see({ ...x, vow: [id] }), v = see(g), power = (id: string) => under(id).power / v.power
    expect(under('giants').power).toBeGreaterThan(v.power); expect(under('giants').bossPower / under('giants').power).toBeLessThan(v.bossPower / v.power); expect(under('giants').relics).toEqual(v.relics); expect(under('giants').level).toBe(v.level) // the quill must not rewrite old experience
    expect(under('dawn').surge / v.surge).toBeCloseTo(T.vows.dawn.surge); expect(under('dawn').secs).toBeGreaterThan(v.secs); expect(under('craft').trades[0].rate / v.trades[0].rate).toBeCloseTo(T.vows.craft.work); expect(under('craft').rate).toBeLessThan(v.rate)
    expect(train({ ...g, vow: ['hand'] }, 'might').train.might).toBe(5); expect(power('hand')).toBeLessThan(1); expect(under('hand').ascend).toBeGreaterThan(v.ascend); expect(under('table').bossPower / under('table').power).toBeGreaterThan(v.bossPower / v.power)
    const kept = { ...g, chapters: [{ c: 0, f: 20, d: 9, v: ['dawn'] }, { c: 1, f: 20, d: 9, v: ['craft'] }, { c: 2, f: 9, d: 2, v: ['hand'] }] }; expect(under('old', kept).power).toBeGreaterThan(see(kept).power); expect(under('old').power).toBe(v.power)
    for (const id of VOWS.map(x => x.id)) { expect(power(id), id).toBeGreaterThan(.7); expect(under(id).rewards).toEqual(v.rewards) }
  })
})
describe('setting out again', () => {
  it('pays for every full day, and more the further he got', () => { const f = (w: number, n: number) => see(hero(w, n, { climb: 1, tops: [w] })).ascend; expect(f(800, 14)).toBeCloseTo(2 * f(800, 7), -1); expect(f(1600, 14)).toBeGreaterThan(1.5 * f(800, 14)); expect(see(hero(T.opens.feathers - 1, 14)).ascend).toBe(0) })
  it('brings a first skill on day one, without a habit done, but only once', () => {
    const g = hero(T.opens.feathers, 0), a = ascend(g, D, ['giants']); expect(see(g).ready.feathers).toBe(true); expect(a.feathers).toBe(paid(wayTo(a, 'fury-s'))); expect(a.vow).toEqual([]); expect(told(a)).toBe(0)
    const again = { ...a, run: { ...a.run, wave: 40 } }; expect(see(again).ascend).toBe(0); expect(ascend(again, D)).toBe(again)
  })
  it('offers a vow only when what it turns is open', () => { const at = (w: number) => offers(hero(w, 1), 2).map(v => v.id); expect(at(T.opens.relics - 1)).toEqual([]); expect(at(T.opens.relics)).toEqual(['giants', 'dawn']); expect(at(T.opens.mine)).toEqual(['giants', 'dawn', 'craft']) })
  it('leaves a chest with a find and a relic, but only after a full chapter', () => {
    const full = ascend(hero(900, T.feathers.full), D, ['giants']), short = ascend(hero(900, T.feathers.full - 2), D), chest = (g: Game) => see(g).rewards.filter(r => r.id.startsWith('chapter-')); expect(full).toMatchObject({ climb: 1, vow: [] }); expect(ascend(hero(900, 2 * T.feathers.full, { climb: 1, tops: [900] }), D, ['giants']).vow).toEqual(['giants']); expect(chest(full)).toHaveLength(1); expect(chest(short)).toHaveLength(0); expect([told(full), told(short)]).toEqual([1, 0])
    const l = open(full, chest(full)[0], T0).loot['chapter-0']; expect(l.items).toHaveLength(1); expect(l.relic).toBeTruthy(); expect(l.gold).toBe(T.chapter.gold); expect(see(ascend(full, D)).wave).toBe(1); expect(ascend(full, D)).toBe(full) // nothing for doing it twice
  })
})
describe('the Book of Deeds', () => {
  const s = hero(1, 1)
  it('starts empty, fills with what he finds, and can be finished', () => { const b = bookOf(s, see(s)); expect(b.n).toBe(3) /* the spells of the three weapons he starts with */; expect(b.sections.find(x => x.id === 'items')!.pages).toHaveLength(ITEMS.filter(i => i.rarity !== 'poor').length); const m = { ...maxed(s, D, T0), chapters: VOWS.map((v, c) => ({ c, f: 50, d: 9, v: [v.id] })) }, all = bookOf(m, see(m)); expect(all.sections.filter(x => x.n < x.pages.length).map(x => x.id)).toEqual([]); expect(all.n).toBe(all.of) })
  it('pays a bonus for good at each mark, and never takes one back', () => {
    const know = (g: Game) => gather(g, D), few = give(s, ITEMS.filter(i => i.rarity !== 'poor').slice(0, 40).map(i => i.id)), g = mark(know(few)); expect(mark(know(s))).toBe(s); expect(g.deeds).toBe(10); expect(mark(know(g))).toBe(g); expect(see(g).rate / see(few).rate).toBeCloseTo(1.1, 1); expect(see(g).power).toBe(see(few).power)
    const at = (deeds: number) => see({ ...hero(800, 9), deeds }); expect(at(25).power).toBeGreaterThan(at(10).power); expect(at(50).trades[0].rate / at(25).trades[0].rate).toBeCloseTo(1.15); expect(at(100).power).toBeGreaterThan(at(50).power); expect(at(100).power / at(0).power).toBeLessThan(1.5)
    expect(mark(know({ ...s, deeds: 50 })).deeds).toBe(50); const { days: _d, loot: _l, forge: _f, ledger: _e, guards: _g, ...far } = { ...s, deeds: 50 }; expect(reconcile(g, far).deeds).toBe(50); expect([0, 9, 10, 37, 99, 100].map(markAt)).toEqual([0, 0, 10, 25, 50, 100])
  })
  it('gives titles to those who earned them, and never power', () => { const ids = ITEMS.map(i => i.id), g = give(s, ids), v = see(g), n = callHim(g, v, 'items'); expect(bynameOf(n)).toBe('Full Armory'); expect(see(n).power).toBe(v.power); expect(callHim(s, see(s), 'items')).toBe(s); expect(bynameOf(callHim(n, v, 'items'))).toBe('') })
})
describe('since last time', () => {
  const base = blank(), s: State = { ...base, onboarded: true, habits: TEMPLATES.slice(0, 3).map((t, i) => ({ ...fromTemplate(t, i), created: D, source: { kind: 'manual' as const } })), game: hero(81, 3) }
  it('tells what went up while he fought alone', () => { const n = since(glimpse(s, T0)!, glimpse(s, T0 + 8 * HOUR)!)!; expect(n.hours).toBeCloseTo(8); expect(n.wave![1]).toBeGreaterThan(81); expect(n.gold).toBeGreaterThan(0); expect(n.level).toBeUndefined(); expect(n.habits).toBe(0) })
  it('counts habits that ticked themselves', () => { const did = doToday(s, T0 + 2 * HOUR); expect(since(glimpse(s, T0)!, glimpse(did, T0 + 2 * HOUR)!)!.habits).toBe(3) })
  it('keeps quiet after a short break, another hero, or nothing at all', () => { const a = glimpse(s, T0)!; expect(since(a, glimpse(s, T0 + AWAY - 1)!)).toBeNull(); expect(since({ ...a, start: '2020-01-01' }, glimpse(s, T0 + 5 * HOUR)!)).toBeNull(); expect(since(a, { ...a, at: T0 + 5 * HOUR })).toBeNull(); expect(since({ ...a, gold: 1e9, wave: 900, power: 1e9 }, { ...a, at: T0 + 5 * HOUR })).toBeNull(); expect(glimpse(blank(), T0)).toBeNull() })
  it('says nothing about waves when another chapter began meanwhile', () => { const a = glimpse(s, T0)!; expect(since(a, { ...a, at: T0 + 5 * HOUR, climb: 1, wave: 400, gold: a.gold + 5 })!.wave).toBeUndefined() })
  it('names what opened', () => { const a = glimpse(s, T0)!; expect(since(a, { ...a, at: T0 + 5 * HOUR, open: [...a.open, 'mine'] })!.opened).toEqual(['mine']) })
})
it('spreads what comes later', () => { for (let i = 1; i < LATER.length; i++) { const by = T.opens[LATER[i].id] - T.opens[LATER[i - 1].id]; expect(by).toBeGreaterThanOrEqual(200); expect(by).toBeLessThanOrEqual(500) } })
it('lists everything a wave opens before it is open, and nothing after', () => {
  const all = [...Object.values(T.opens), ...Object.values(T.train.drills).map(d => d[0])].sort((a, b) => a - b), waves = (n: number) => see(hero(n, 9)).ahead.map(x => x.wave)
  expect(waves(1)).toEqual(all); expect(waves(102)).toEqual(all.filter(n => n > 102)); expect(waves(2001)).toEqual([])
  expect(see(hero(102, 9)).ahead.slice(0, 4).map(x => x.id)).toEqual(['weekly', 'dungeons', 'mine', 'spells'])
})
