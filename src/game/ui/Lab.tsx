import { useEffect, useState, type ReactNode } from 'react'
import { RUNES } from '../rules/runes'
import { TOPICS } from '../rules/workshop'
import { coins, COINS } from '../rules/coin'
import { firstOath } from '../rules/oath'
import { ARTIFACTS } from '../rules/artifact'
import type { State } from '../../lib/types'
import { fmt, today } from '../../lib/dates'
import { fridayOf, monthOf, nextMonth } from '../rules/days'
import { firstTime, leaveLab, lookAgain, realNow, setClock } from '../../lib/lab'
import { flush, get, readReal, set, useStore } from '../../lib/store'
import { Sheet } from '../../components/ui'
import { allPets, build, doToday, findPet, finishWork, toLast, give, LAST, maxed, type Moment, openAll, playDays, PROFILES, spend, take, toForge, allOaths, findAll, toFort, toFriends, toOath, toRival, toArtifact, toKeep, artifactLevel, toRunes, toSigil, toSwap, toChapter, toCrafts, toFull, toForms, toHunt, toRanks, toStock, toTrade, toLevel, toLoss, toMastery, toPurse, toRelic, toSpells, toSpoils, toTreats, toWave, undoToday } from '../rules/lab'
import { MARKS } from '../rules/deeds'
import { sworn, VOWS } from '../rules/chapters'
import { TRADES } from '../rules/trades'
import { bank, forgeOf, retry, wearBest } from '../rules/game'
import { gemsOf, tokensOf } from '../rules/purse'
import { forgetPacks } from '../rules/patron'
import { seekOn } from '../rules/quests'
import { chaseAll, chaseOn } from '../rules/chase'
import { ITEMS, KINDS, NOUN, RARITIES, REALMS, RELICS } from '../rules/items'
import { TRACKS } from '../rules/drills'
import { type RaceId, RACES } from '../rules/races'
import { streaksOf } from '../rules/signals'
import { isArm } from '../rules/stances'
import { TUNING } from '../rules/tuning'
import type { Game, ItemSlot, Kind } from '../rules/types'
import { labNews } from '../../lib/news'
import { BONDS, forgetBonds, settleBond } from '../rules/bond'
import { forgetFriends } from '../rules/invite'
import { ItemIcon, PixelButton, RARITY, tint } from './bits'
import { knowsTo, seeAll } from '../rules/unlocks'
import { forgetLast } from './Return'
import { play, useArt, useToday } from './useGame'
import './lab.css'

/** The tools of the test lab (lib/lab.ts), on top of every screen. Only loaded there. What they do is worked out in rules/lab.ts. */
type Tab = 'profiles' | 'time' | 'hero' | 'items'
const TABS: [Tab, string][] = [['profiles', 'Profiles'], ['time', 'Time'], ['hero', 'Hero'], ['items', 'Items']]
const HOUR = 3600_000

/** Starts over from another moment. The page is opened again, so nothing on screen still belongs to the hero before. */
/** A hero that was played or put somewhere by the lab knows what he has, apart from what opened last. */
const atWave = (g: Game, wave: number) => knowsTo(toWave(g, wave), wave), knowing = (m: Moment) => m.s.game.start ? { ...m.s, game: seeAll(m.s.game) } : m.s
async function enter(m: Moment) { setClock(m.now); set(() => knowing(m)); await flush(); forgetLast(); location.reload() }
/** Goes on from another moment without leaving the screen. */
function jump(m: Moment) { setClock(m.now); set(() => knowing(m)); forgetLast(); lookAgain() }
const now = (): Moment => { const t = Date.now(), s = get(); return { now: t, s: { ...s, game: bank(s.game, t).game } } }

/** A number to set. It counts once it is finished, not with every digit: wave 1 on the way to 151 would take chests away. */
function Dial({ name, value, set, step = 1, min = 0, max = 999 }: { name: string; value: number; set: (n: number) => void; step?: number; min?: number; max?: number }) {
  const [t, setT] = useState(String(value)); useEffect(() => setT(String(value)), [value])
  const to = (n: number) => { const x = Math.min(max, Math.max(min, Math.floor(n))); if (Number.isFinite(x) && x !== value) set(x); else setT(String(value)) }
  return <li><b>{name}</b><span className="dial"><button aria-label={`Less, ${name}`} disabled={value <= min} onClick={() => to(value - step)}>−</button>
    <input type="number" inputMode="numeric" aria-label={name} value={t} onChange={e => setT(e.target.value)} onBlur={() => to(parseFloat(t))} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
    <button aria-label={`More, ${name}`} disabled={value >= max} onClick={() => to(value + step)}>+</button></span></li>
}
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section><h3>{title}</h3>{children}</section>

