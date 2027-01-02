import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { FastForward } from 'lucide-react'
import { boonOf } from '../rules/artifact'
import { lookOf } from '../rules/wardrobe'
import { coins, COINS, inPurse } from '../rules/coin'
import type { State } from '../../lib/types'
import { friendly, today } from '../../lib/dates'
import { push } from '../../lib/notes'
import { touch } from '../../lib/touch'
import { playing } from '../../lib/turn'
import { burst, punch } from '../../components/juice'
import { deedsOn, lateDone } from '../rules/signals'
import { blows } from '../rules/dayboss'
import { raised, shareOf, whole } from '../rules/share'
import { bossAt, retry, settle } from '../rules/game'
import { REALMS } from '../rules/items'
import { veilOf } from '../rules/laps'
import { each, held, weakAt } from '../rules/stances'
import { signOf } from '../rules/signature'
import { castIn } from '../rules/spells'
import { procsOf } from '../rules/talents'
import { skillsOf } from '../rules/tree'
import { lookOfPet } from '../rules/pets'
import { FOES, huntsIn, ranksIn, realmOf, SPOILS } from '../rules/spoils'
import { fallsBefore, isBoss } from '../rules/waves'
import type { Reward } from '../rules/types'
import { Bar, Chest, Coin, Count, PixelButton, realmStill, tint } from './bits'
import { layers } from './chest'
import { Road } from './Road'
import { Rewards } from './Rewards'
import { play, useArt, useToday } from './useGame'
import { calm, newsOf } from './news'
import { useStops } from './stops'
import './unlock.css'
import { FLIGHT, onChests, onStrike, rowOf, sendLink, type Strike } from './link'
import { start, type Live, type Look, type Moment, type Size, type Wave } from './live'
import { note } from '../../lib/freezes'
import { askForRating } from '../../lib/rating'
import { get } from '../../lib/store'
import { labelled } from '../../lib/lab'
import { sfx, soon } from '../../lib/sound'
import { pct, tr } from '../../lib/words'

// What the fight cannot say itself, because it stands still or nobody sees it. News of the game, so it lets a tap go first.
const tell = (says: string) => push({ says, game: true })

// Which of today's habits have already had their moment on stage. Kept per device, so a gym session that synced while the app was shut still plays.
const SEEN = labelled('streakbound-cast')
const readSeen = (): string[] => { try { const x = JSON.parse(localStorage.getItem(SEEN) ?? ''); return x.d === today() ? x.ids : [] } catch { return [] } }
const saveSeen = (ids: string[]) => { try { localStorage.setItem(SEEN, JSON.stringify({ d: today(), ids })) } catch { /* only costs a repeat */ } }

// The same for earlier days that were ticked late. Without a note nothing is late yet, or a new device would celebrate the whole week.
const LATE = labelled('streakbound-late')
const readLate = (): string[] | null => { try { const x = JSON.parse(localStorage.getItem(LATE) ?? 'null'); return Array.isArray(x) ? x : null } catch { return null } }

// How many hunts the stage has shown already, and in which realm. What came in while nobody looked is still to be seen.
const HUNTS = labelled('streakbound-hunts')
const shownHunts = (): { of: string; n: number } | null => { try { return JSON.parse(localStorage.getItem(HUNTS) ?? 'null') } catch { return null } }

