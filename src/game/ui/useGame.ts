import { useEffect, useMemo, useRef, useState } from 'react'
import { noteDeed } from '../rules/oath'
import { formOf, noteWeek, THEMES } from '../rules/weekly'
import { RUNGS, weekLevel } from '../rules/weeklevel'
import { says as saysGift } from '../rules/tree'
import type { State } from '../../lib/types'
import { get, set } from '../../lib/store'
import { today } from '../../lib/dates'
import { isStill } from '../../components/juice'
import { found, news, see } from './Found'
import { bank, begin, settle, view, workAll, worth } from '../rules/game'
import { TUNING } from '../rules/tuning'
import { deedsOn, streaksOf } from '../rules/signals'
import { mark } from '../rules/book'
import { MARKS } from '../rules/deeds'
import { LOOK_MARKS } from '../rules/wardrobe'
import { discover, PETS } from '../rules/pets'
import { gather } from '../rules/layers'
import { gives, QUESTS, seek } from '../rules/quests'
import { SETS, wholeSets } from '../rules/chase'
import { CHASED } from '../rules/items'
import { toSet } from './spot'
import { way } from '../../lib/trail'
import { credit, dailyChests } from '../rules/purse'
import type { Game, Reward, Streak, View } from '../rules/types'
import { pct, tr } from '../../lib/words'
import { sfx } from '../../lib/sound'


export type Art = typeof import('../art/index.js')
let loaded: Art | null = null, loading: Promise<Art> | null = null
export const loadArt = (): Promise<Art> => loaded ? Promise.resolve(loaded) : (loading ??= Promise.all([import('../art/index.js'), document.fonts?.load('20px "Lilita One"').catch(() => {})]).then(([m]) => (loaded = m)).catch(e => { loading = null; throw e }))
/** The art engine arrives on its own, after the rest of the app. */
export function useArt(): Art | null {
  const [a, setA] = useState(loaded)
  useEffect(() => { if (!a) loadArt().then(setA, () => {}) }, [a])
  return a
}
/** Something the person chose. The fight is worked out up to now first, so it is never re-fought with the new strength. */
export const play = (f: (g: Game) => Game) => { const now = Date.now(), g = bank(get().game, now).game, n = f(g); if (n !== g) set(s => ({ ...s, game: { ...n, acted: now } })) }
/** The same for a change of gear, which can be heard. */
export const equip = (f: (g: Game) => Game) => { const before = JSON.stringify(get().game.worn); play(f); if (JSON.stringify(get().game.worn) !== before) sfx('equip') }

/** What one finished habit brings: experience, hours of fighting at once, and how much of a chest. */
export interface Worth { effort: number; xp: number; hours: number; chest: number }
/** daily: full days whose chest is still waiting in the store. */
export interface Today { streaks: Streak[]; g: Game; v: View; now: number; daily: Reward[]; deeds: ({ id: string; name: string; kind: import('../rules/types').Kind; done: boolean; extra: boolean } & Worth)[] }
/** The hero as he is right now. With live on, it follows the fight every second, or every five for someone who asked for less motion.
 *  The check on a simulated phone relies on that: Android can only read a screen that has been quiet for a second. */
export function useToday(s: State, live = false): Today {
  const [tick, setTick] = useState(Date.now), d = today(), now = Math.max(tick, s.game.at), streaks = useMemo(() => streaksOf(s), [s]), daily = useMemo(() => dailyChests(s.game, k => deedsOn(s, k), d), [s, d])
  useEffect(() => { if (!live) return; const next = () => { if (!document.hidden) setTick(Date.now()) }, h = setInterval(next, isStill() ? 5000 : 1000); document.addEventListener('visibilitychange', next); return () => { clearInterval(h); document.removeEventListener('visibilitychange', next) } }, [live])
  return useMemo(() => {
    const g = bank(s.game, now).game, deeds = deedsOn(s, d), v = view(g, streaks, d), w = worth(deeds)
    return { g, v, now, daily, streaks, deeds: deeds.map(x => ({ id: x.id, name: x.name, kind: x.kind, extra: x.extra, done: x.part >= 1, effort: w.get(x.id)!, xp: Math.round(w.get(x.id)! * (1 + v.boost)), hours: v.surge * w.get(x.id)! / TUNING.fullDay, chest: Math.round(w.get(x.id)! / TUNING.effortPerChest * 100) })) }
  }, [s, d, now, daily])
}

