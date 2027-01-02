import { foeOf } from '../game/rules/dayboss'
import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Habit, State } from '../lib/types'
import { addDays, keyOf, midnight } from '../lib/dates'
import { blank, fromTemplate, TEMPLATES } from '../lib/store'
import { bank, begin, seen, settle } from '../game/rules/game'
import { deedsOn } from '../game/rules/signals'
import { TOKENS } from '../components/tokens'
import { applyTaps, outdated, snapshot } from './snapshot'

const D = '2026-03-10', noon = +midnight(D) + 12 * 3600_000
const habit = (name: string, id: string): Habit => ({ ...fromTemplate(TEMPLATES.find(t => t.name === name)!, 1), id, created: '2026-03-01' })
const state = (habits: Habit[], more: Partial<State> = {}): State => ({ ...blank(), onboarded: true, habits, ...more })
const o = { ai: false, dark: 0xff0c2423, seen: () => false }

describe('the outlook for the widget', () => {
  it('fights on while the app is closed, exactly as the app would', () => {
    const s = state([habit('Read', 'r')]), g = begin(s.game, D, noon), snap = snapshot({ ...s, game: g }, noon, o)
    expect(snap.waves.length).toBeGreaterThan(20)
    for (const [at, wave, part] of snap.waves) { const x = seen(bank(g, at).game, keyOf(new Date(at))); expect([wave, part]).toEqual([x.wave, Math.round(x.part * 100) / 100]) }
    expect(JSON.stringify(snap).length).toBeLessThan(40_000)
  })
  it('names the boss of each day and the one after him, and nobody in the calm view', () => {
    const s = state([habit('Read', 'r')]), x = { ...s, game: { ...begin(s.game, D, noon), start: D } }, { days } = snapshot(x, noon, o); expect(days[0].foe).toBe(foeOf(x.game, D).name); expect(days[0].next).toBe(days[1].foe)
    expect(snapshot({ ...x, profile: { ...x.profile, calm: true } }, noon, o).days.every(d => !d.foe && !d.next)).toBe(true)
  })
  it('is only sent again when something is different from what it foretold', () => {
    const s = state([habit('Read', 'r')]), g = begin(s.game, D, noon), a = snapshot({ ...s, game: g }, noon, o), at = (m: number, x = s) => outdated(a, noon, snapshot({ ...x, game: g }, noon + m * 60_000, o), noon + m * 60_000)
    expect(at(0)).toBe(false); expect(at(15)).toBe(false); expect(at(31)).toBe(true); expect(at(0, { ...s, logs: { [D]: { r: 1 } } })).toBe(true); expect(outdated(a, noon, a, noon - 1)).toBe(true)
  })
  it('starts each day unticked and lets a streak lapse when a day goes by', () => {
    const s = state([habit('Read', 'r')], { logs: { [addDays(D, -1)]: { r: 1 }, [D]: { r: 1 } } }), { days } = snapshot(s, noon, o)
    expect(days[0]).toMatchObject({ d: D, streak: 2 }); expect(days[0].habits[0].v).toBe(1)
    expect(days[1]).toMatchObject({ d: addDays(D, 1), streak: 2 }); expect(days[1].habits[0].v).toBe(0)
    expect(days[2].streak).toBe(0)
  })
  it('only sends a tap to another app when that app can tick the habit by itself', () => {
    const bend: Habit = { ...habit('Stretch', 'b'), source: { kind: 'app', packageName: 'com.bowerydigital.bend', appName: 'Bend', minMinutes: 3 } }, s = state([bend, { ...habit('Gym', 'g'), source: { kind: 'workout', group: 'gym' } }, habit('Log my food', 'f'), habit('Drink water', 'w'), { ...habit('Walk', 's'), source: { kind: 'steps' } }])
    expect(snapshot(s, noon, o).days[0].habits.map(h => h.act)).toEqual(['tick', 'workout', 'food', 'add', 'home'])
    expect(snapshot(s, noon, { ...o, seen: () => true }).days[0].habits[0]).toMatchObject({ act: 'launch', to: 'com.bowerydigital.bend' })
    expect(snapshot(state([{ ...bend, source: { ...bend.source, watch: true } as Habit['source'] }]), noon, { ...o, seen: () => true }).days[0].habits[0].act).toBe('tick')
  })
  it('leaves out a weekly habit once its week is complete', () => {
    const g = habit('Gym', 'g'), s = state([g], { logs: { '2026-03-09': { g: 1 }, '2026-03-10': { g: 1 }, '2026-03-11': { g: 1 } } }), at = +midnight('2026-03-11') + 3600_000
    const { days } = snapshot(s, at, o); expect(days[0].habits).toHaveLength(1); expect(days[1].habits).toHaveLength(0)
    expect(days.find(d => d.d === '2026-03-16')!.habits).toHaveLength(1)
  })
})

describe('taps made on the widget', () => {
  it('count on the day they were made, stop at the goal, and never undo anything', () => {
    const s = state([habit('Read', 'r'), habit('Drink water', 'w')], { logs: { [D]: { w: 6 } } }), y = addDays(D, -1)
    const n = applyTaps(s, [{ n: '1', id: 'r', d: y }, { n: '2', id: 'w', d: D, add: 1 }, { n: '3', id: 'w', d: D, add: 1 }, { n: '4', id: 'w', d: D, add: 1 }, { n: '5', id: 'gone', d: D }])
    expect(n.logs).toEqual({ [y]: { r: 1 }, [D]: { w: 8 } }); expect(applyTaps(n, [{ n: '6', id: 'r', d: y }])).toBe(n)
  })
  it('still push the hero ahead when the app opens a day later', () => {
    const s = state([habit('Read', 'r')]), g = begin(s.game, D, noon), next = addDays(D, 1), later = noon + 24 * 3600_000
    const n = applyTaps({ ...s, game: g }, [{ n: '1', id: 'r', d: D }]), e = settle(g, d => deedsOn(n, d), next, later)
    expect(e.days[D].e).toBe(100); expect(e.run.wave).toBeGreaterThan(bank(g, later).game.run.wave)
  })
})
it('has every habit picture ready for Android', () => { for (const k in TOKENS) expect(existsSync(`android/app/src/main/assets/widget/${k}.webp`), k).toBe(true) })