let dressed = '' // what he had on when the stage last showed him
const WAITS = 75_000 // a boss can stand for a minute, and then he pays for all of it
/** His gold on the stage. It goes up when the coins of a fallen foe land in it, by what that foe dropped. Whatever comes from elsewhere (a chest, a habit, time away) or is spent shows at once, and so does everything when no fight is there to carry it. */
function Purse({ has, rate, of, still, fight, landed }: { has: number; rate: number; of: object; still: boolean; fight: RefObject<Live | null>; landed: RefObject<(n: number) => void> }) {
  const [shown, show] = useState(has), now = useRef(has), hop = useRef<HTMLSpanElement>(null), hopped = useRef(0), was = useRef({ of, at: 0, paid: 0 }); now.current = has
  useEffect(() => { landed.current = n => { const t = was.current.paid = Date.now(); if (now.current >= 1e6 && t - hopped.current > 1800) { hopped.current = t; punch(hop.current, 1.1, 260) } /* a large purse is written short, so the number alone would seem to stand still */ show(x => Math.max(x, Math.min(n, now.current))) } }, [landed])
  useEffect(() => {
    const w = was.current, t = Date.now(), fresh = still || w.of !== of || t - w.at > 5000 || t - w.paid > WAITS; w.of = of; w.at = t; if (fresh) w.paid = t
    show(x => fresh ? has : Math.min(x, has)); fight.current?.gold(has, rate, fresh)
  }, [has, rate, of, still, fight])
  return <span className="purse" ref={hop}><Coin /><Count to={shown} show={inPurse} bump /></span>
}