/** Writes each day's effort down as it happens, and saves the fight now and then. The only place where habits flow into the game. */
export function Keeper({ s }: { s: State }) {
  const [beat, setBeat] = useState(0); useEffect(() => { const h = setInterval(() => { if (!document.hidden) setBeat(n => n + 1) }, 20_000); return () => clearInterval(h) }, [])
  useEffect(() => {
    if (!s.onboarded) return
    const d = today(), now = Date.now(), n = settle(begin(s.game, d, now), k => deedsOn(s, k), d, now)
    if (n !== s.game) set(x => x.game === s.game ? { ...x, game: n } : x) // not onto a hero that was just reset
  }, [s, beat]) // and now and then, because a wave that opens something may be reached while nothing else happens
  // A streak that passed another two weeks or month has earned a token. Only looked for when a habit changed, not with every step of the fight.
  const day = today()
  useEffect(() => {
    if (!s.onboarded || !s.game.start) return
    const h = setTimeout(() => { const x = get(), n = credit(x, day, Date.now()); if (n === x.game) return; set(y => y.game === x.game ? { ...y, game: n } : y); for (const [t, name, says] of [['shield', tr('Streak shield'), tr('Your streak earned you a streak shield')], ['pause', tr('Streak pause'), tr('Your streak earned you a streak pause')]] as const) if (Object.keys(n.ledger).some(k => k.startsWith(`streak-${t}-`) && !x.game.ledger[k])) news({ art: t, name, says }) }, 400)
    return () => clearTimeout(h)
  }, [s.onboarded, s.game.start, s.habits, s.logs, s.workouts, s.foods, s.daily, s.appUsage, s.game.guards, s.game.days, day])
  // A pet can be found by a habit, by the fight or by something done in the game, so this looks a moment after anything changed, and now and then while the fight goes on.
  useEffect(() => {
    if (!s.onboarded || !s.game.start || PETS.every(p => s.game.pets?.own[p.id])) return
    const h = setTimeout(() => { const x = get(), now = Date.now(), g = bank(x.game, now).game, n = discover(gather(g, day), () => streaksOf(x), now); if (n === g) return; set(y => y.game === x.game ? { ...y, game: n } : y); if (get().game === n) news({ art: 'layer-pets', name: tr('A new pet'), says: tr('Something has followed you home'), act: see('pets') }) }, 600)
    return () => clearTimeout(h)
  }, [s, day, beat])
  // Who lets the people of the stronghold do the day's work has it done a moment after a habit brought some.
  useEffect(() => {
    if (!s.onboarded || !s.game.keep?.help) return
    const h = setTimeout(() => { const x = get(), now = Date.now(), g = bank(x.game, now).game, n = workAll(g, day, now); if (n !== g) set(y => y.game === x.game ? { ...y, game: n } : y) }, 1200)
    return () => clearTimeout(h)
  }, [s.onboarded, s.game.keep?.help, s.game.days, day])
  // A chased item from outside the professions, in the same way.
  useEffect(() => {
    if (!s.onboarded || !s.game.start || QUESTS.every(x => s.game.finds?.[x.id])) return
    const h = setTimeout(() => { const x = get(), now = Date.now(), g = bank(x.game, now).game, n = seek(gather(g, day), () => streaksOf(x), now); if (n === g) return; set(y => y.game === x.game ? { ...y, game: n } : y); const won = QUESTS.filter(q => n.finds?.[q.id] && !g.finds?.[q.id]); if (won.length && get().game === n) found(won.map(q => q.id)) }, 900)
    return () => clearTimeout(h)
  }, [s, day, beat])
  // A set he has just found the last item of: said a moment after the item itself, because its bonus is for good.
  const sets = wholeSets(s.game), had = useRef(s.onboarded ? sets : null)
  useEffect(() => {
    if (!s.onboarded) return
    const was = had.current; had.current = sets; const won = was && sets.filter(x => !was.includes(x)); if (won?.length !== 1) return
    const h = setTimeout(() => { news({ art: CHASED[won[0]][0].id, name: tr('{name} is complete', { name: SETS[won[0]].name }), says: gives(won[0]).join(', '), act: { label: tr('See it'), go: () => { toSet(won[0]); way.go('book') } } }) }, 4200); return () => clearTimeout(h)
  }, [sets.join(), s.onboarded])
  // A deed for the Oath Weapon is written down, because dungeon runs are forgotten after some weeks.
  useEffect(() => { if (noteDeed(s.game) === s.game) return; const h = setTimeout(() => { set(y => ({ ...y, game: noteDeed(y.game) })); news({ art: 'oa-blade-3', name: tr('Oath Weapon'), says: tr('Your deed for the Oath Weapon is done'), act: see('oath') }) }, 700); return () => clearTimeout(h) }, [s.game])
  // The weekly challenge is won the moment its goal is reached. Looked for again on a new day, because phone data can come in late.
  useEffect(() => { if (noteWeek(s.game, day) === s.game) return; const h = setTimeout(() => { const x = get(), n = noteWeek(x.game, day), had = x.game.weekly?.won, won = n.weekly && THEMES.find(t => (n.weekly!.won[t.id]?.length ?? 0) > (had?.[t.id]?.length ?? 0)); set(y => ({ ...y, game: noteWeek(y.game, day) })); if (won) { const l = weekLevel(n), rung = RUNGS.find(r => r.at === l && l > weekLevel(x.game)); news({ art: `sigil-${formOf(n, won.id)}`, name: won.name, says: rung ? saysGift(rung.gift, rung.n) : l > weekLevel(x.game) ? tr('Weekly level {n}', { n: l }) : tr('Weekly challenge won'), act: see('weekly') }) } }, 800); return () => clearTimeout(h) }, [s.game, day])
  // The same for a mark in the Book of Deeds or the wardrobe. Its bonus counts from here on, so the fight up to now is banked first.
  useEffect(() => {
    if (!s.onboarded || !s.game.start || (s.game.deeds ?? 0) >= MARKS[MARKS.length - 1].at && (s.game.looks?.mark ?? 0) >= LOOK_MARKS[LOOK_MARKS.length - 1].at) return
    const h = setTimeout(() => { const x = get(), g = bank(x.game, Date.now()).game, n = mark(gather(g, day)); if (n === g) return; set(y => y.game === x.game ? { ...y, game: n } : y); if (get().game !== n) return; if (n.deeds !== g.deeds) news({ art: `seal-${n.deeds}`, name: tr('Book of Deeds {p} full', { p: pct(n.deeds! / 100) }), says: MARKS.find(m => m.at === n.deeds)!.says, act: see('book') }); else news({ art: 'layer-wardrobe', name: tr('Wardrobe {p} full', { p: pct(n.looks!.mark! / 100) }), says: LOOK_MARKS.find(m => m.at === n.looks!.mark)!.says, act: see('wardrobe') }) }, 900)
    return () => clearTimeout(h)
  }, [s, day, beat])
  useEffect(() => { document.documentElement.toggleAttribute('data-still', !s.settings.motion) }, [s.settings.motion])
  useEffect(() => {
    // Time away is only paid for a day at a go, so every visit has to be noted, but not every second.
    const save = () => { const g = get().game, now = Date.now(); if (g.start && now - g.at > 10 * 60_000) set(s => ({ ...s, game: bank(g, now).game })) }
    let soon = setTimeout(save, 3000); const each = setInterval(save, 60_000), flip = () => { clearTimeout(soon); if (document.hidden) save(); else soon = setTimeout(save, 3000) }
    document.addEventListener('visibilitychange', flip); return () => { clearTimeout(soon); clearInterval(each); document.removeEventListener('visibilitychange', flip) }
  }, [])
  return null
}