function Profiles({ busy, run }: { busy: string; run: (id: string, f: () => Promise<void>) => void }) {
  const [race, setRace] = useState<RaceId>('human'), [none, setNone] = useState(false)
  return <>
    <div className="pair"><label>People<select value={race} onChange={e => setRace(e.target.value as RaceId)}>{RACES.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label></div>
    <ul className="rows">{PROFILES.map(p => <li key={p.id}><div className="wide"><b>{p.name}</b><small>{p.says}</small></div><PixelButton label={`Load ${p.name}`} disabled={!!busy} onClick={() => run(p.id, () => enter(build(p, realNow(), { race })))}>{busy === p.id ? 'Playing…' : 'Load'}</PixelButton></li>)}
      <li><div className="wide"><b>A copy of my real hero</b><small>{none ? 'There is no real hero on this device yet' : 'As it is now. The real one stays as it is'}</small></div><PixelButton label="Load my real hero" disabled={!!busy || none} onClick={() => run('mine', async () => { const s = await readReal(); if (s) await enter({ s, now: realNow() }); else setNone(true) })}>Load</PixelButton></li></ul></>
}
const until = (d: string) => Math.round((Date.parse(d) - Date.parse(today())) / 86400e3), threeStart = () => { const m = monthOf(today()); return fridayOf(m) > today() ? fridayOf(m) : fridayOf(nextMonth(m)) }
function Time({ run, busy }: { busy: string; run: (id: string, f: () => Promise<void>) => void }) {
  const [smart, setSmart] = useState(true)
  return <>
    <Part title="Play on, with every habit done"><div className="prow">{[[1, '1 day'], [7, '1 week'], [30, '1 month']].map(([n, name]) => <PixelButton main key={n} disabled={!!busy} onClick={() => run('play', async () => jump(playDays(now(), n as number, smart)))}>{name}</PixelButton>)}</div>
      <label className="check"><input type="checkbox" checked={smart} onChange={e => setSmart(e.target.checked)} />Open chests and spend gold along the way</label></Part>
    <Part title="Let time pass, doing nothing"><div className="prow">{[[1, '1 hour'], [8, '8 hours'], [24, '1 day'], [72, '3 days']].map(([n, name]) => <PixelButton key={n} onClick={() => { setClock(Date.now() + (n as number) * HOUR); lookAgain() }}>{name}</PixelButton>)}</div><p>A hero fights alone for {TUNING.gold.away} hours at most, longer with a Camp Lantern.</p></Part>
    <Part title="Chronicle"><div className="prow"><PixelButton onClick={() => run('play', async () => jump(playDays(now(), until(nextMonth(monthOf(today())) + '-01'), smart)))}>To the next month</PixelButton><PixelButton onClick={() => run('play', async () => jump(playDays(now(), until(threeStart()), smart)))}>To the three days</PixelButton></div></Part>
    <Part title="Today's habits"><div className="prow"><PixelButton onClick={() => set(s => doToday(s, Date.now()))}>Finish all</PixelButton><PixelButton onClick={() => set(s => undoToday(s, Date.now()))}>Untick all</PixelButton></div></Part></>
}
const JUMPS: [number, string][] = [[TUNING.opens.spells, 'Spells'], [TUNING.opens.feathers, 'Ascension'], [TUNING.opens.relics, 'Relics'], [TUNING.opens.dungeons, 'Dungeons'], [TUNING.opens.mine, 'Mining'], [TUNING.opens.study, 'Workshop'], [TUNING.opens.wood, 'Woodcutting'], [TUNING.opens.fish, 'Fishing'], [TUNING.opens.keep, 'Stronghold'], [TUNING.opens.march, 'The Long March'], [LAST, 'Second lap'], [2101, 'Third lap'], [3151, 'Fourth lap'], [TUNING.opens.oath, 'Oath Weapon'], [TUNING.opens.rivals, 'Rivals'], [TUNING.opens.artifact, 'Artifact weapon'], [TUNING.opens.twin, 'Two vows']]
function Hero({ s }: { s: State }) {
  const { g, v } = useToday(s, true), d = today(), rec = (key: 'train' | 'study', id: string, n: number) => play(x => ({ ...x, [key]: { ...x[key], [id]: n } })), per = TUNING.wave.perFall, realm = per * TUNING.wave.fallsPerRealm
  return <>
    <Part title="Waves"><ul className="rows"><Dial name="Wave" value={g.run.wave} min={1} max={9999} set={n => play(x => atWave(x, n))} /></ul>
      <div className="prow"><PixelButton onClick={() => play(x => atWave(x, Math.ceil(x.run.wave / 10) * 10 + (x.run.wave % 10 ? 0 : 10)))}>Next boss</PixelButton><PixelButton onClick={() => play(x => atWave(x, Math.floor((x.run.wave - 1) / per + 1) * per + 1))}>Next boss chest</PixelButton><PixelButton onClick={() => play(x => atWave(x, Math.floor((x.run.wave - 1) / realm + 1) * realm + 1))}>Next realm</PixelButton><PixelButton onClick={() => play(x => knowsTo(x, Math.max(x.run.wave, ...x.tops)))}>Announce the last again</PixelButton></div>
      <div className="prow"><PixelButton disabled={!v.boss} onClick={() => play(toLoss)}>Lose to this boss</PixelButton><PixelButton disabled={!g.run.down} onClick={() => play(retry)}>Fight it again</PixelButton></div>
      <div className="prow">{JUMPS.map(([n, name]) => <PixelButton key={n} onClick={() => play(x => atWave(x, n))}>{name} {n}</PixelButton>)}</div></Part>
    <Part title="Hero"><ul className="rows"><Dial name="Level" value={v.level} min={1} max={150} set={n => play(x => toLevel(x, d, n))} /><Dial name="Gold" value={coins(g.gold)} step={100000} max={1e15} set={n => play(x => ({ ...x, gold: n / COINS }))} /><Dial name="Feathers" value={g.feathers} step={10} max={9999} set={n => play(x => ({ ...x, feathers: n }))} /></ul>
      <p>A level comes with the effort behind it, so raising it fills chests too. Habits of the last week always count.</p>
      <div className="prow"><PixelButton onClick={() => play(x => openAll(x, streaksOf(get()), d, Date.now()))}>Open {v.rewards.length} chests</PixelButton><PixelButton onClick={() => play(x => spend(x, d, Date.now()))}>Spend for me</PixelButton><PixelButton onClick={() => play(x => ({ ...x, race: undefined }))}>Create hero again</PixelButton><PixelButton onClick={() => play(toSwap)}>Free race swap</PixelButton><PixelButton main onClick={() => play(x => maxed(x, d, Date.now()))}>Max everything</PixelButton></div></Part>
    <Part title="Ascension"><ul className="rows"><Dial name="Climb" value={g.climb + 1} min={1} max={60} set={n => play(x => toChapter(x, n))} /></ul>
      <div className="prow"><PixelButton onClick={() => play(x => toFull(x, d))}>Make this climb full</PixelButton><PixelButton onClick={() => play(x => ({ ...x, tree: undefined }))}>Take all feathers back</PixelButton></div>
      <div className="prow">{VOWS.map(o => <PixelButton key={o.id} main={sworn(g, o.id)} onClick={() => play(x => ({ ...x, vow: sworn(x, o.id) ? x.vow!.filter(y => y !== o.id) : [...x.vow ?? [], o.id] }))}>{o.name}</PixelButton>)}</div></Part>
    <Part title="Store"><ul className="rows"><Dial name="Gems" value={gemsOf(g)} step={100} max={1e6} set={n => play(x => toPurse(x, 'g', n - gemsOf(x)))} /><Dial name="Streak shields" value={tokensOf(g, 'shield')} max={99} set={n => play(x => toPurse(x, 's', n - tokensOf(x, 'shield')))} /><Dial name="Streak pauses" value={tokensOf(g, 'pause')} max={99} set={n => play(x => toPurse(x, 'p', n - tokensOf(x, 'pause')))} /></ul>
      <div className="prow"><PixelButton onClick={() => play(x => toPurse(x, 'p', 1))}>One more pause</PixelButton><PixelButton onClick={() => play(forgetPacks)}>Forget supporter packs</PixelButton></div><p>The Store tab only shows here. Packs are announced after a week of full days, and paying is pretended.</p></Part>
    <Part title="Trainer"><ul className="rows">{TRACKS.map(t => <Dial key={t.id} name={t.name} value={g.train[t.id] ?? 0} set={n => rec('train', t.id, n)} />)}</ul></Part>
    <Part title="Spells"><div className="prow">{[1, 5, 10, 15, 20, 25].map(n => <PixelButton key={n} onClick={() => play(x => toSpells(x, n))}>All at {n}</PixelButton>)}{RUNES.map((r, i) => <PixelButton key={r} onClick={() => play(x => toRunes(x, i))}>All {r}</PixelButton>)}<PixelButton onClick={() => play(x => toRunes(x, -1))}>No element</PixelButton><PixelButton onClick={() => play(x => give(x, ITEMS.filter(i => isArm(i.slot)).map(i => i.id)))}>Give every weapon</PixelButton></div></Part>
    <Part title="Dungeons"><div className="prow"><PixelButton onClick={() => play(y => toCrafts(y, d, 20))}>20 keys</PixelButton><PixelButton onClick={() => play(y => toSpoils(y, Date.now(), true))}>Chest, side won</PixelButton><PixelButton onClick={() => play(y => toSpoils(y, Date.now(), false))}>Chest, side lost</PixelButton></div></Part>
    <Part title="The Oath Weapon"><div className="prow"><PixelButton onClick={() => play(y => ({ ...y, oath: firstOath() }))}>Forget the oath</PixelButton><PixelButton onClick={() => play(y => toOath(y, d, y.oath?.step ?? 0, Date.now()))}>Step ready</PixelButton><PixelButton onClick={() => play(y => toOath(y, d, 5, Date.now()))}>Last step</PixelButton><PixelButton onClick={() => play(y => allOaths(y, Date.now()))}>All three</PixelButton></div></Part>
    <Part title="Artifact weapon">{ARTIFACTS.map(a => <div className="prow" key={a.id}>{[1, 12, 24, 35].map(n => <PixelButton key={n} main={g.artifact?.kind === a.id && v.artifact?.level === n} onClick={() => play(y => toArtifact(toWave(y, Math.max(y.run.wave, TUNING.opens.artifact)), d, a.id, n, Date.now(), true))}>{a.id} {n}</PixelButton>)}</div>)}
      <div className="prow"><PixelButton disabled={!g.artifact} onClick={() => play(y => toArtifact(y, d, y.artifact!.kind as 'axe', artifactLevel(y, d) + 1, Date.now(), false))}>One level more, empty tree</PixelButton><PixelButton onClick={() => play(y => ({ ...y, artifact: null }))}>Forget it</PixelButton></div></Part>
    <Part title="Weekly challenge"><div className="prow"><PixelButton onClick={() => play(y => toSigil(y, d))}>Win this week</PixelButton><PixelButton onClick={() => play(y => toSigil(y, d, true))}>All sigils</PixelButton></div></Part>
    <Part title="Sign of a shared oath"><div className="prow">{BONDS.map(n => <PixelButton key={n} onClick={() => play(g => settleBond(g, n, Date.now())?.g ?? g)}>{n} days</PixelButton>)}<PixelButton onClick={() => play(forgetBonds)}>None</PixelButton></div></Part>
    <Part title="Invited friends"><div className="prow">{([[1, 3], [2, 7], [TUNING.invite.plate, 7], [TUNING.invite.friends, 30]] as const).map(([n, m]) => <PixelButton key={n} onClick={() => labNews(toFriends(n, m))}>{n} with {m} days</PixelButton>)}<PixelButton onClick={() => { labNews([]); play(forgetFriends) }}>None</PixelButton></div></Part>
    <Part title="Rivals"><div className="prow"><PixelButton onClick={() => play(y => toRival(y, d, 0))}>First rival</PixelButton><PixelButton onClick={() => play(y => toRival(y, d, y.rivals?.beat ?? 0, y.rivals?.wins ?? 0, true))}>Duel ready</PixelButton><PixelButton onClick={() => play(y => toRival(y, d, y.rivals?.beat ?? 0, 2, true))}>Third duel</PixelButton><PixelButton onClick={() => play(y => toRival(y, d, 6))}>All six</PixelButton></div></Part>
    <Part title="The Long March"><div className="prow"><PixelButton onClick={() => play(y => toCrafts(y, d, 20))}>20 steps</PixelButton><PixelButton onClick={() => play(y => toFort(y, d, y.march?.fort ?? 0, true))}>To the gates</PixelButton><PixelButton onClick={() => play(y => toFort(y, d, (y.march?.fort ?? 0) + 1))}>Next fortress</PixelButton><PixelButton onClick={() => play(y => toFort(y, d, 0))}>Start over</PixelButton></div></Part>
    <Part title="Pets"><div className="prow"><PixelButton onClick={() => play(x => findPet(x, d, Date.now()))}>Find the next one</PixelButton><PixelButton onClick={() => play(x => allPets(x, d, Date.now()))}>All, fully grown</PixelButton><PixelButton onClick={() => play(x => toTreats(x, d, 20))}>20 treats</PixelButton>{['First', 'Second', 'Last'].map((n, i) => <PixelButton key={n} onClick={() => play(x => toForms(x, i))}>{n} form</PixelButton>)}<PixelButton onClick={() => play(x => ({ ...x, pets: null }))}>Take all</PixelButton></div></Part>
    <Part title="Bestiary"><div className="prow"><PixelButton onClick={() => play(x => toHunt(x, 5))}>5 hunts here</PixelButton><PixelButton onClick={() => play(x => toHunt(x, 50))}>50 hunts here</PixelButton>{[1, 3, 5].map(n => <PixelButton key={n} onClick={() => play(x => toRanks(x, n))}>All at rank {n}</PixelButton>)}<PixelButton onClick={() => play(x => ({ ...x, hunt: { e: [] } }))}>Forget them all</PixelButton></div></Part>
    <Part title="Wardrobe"><div className="prow"><PixelButton onClick={() => play(x => findAll(x, Date.now()))}>Find every item</PixelButton><PixelButton onClick={() => play(x => seekOn(chaseOn(x)))}>Chased items, one step on</PixelButton><PixelButton onClick={() => play(x => chaseAll(x, true))}>Every chased item</PixelButton><PixelButton onClick={() => play(x => chaseAll(x, false))}>No chased items</PixelButton><PixelButton onClick={() => play(x => ({ ...x, looks: null }))}>Forget all looks</PixelButton></div></Part>
    <Part title="Book of Deeds, highest mark"><div className="prow">{[0, ...MARKS.map(m => m.at)].map(n => <PixelButton key={n} main={(g.deeds ?? 0) === n} onClick={() => play(x => ({ ...x, deeds: n }))}>{n}%</PixelButton>)}</div><p>What the pages have really earned comes back by itself.</p></Part>
    <Part title="Professions"><ul className="rows">{TRADES.flatMap(t => { const x = v.trades.find(y => y.id === t.id)!; return [<Dial key={t.id} name={t.name} value={x.level} min={1} max={v.level + TUNING.trades.ahead} set={n => play(y => toTrade(y, t.id, n))} />, <Dial key={t.id + '-stock'} name={t.stuff[0].toUpperCase() + t.stuff.slice(1)} value={x.stock} step={1000} max={1e9} set={n => play(y => toStock(y, t.id, n))} />] })}</ul><div className="prow"><PixelButton onClick={() => play(y => toCrafts(y, d, 20))}>20 strikes and bait, grown trees</PixelButton></div></Part>
    <Part title="Stronghold"><div className="prow"><PixelButton onClick={() => play(x => toKeep(x, 0))}>Empty hill</PixelButton><PixelButton onClick={() => play(x => toKeep(x, .5))}>Half built</PixelButton><PixelButton onClick={() => play(x => toKeep(x, 1, 3))}>All built</PixelButton><PixelButton onClick={() => play(x => TRADES.reduce((y, t) => toStock(y, t.id, 3e6), x))}>3 million goods</PixelButton></div></Part>
    <Part title="Workshop"><ul className="rows">{TOPICS.map(t => <Dial key={t.id} name={t.name} value={g.study[t.id] ?? 0} set={n => rec('study', t.id, n)} />)}</ul><div className="prow">{g.lab && <PixelButton onClick={() => play(finishWork)}>Finish the work now</PixelButton>}<PixelButton onClick={() => play(toLast)}>Down to the last one</PixelButton><PixelButton onClick={() => play(x => ({ ...x, study: {}, lab: null }))}>Empty the workshop</PixelButton></div></Part>
    <Part title="Relics"><ul className="rows">{RELICS.map(r => <Dial key={r.id} name={r.name} value={v.relics[r.id] ?? 0} max={99} set={n => play(x => toRelic(x, r.id, n))} />)}</ul></Part>
    <Part title="Built by habits"><ul className="rows">{(Object.keys(KINDS) as Kind[]).map(k => <Dial key={k} name={KINDS[k]} value={v.mastery[k].level} max={99} set={n => play(x => toMastery(x, d, k, n))} />)}</ul></Part></>
}
function Items({ s }: { s: State }) {
  const { g, v } = useToday(s, true), [slot, setSlot] = useState<ItemSlot | ''>('weapon'), [from, setFrom] = useState(''), d = today()
  const list = ITEMS.filter(i => (!slot || i.slot === slot) && (!from || (from === 'none' ? i.realm === undefined : i.realm === +from))).sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity)), ids = list.map(i => i.id), forge = (f: (n: number) => number) => play((x): Game => Object.values(x.worn).reduce((y, id) => id ? toForge(y, [id], f(forgeOf(y, id))) : y, x))
  return <>
    <div className="pair"><label>Slot<select value={slot} onChange={e => setSlot(e.target.value as ItemSlot | '')}><option value="">All slots</option>{(Object.keys(NOUN) as ItemSlot[]).map(k => <option key={k} value={k}>{NOUN[k]}</option>)}</select></label>
      <label>Set<select value={from} onChange={e => { setFrom(e.target.value); if (e.target.value) setSlot('') }}><option value="">Any</option>{REALMS.map((r, i) => <option key={r.set} value={i}>{r.set}</option>)}<option value="none">No set</option></select></label></div>
    <div className="prow"><PixelButton onClick={() => play(x => give(x, ids))}>Give all {list.length}</PixelButton><PixelButton onClick={() => play(x => take(x, ids))}>Take all {list.length}</PixelButton><PixelButton main onClick={() => play(x => wearBest(x, d))}>Wear strongest</PixelButton></div>
    <Part title={`Tap to give or take, ${ITEMS.filter(i => v.owned.has(i.id)).length} of ${ITEMS.length} found`}><ul className="bag">{list.map(i => { const has = v.owned.has(i.id); return <li key={i.id}><button className={has ? 'on' : ''} aria-pressed={has} style={{ ['--r' as string]: RARITY[i.rarity].color }} onClick={() => play(x => has ? take(x, [i.id]) : give(x, [i.id]))}><ItemIcon id={i.id} size={52} hidden={!has} />{i.name}<small>{Object.values(g.worn).includes(i.id) ? 'Worn' : has ? 'In the bag' : RARITY[i.rarity].name}</small></button></li> })}</ul></Part>
    <Part title="Upgrades on what is worn"><div className="prow"><PixelButton onClick={() => forge(n => n + 1)}>+1 each</PixelButton><PixelButton onClick={() => forge(() => 10)}>All to +10</PixelButton><PixelButton onClick={() => forge(() => 0)}>Back to 0</PixelButton></div></Part></>
}