/** The hero, fighting on his own. Finished habits fire their power here. Tapping his level opens the page about him. camp: on the front page of the game, where a lost fight can be taken up again and chests are opened from the card under it (Next.tsx). */
export function Stage({ s, onHero, camp }: { s: State; onHero: () => void; camp?: boolean }) {
  const { g, v: real, deeds, streaks } = useToday(s, true), [ready, setReady] = useState(false), art = useArt(), cv = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), fight = useRef<Live | null>(null), seen = useRef(true), quiet = useRef(0), moment = useRef(0), covered = useRef(false), still = !s.settings.motion || matchMedia('(prefers-reduced-motion: reduce)').matches
  const { v, frame, gold, skip } = useStops(g, real, streaks, today(), () => !still && !calm() && seen.current && !document.hidden && !covered.current && performance.now() >= quiet.current, ready, () => busy()), level = useRef(v.level)
  const lvl = useRef<HTMLElement>(null), [list, setList] = useState<Reward[] | null>(null), last = useRef({ wave: v.wave, climb: g.climb }), surge = useRef(false), landed = useRef<(n: number) => void>(() => {}), peek = useRef(() => {}), shown = useRef(v.realm), lap = veilOf(v.lap), sky = useRef(lap), hud = useRef<HTMLDivElement>(null), flying = useRef<(() => void)[] | null>(null), struck = useRef(new Set<string>())
  const realm = REALMS[v.realm]
  const say = (text: string, ...m: Moment | []) => { if (still || !seen.current) { tell(text); if (m[0] === 'levelup') sfx('levelup'); else if (m[0] === 'fell') sfx('victory') } else later(() => fight.current?.moment(...(m.length ? m : ['shout', text]) as Moment)) }
  const later = (f: () => void) => { if (flying.current) flying.current.push(f); else f() }
  // A boss shows the health it has left in this fight, everything else how far through the wave he is.
  const scene: Wave = [v.at.wave, v.duel ? 1 - v.duel.foe : v.at.part, v.boss, v.down, v.weak ?? weakAt(v.at.wave), v.foe, !!frame && !frame.near], was0 = useRef(v.down)
  const here = realmOf(v.at.wave), kinds = ranksIn(g, here), ranks = Object.fromEntries(FOES[here].map((f, i) => [f.id, kinds[i]]))
  const look: Look = { realm: list ? shown.current : v.realm, veil: list ? sky.current : lap, tier: v.tier, might: v.power, moves: v.combos, kits: each(x => ({ gear: held(lookOf(s.game), x.id), sheet: v.stances[x.id].sheet, spells: castIn({ g, owned: v.owned }, x.id), procs: procsOf(g, x.id), sign: signOf(g, x.id) ?? undefined })), race: s.game.race, boon: boonOf(g), skills: skillsOf(g), ranks, pet: v.pal && { id: lookOfPet(v.pal.id, v.pal.form), level: v.pal.level } }

  useEffect(() => {
    // Waves cleared while nobody looked are told by Return.tsx, not shouted as a jump.
    let gone = 0; const flip = () => { if (document.hidden) gone = Date.now(); else if (Date.now() - gone > 30 * 60_000) quiet.current = performance.now() + 2500 }
    document.addEventListener('visibilitychange', flip); return () => document.removeEventListener('visibilitychange', flip)
  }, [])
  const acting = useRef(false) // a habit strikes in the fight, or waits for its turn there
  // The fight itself runs beside the page (live.ts). From here it is only told what changed.
  useEffect(() => {
    const el = cv.current; if (!el) return
    const size = (): Size => ({ w: el.clientWidth, h: el.clientHeight, d: devicePixelRatio || 1, top: Math.max(0, (hud.current?.offsetHeight ?? 0) - 12) }), f = fight.current = start(el, { look, size: size(), wave: scene, still }, () => setReady(true), (x, what) => { if (what === 'paid') landed.current(+x); else if (what === 'scene' && box.current) box.current.dataset.scene = x; else if (what === 'acting') acting.current = !!x })
    let on = true; const see = peek.current = () => { const now = seen.current && !document.hidden && !covered.current; if (now !== on) f.see(on = now) }
    // Some WebViews say too late, or never, that the stage is on screen again. So it also looks for itself now and then, or the fight would rest in plain sight.
    const here = () => { const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight }, check = setInterval(() => { if (!document.hidden && seen.current !== here()) { note(`stage was taken for ${seen.current ? 'visible' : 'hidden'}`); seen.current = here() } see() }, 1000)
    const fit = new ResizeObserver(() => f.resize(size())), eye = new IntersectionObserver(e => { seen.current = e[e.length - 1].isIntersecting; see() }); fit.observe(el); if (hud.current) fit.observe(hud.current); eye.observe(el); document.addEventListener('visibilitychange', see)
    return () => { clearInterval(check); fit.disconnect(); eye.disconnect(); document.removeEventListener('visibilitychange', see); fight.current = null; acting.current = false; f.stop() }
  }, [still, s.game.race])
  // Chests open over the whole screen, so the fight behind them can rest.
  useEffect(() => { covered.current = !!list; peek.current() }, [list])
  // A chest that waits to be opened is fetched ahead, or it would fall in unseen.
  const waiting = [...new Set(v.rewards.map(r => r.grade))].join(); useEffect(() => { if (!waiting) return; soon('chest-drop', 'chest-shake', 'chest-burst'); for (const g of waiting.split(',')) layers(g as Reward['grade']).catch(() => {}) }, [waiting])
  // The scenery waits while rewards are open, so the change is seen.
  useEffect(() => { shown.current = look.realm; sky.current = look.veil!; fight.current?.look(look) }, [look.realm, look.veil, v.tier, v.power, v.combos.length, s.game.worn, s.game.oath, lookOf(s.game).artifact, s.game.artifact, s.game.spells, s.game.runes, s.game.sign, v.owned.size, s.game.tree, v.pal?.id, v.pal?.level, v.pal?.form, kinds.join()])
  // Habits finished since we last looked. A link of the chain flies from the row into his weapon, and whatever else happens waits until it has arrived. A level gained by them is announced right after.
  const done = deeds.filter(d => d.done).map(d => d.id).join()
  // Whatever opens by itself (lib/turn.ts) and a big push (stops.ts) wait until he has struck.
  const hold = (ms: number) => { moment.current = Math.max(moment.current, performance.now() + ms) }, busy = () => !document.hidden && !covered.current && (performance.now() < moment.current || seen.current && (acting.current || !!box.current?.dataset.scene))
  useEffect(() => { const f = playing.on = () => busy(); return () => { if (playing.on === f) playing.on = null } }, [])
  const send = ({ el, kind, label, wound }: Strike, first = false) => { if (still || !seen.current || covered.current) { if (still) { box.current?.classList.add('lit'); setTimeout(() => box.current?.classList.remove('lit'), 900) } return tell(label) } flying.current ||= []; hold(FLIGHT); sendLink(el, cv.current!, () => { hold(wound || first ? 1600 : 600); fight.current?.moment('cast', kind, label, { first, wound }); const q = flying.current ?? []; flying.current = null; for (const f of q) f() }) }
  useEffect(() => {
    const had = readSeen(), fresh = deeds.filter(d => d.done && !had.includes(d.id)); saveSeen(done ? done.split(',') : []); if (fresh.length) { surge.current = true; sfx('done') /* one soft sound, whatever the habit */ }
    if (!fresh.length) return; const hits = blows(s, today(), fresh.map(d => d.id)), then = settle(g, k => deedsOn(s, k), today(), g.at), x = shareOf(then, today())
    fresh.forEach((d, i) => { const by = whole(raised(x, d.effort, then.days[today()]?.e ?? 0)); send({ el: rowOf(d.id), kind: d.kind, label: by >= .01 ? tr('{what}: +{p} Power', { what: d.name, p: pct(by) }) : tr('{what} +{n} XP', { what: d.name, n: d.xp }), wound: hits.get(d.id) }, !i && !had.length) })
  }, [done])
  // An earlier day that is ticked late gets the same moment, with its name. What was tapped on the card of yesterday has sent its link already (strike).
  const late = useMemo(() => lateDone(s), [s]), lates = late.map(d => d.key).join()
  useEffect(() => {
    const had = readLate(), fresh = had && g.start ? late.filter(d => !had.includes(d.key)) : []; try { localStorage.setItem(LATE, JSON.stringify([...late.map(d => d.key), ...(done ? done.split(',') : []).map(id => `${today()}/${id}`)])) } catch { /* only costs a repeat */ }
    if (!fresh.length) return; surge.current = true; sfx('done')
    for (const d of fresh.slice(-4)) if (!struck.current.delete(d.key)) send({ el: null, kind: d.kind, label: tr('{day}: {what}', { day: friendly(d.day), what: d.name }), wound: blows(s, d.day, fresh.filter(x => x.day === d.day).map(x => x.key.slice(x.day.length + 1))).get(d.key.slice(d.day.length + 1)) })
  }, [lates, done])
  const rewards = useRef(v.rewards); rewards.current = v.rewards; useEffect(() => onChests(() => { if (rewards.current.length) setList(rewards.current) }), [])
  useEffect(() => onStrike(x => { if (x.key) struck.current.add(x.key); send(x) }), [still])
  // Something new he has on is shown close by, once the stage is in sight again.
  const outfit = JSON.stringify(g.worn); useEffect(() => { if (dressed && dressed !== outfit && !still) fight.current?.moment('worn'); dressed = outfit }, [outfit])
  // The fight on screen follows the waves. A jump is announced: by a habit, or by a boss that falls.
  useEffect(() => {
    // On the way through a big push (stops.ts) the fight is only told where it stands. What it came to is said at its end.
    if (frame) { fight.current?.wave(...scene); return }
    const f = fight.current, was = last.current, jump = g.climb === was.climb ? v.wave - was.wave : 0, fell = jump > 0 && fallsBefore(v.wave) > fallsBefore(was.wave); last.current = { wave: v.wave, climb: g.climb }
    later(() => f?.wave(...scene)); if (!jump) { if (v.down && !was0.current && still) tell(tr('You have fallen')); was0.current = v.down; return } was0.current = v.down
    if (performance.now() < quiet.current) quiet.current = 0
    else if (jump > 1 || surge.current) { surge.current = false; say(tr('+{n} wave|+{n} waves', { n: jump }), 'surge', jump) } else if (fell) { const name = bossAt(fallsBefore(v.wave)); if (camp && seen.current) touch('heavy'); say(tr('{foe} falls', { foe: name }), 'fell', name) } else if (jump > 0 && isBoss(v.wave - 1)) say(tr('{foe} retreats', { foe: v.foe }))
  }, [v.wave, !frame, ...scene])
  useEffect(() => { const x = frame?.says; if (x) say(x.what === 'opens' ? tr('New: {what}', { what: newsOf(x.id, v).name }) : tr(x.what === 'fell' ? '{foe} falls' : '{foe} retreats', { foe: x.name }), ...(x.what === 'fell' ? ['fell', x.name] as Moment : [])) }, [frame])

  // What the habits brought from this realm falls from the next enemies that live here.
  const hunts = g.hunt?.e[here] ?? 0
  useEffect(() => {
    if (!g.hunt) return; const of = `${g.start}/${here}`, was = shownHunts(), from = was?.of === of ? was.n : Infinity, { n, news } = huntsIn(g, here, from); try { localStorage.setItem(HUNTS, JSON.stringify({ of, n })) } catch { /* only costs a repeat */ }
    if (!news.length) return; const list: { foe: number; n: number }[] = []; for (const [i, d] of news.entries()) { const o = i >= 6 && list.find(x => x.foe === d.foe); if (o) o.n += d.n; else list.push({ ...d }) }
    const { id, name } = SPOILS[here]; if (still || !seen.current) tell(tr('+{n} {what}', { n: news.reduce((a, d) => a + d.n, 0), what: name })); else fight.current?.act('bring', list.map(d => ({ k: FOES[here][d.foe].id, id, n: d.n, name })))
  }, [hunts, here, g.start])
  useEffect(() => { if (v.level > level.current) { const text = tr('Level {n}', { n: v.level }), by = v.level - level.current, brings = tr('+{n} talent point|+{n} talent points', { n: by }); say(still && brings ? `${text} · ${brings}` : text, 'levelup', text, brings); later(() => { if (!still) hold(2300); touch('proud'); punch(lvl.current, 1.4, 620); burst(lvl.current, { ring: true, n: 16, reach: 70 }) }) } level.current = v.level }, [v.level])

  const badge = <><b ref={lvl}>{v.level}</b><span><strong><Count to={v.power} bump /> <small>{tr('power')}</small></strong><Bar kind="xp" value={v.into} max={v.need} label={tr('Level progress')} /></span></>
  return <div className="game stage" ref={box} style={tint(art, v.realm)}>
    <img className={'still' + (lap ? ' veil-' + lap : '')} src={realmStill(v.realm)} alt="" />
    <div className="live" ref={cv} onClick={() => { if (box.current?.dataset.scene) fight.current?.act('calmly'); else skip?.() }} role="img" aria-label={tr('Your hero fighting through {realm}', { realm: realm.name })} />
    <div className={'hud' + (v.duel ? ' facing' : '')} ref={hud}>
      <button className="lvl" onClick={onHero} aria-label={tr('Level {n}, {power} power', { n: v.level, power: v.power })}>{badge}</button>
      <Purse has={coins(gold)} rate={v.rate * COINS / 3600} of={frame ?? s.game} still={still} fight={fight} landed={landed} />
      <Road v={v} />
    </div>
    <div className="prow acts">{skip ? <span className="hurry"><PixelButton onClick={skip}>{tr('Skip')}<FastForward size={18} fill="currentColor" strokeWidth={0} aria-hidden /></PixelButton></span> : <>
      {camp && v.down && <PixelButton onClick={() => play(retry)}>{tr('Fight again')}</PixelButton>}
      {!camp && v.rewards.length > 0 && <PixelButton main onClick={() => setList(v.rewards)} label={v.rewards.length > 1 ? tr('Open {n} chest|Open {n} chests', { n: v.rewards.length }) : tr('Open chest')}><Chest grade={v.rewards[0].grade} size={26} />{v.rewards.length > 1 ? tr('Open {n} chest|Open {n} chests', { n: v.rewards.length }) : tr('Open chest')}</PixelButton>}</>}
    </div>
    {list && <Rewards s={s} list={list} realm={v.realm} picture={realmStill(v.realm)} onClose={() => { setList(null); if (list.some(r => r.grade === 'boss' && get().game.loot[r.id])) askForRating(v.full) }} />}
  </div>
}
