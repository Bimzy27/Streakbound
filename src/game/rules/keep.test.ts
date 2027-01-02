import { describe, expect, it } from 'vitest'
import { BEACON, build, buildAll, builtOf, canBuild, fuel, nextOf, PARTS, partsOf, spareOf, toHelp, WORKS } from './keep'
import { bank, blankGame, reconcile, view, workAll } from './game'
import { dishCost, HALLS, hallCost, raise, season, stock } from './trades'
import { toCrafts, toLevel, toStock, toWave } from './lab'
import { TUNING as T } from './tuning'
import type { Game } from './types'

const DAY = '2027-03-01', NOW = new Date(2027, 2, 1, 12).getTime()
const hero = (goods: number): Game => { let g: Game = toWave(toLevel({ ...blankGame(), race: 'human', start: '2027-01-01', at: NOW, gold: 1e9 }, DAY, 20), 700); for (const t of ['mine', 'wood', 'fish'] as const) g = toStock(g, t, goods); return g }

describe('the stronghold', () => {
  it('opens with its wave, and every step costs more than the one before', () => {
    const early = toWave(hero(1e6), T.opens.keep - 10); expect(buildAll(early)).toBe(early)
    for (const w of WORKS) { const l = w.costs.map(c => Object.values(c).reduce((a, b) => a + b!, 0)); expect(l).toEqual([...l].sort((a, b) => a - b)) }
  })
  it('takes only what is spare, so no upgrade has to wait for it', () => {
    for (const n of [0, 500, 3000, 20_000, 200_000, 5e6]) {
      const g = hero(n), b = buildAll(g); for (const t of ['mine', 'wood', 'fish'] as const) expect(stock(b, t)).toBeGreaterThanOrEqual(Math.min(stock(g, t), stock(g, t) - spareOf(g)[t]))
      for (const h of HALLS) if (raise(g, h.id, 99) !== g) expect(raise(b, h.id, 99), `${n} ${h.id}`).not.toBe(b)
      if (season(g, 'stew', 99) !== g) expect(stock(b, 'fish')).toBeGreaterThanOrEqual(dishCost(0))
    }
    expect(spareOf(hero(hallCost(0) - 1)).wood).toBe(0)
  })
  it('gives no Power and takes no gold, but for the beacon', () => {
    const g = hero(5e6), b = buildAll(g), v = view(g, [], DAY), w = view({ ...b, trades: g.trades }, [], DAY); expect(partsOf(b)).toBe(PARTS); expect(b.gold).toBe(g.gold); expect([w.power, w.rate, w.secs, w.bossPower]).toEqual([v.power, v.rate, v.secs, v.bossPower])
    const lit = build(b, 'beacon', 1000); expect(builtOf(lit, 'beacon')).toBe(1); expect(lit.gold).toBe(g.gold - fuel(1000)); expect(nextOf(lit, BEACON)!.fish).toBeGreaterThan(nextOf(b, BEACON)!.fish!)
    expect(canBuild({ ...b, gold: 0 }, BEACON, 1000)).toBe(false); expect(buildAll(b)).toBe(b)
  })
  it('lets its people do the day only for who wants it, and only once something lives there', () => {
    const g = bank({ ...hero(0), at: NOW - 1000 }, NOW).game; expect(toHelp(g)).toBe(g); const on = toHelp({ ...g, keep: { w: { keep: 1 } } }); expect(on.keep!.help).toBe(true); expect(toHelp(on).keep).toEqual({ w: { keep: 1 } })
    const busy = toCrafts(on, DAY, 5), idle = workAll(busy, DAY, NOW); expect(idle).not.toBe(busy); expect(workAll(idle, DAY, NOW)).toBe(idle)
  })
  it('keeps what either of two devices built', () => {
    const g = bank(hero(0), NOW).game, a = { ...g, acted: 5, keep: { w: { wall: 3, tree: 1 }, help: true } }, b = { ...g, acted: 9, keep: { w: { wall: 1, lamp: 2 } } }
    expect(reconcile(a, b).keep).toEqual({ w: { wall: 3, tree: 1, lamp: 2 } }); expect(reconcile(b, a).keep).toEqual(reconcile(a, b).keep); expect(reconcile(a, { ...g, acted: 1 }).keep).toEqual(a.keep)
  })
})