function Tools({ s, onClose }: { s: State; onClose: () => void }) {
  const { g, v } = useToday(s, true), art = useArt(), [tab, setTab] = useState<Tab>('profiles'), [busy, setBusy] = useState(''), [err, setErr] = useState('')
  // A long stretch takes a moment to work out. The button says so before it starts.
  const run = (id: string, f: () => Promise<void>) => { setBusy(id); setErr(''); setTimeout(() => f().catch(e => setErr(String((e as Error).message ?? e))).finally(() => setBusy('')), 30) }
  return <Sheet title="Test lab" onClose={onClose}>
    <div className="game itemview lab-tools" style={tint(art, v.realm)}>
      <div className="slots" role="radiogroup" aria-label="Tools">{TABS.map(([k, n]) => <button key={k} role="radio" aria-checked={tab === k} onClick={() => setTab(k)}>{n}</button>)}</div>
      <p className="now">{fmt(today(), { weekday: 'short', day: 'numeric', month: 'short' })}, {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}<br />Level {v.level}, wave {v.wave.toLocaleString()}, {v.power.toLocaleString()} power, {coins(g.gold).toLocaleString()} gold</p>
      {err && <p className="callout" role="alert">{err}</p>}
      {tab === 'profiles' && <Profiles busy={busy} run={run} />}{tab === 'time' && <Time busy={busy} run={run} />}{tab === 'hero' && <Hero s={s} />}{tab === 'items' && <Items s={s} />}
    </div>
    <button className="btn" onClick={async () => { await flush(); leaveLab() }}>Back to my real hero</button>
  </Sheet>
}
export default function Lab() {
  const s = useStore(), [open, setOpen] = useState(firstTime)
  return <><button className="lab-dock" onClick={() => setOpen(true)}>Test lab</button>{open && <Tools s={s} onClose={() => setOpen(false)} />}</>
}
