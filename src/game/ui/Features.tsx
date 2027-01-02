import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowDown, ChevronsRight } from 'lucide-react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { today } from '../../lib/dates'
import { useDesk } from '../../lib/desk'
import { useBoard } from '../../lib/ranks'
import { Ask, Gives, Hint } from '../../components/Hint'
import { burst, punch } from '../../components/juice'
import { Back, HabitIcon, Sheet } from '../../components/ui'
import { capOf, levelFor, train, trainAll, trainCost, trying, upgradeAll, wearBest } from '../rules/game'
import { coins, inCoins, inPurse } from '../rules/coin'
import { habitBoost } from '../rules/layers'
import { bookOf, bynameOf } from '../rules/book'
import { isOpen, type Opens, sworn, timeToGo, VOW } from '../rules/chapters'
import { BUILDS_UP, FROM, HUNTED, ITEMS, KINDS, RELICS, SLOTS } from '../rules/items'
import { type Drill, learned, teaches, TRACKS } from '../rules/drills'
import { says as gives } from '../rules/tree'
import { evenAt } from '../rules/kits'
import { spot, toSet } from './spot'
import { recall, remember as keep } from '../../lib/trail'
import { gemsOf } from '../rules/purse'
import { raceOf } from '../rules/races'
import { STAT } from '../rules/stats'
import { TRADES } from '../rules/trades'
import { Cap, Talents } from './Talents'
import { signLevel } from '../rules/signature'
import { TUNING } from '../rules/tuning'
import type { Game, Kind, Slot, View } from '../rules/types'
import { Bar, Chest, Coin, Count, Gem, ItemIcon, PixelButton, Portrait, PowerPop, Rank, tint } from './bits'
import { PowerBar } from './PowerBar'
import { shareOf } from '../rules/share'
import { RelicSigns } from './Signs'
import { Crest } from './Nameplate'
import { Book } from './Book'
import { Seal } from './Seal'
import { Bestiary } from './Bestiary'
import { RANKS, ranksOf } from '../rules/spoils'
import { Character } from './Character'
import { Shut } from './Camp'
import { Card, Progress } from './Me'
import { Feathers } from './Feathers'
import { Workshop } from './Workshop'
import { FLOORS, TOPIC } from '../rules/workshop'
import { Ascended, Rose } from './Ascended'
import { Thanked, Torch } from './Patron'
import { BagList, Fits, PaperDoll } from './Items'
import { Dungeons } from './Dungeons'
import { LongMarch } from './March'
import { OathPage } from './Oath'
import { ArtifactPage } from './Artifact'
import { collected, lookOf } from '../rules/wardrobe'
import { Wardrobe } from './Wardrobe'
import { Rivals } from './Rivals'
import { Weekly } from './Weekly'
import { weeklyOf } from '../rules/weekly'
import { Invite } from './Invite'
import { RanksScreen } from './Ranks'
import { ClansScreen } from './Clans'
import { asking } from '../../lib/clans'
import { unseen } from '../../lib/war'
import { Daily, Store } from './Store'
import { Pets } from './Pets'
import { newFinds, Trades } from './Trades'
import { isNew, visit } from '../rules/unlocks'
import { remember } from './news'
import { Keep } from './Keep'
import { PARTS, partsOf as builtParts } from '../rules/keep'
import { Journey } from './Journey'
import { Spells, Stances, StanceTip } from './Stances'
import { STANCES, type StanceId } from '../rules/stances'
import { equip, play, useArt, useToday } from './useGame'
import { inFull, list, num, pct, short, tr } from '../../lib/words'


type PageProps = { s: State; g: Game; v: View; now: number; go: Go }
const Buy = ({ cost, g, wait, children, onClick }: { cost: number; g: Game; wait?: string | null; children: ReactNode; onClick: () => void }) => wait ? <span className="wait">{wait}</span> : <PixelButton spark disabled={g.gold < cost} onClick={onClick}>{children}<Coin />{inCoins(cost)}</PixelButton>
export const Pips = ({ n, of, label, kind = 'gold' }: { n: number; of: number; label: string; kind?: 'gold' | 'teal' }) => <i className={'steps10 ' + kind} role="img" aria-label={label}>{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</i>

/** The big number. When it grows it glows, throws sparks and shows by how much. */
function Might({ power, onSeen, children }: { power: number; onSeen: (seen: boolean) => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null), was = useRef(power), [by, setBy] = useState<{ n: number; id: number } | null>(null)
  useEffect(() => { const n = power - was.current; was.current = power; if (n <= 0) return; setBy({ n, id: Date.now() }); punch(ref.current, 1.22, 560); burst(ref.current, { n: 16, reach: 80, ring: false, size: 17 }); const h = setTimeout(() => setBy(null), 1300); return () => clearTimeout(h) }, [power])
  useEffect(() => { const o = new IntersectionObserver(e => onSeen(e[e.length - 1].isIntersecting)); if (ref.current) o.observe(ref.current); return () => o.disconnect() }, [])
  return <div className={'might' + (by ? ' up' : '')}><span>{tr('Power')}</span><strong ref={ref} style={{ '--n': short(power, 4).length + (power < 1e5 ? 0 : 1) } as CSSProperties}>{power < 1e5 ? <Count to={power} /> : <Hint className="whole" say={tr('Power {n}', { n: inFull(power) })} title={tr('Power')} tip={<p className="digits">{inFull(power)}</p>}><Count to={power} /></Hint>}</strong>{by && <b className="gain" key={by.id} aria-hidden>{tr('+{n} power', { n: by.n })}</b>}{children}</div>
}

// ---- pictures that explain, see components/Hint.tsx

export const ART: Record<string, string> = { gear: 'layer-gear', wardrobe: 'layer-wardrobe', talents: 'tal-star', mastery: 'layer-mastery', spirit: 'layer-spirit', train: 'layer-train', relics: 'relic-heart', artifact: 'aw-axe-4', mine: 'tool-mine', wood: 'tool-wood', fish: 'tool-fish', study: 'layer-study', spells: 'scroll', feathers: 'ascension', book: 'of-tome' }, HABIT = ['level', 'mastery', 'spirit']
const FOUND = ['relics', 'book', 'wardrobe']
/** Where his Power comes from: how much is his for good and how much today's habits brought, what he would be without any habits, and what multiplies it. Teal is what habits built, gold what was bought or found. */
export function PowerTip({ g, v }: { g: Game; v: View }) {
  const x = useMemo(() => shareOf(g, today()), [g.days, g.worn, g.forge, v.power]), list = v.layers.map(l => l.id === 'level' ? { ...l, name: tr('Level {n}', { n: v.level }), mult: x.level } : l).filter(l => l.open), top = Math.log(Math.max(2, ...list.map(l => l.mult))), by = x.power / Math.max(1, x.kept) - 1
  const line = (l: (typeof list)[number]) => <p key={l.id}>{l.id === 'level' ? <HabitIcon name="star" size={26} /> : <ItemIcon id={ART[l.id]} size={26} />}<span>{l.name}</span><i className={HABIT.includes(l.id) ? 'teal' : 'gold'}><i style={{ width: `${Math.max(3, Math.log(Math.max(1, l.mult)) / top * 100)}%` }} /></i><b>×{num(l.mult, l.mult < 10 ? 2 : 1, l.mult < 10 ? 2 : 1)}</b></p>
  // What was collected adds up to little each, so it stands in one line.
  const found = list.filter(l => FOUND.includes(l.id)), game = [...list.filter(l => !HABIT.includes(l.id) && !FOUND.includes(l.id)), { ...found[0], id: 'book', name: tr('Your collections'), mult: found.reduce((n, l) => n * l.mult, 1) }]
  return <div className="mult">{v.power >= 1e5 && <p className="digits">{inFull(v.power)}</p>}
    <div className="split"><PowerBar share={x} /><span>{tr('Before today')} <b>{short(x.kept)}</b></span>{by >= .005 && <span className="teal">{tr("Today's habits")} <b>+{short(x.power - x.kept)}</b></span>}</div>
    {x.bare < x.power && <div className="split never"><span>{tr('Without any habits')} <b>{short(x.bare)}</b></span><span className="teal">{tr('With your habits')} <b>{short(x.power)}</b></span></div>}
    <h4>{tr('From habits')}</h4>{list.filter(l => HABIT.includes(l.id)).map(line)}<h4>{tr('From the game')}</h4>{game.filter(l => l.mult >= 1.005).map(line)}</div>
}
export const LevelTip = ({ v }: { v: View }) => <><Gives list={[
  { art: <ItemIcon id="tal-star" size={44} />, big: '+1', small: tr('talent point') }, { art: <ItemIcon id="layer-train" size={44} />, big: num(TUNING.cap.train(v.level + 1)), small: tr('trainer limit') }, { art: <ItemIcon id="layer-gear" size={44} />, big: `+${TUNING.cap.forge(v.level + 1)}`, small: tr('gear upgrade limit') }]} />
  {STANCES.filter(x => signLevel(x.id) === v.level + 1).map(x => <Tag key={x.id} art="star">{tr('Signature move: {stance}', { stance: x.name })}</Tag>)}
  <Tag art="tab-habits">{tr('{n} XP to go, from habits only', { n: v.need - v.into })}</Tag></>
export const RestedTip = ({ v }: { v: View }) => <><p className="what">{tr('Fills up each day you do habits, and makes you stronger')}</p><Pips kind="teal" n={v.flame} of={TUNING.flame.max} label={tr('Momentum, {n} of {max}', { n: v.flame, max: TUNING.flame.max })} />
  <div className="plusminus"><b className="up">{tr('Day with a habit +1')}</b><b className="down">{tr('Missed day −{n}', { n: TUNING.flame.lose })}</b></div><div className="plusminus"><b>{tr('+{p} XP', { p: pct(v.flame * TUNING.flame.perDay) })}</b><b>{tr('+{p} attributes', { p: pct(v.flame * TUNING.spirit.perFlame) })}</b></div></>
export const ChestTip = ({ v }: { v: View }) => <><p className="what">{tr('Chests hold gear, gold and goods')}</p><Gives list={[{ art: <Chest grade="chest" size={48} />, big: pct(chestAt(v) / 100), small: tr('filled by your habits') }, { art: <Chest grade="streak" size={48} />, big: tr('Streaks'), small: tr('long ones bring a chest') }, { art: <Chest grade="boss" size={48} />, big: tr('Bosses'), small: tr('every {n} waves', { n: TUNING.wave.perFall }) }]} /></>
export const chestAt = (v: View) => Math.round((1 - v.toChest / TUNING.effortPerChest) * 100)
const Tag = ({ art, children }: { art: string; children: ReactNode }) => <p className="tag"><HabitIcon name={art} size={24} /><span>{children}</span></p>

/** The whole game in one picture, instead of seven paragraphs. */
export function HowItWorks({ s, v, onClose }: { s: State; v: View; onClose: () => void }) {
  const mine = s.habits.filter(h => !h.archived).slice(0, 4)
  return <Sheet title={tr('You do the habits')} onClose={onClose}><div className="game flow">
    <div className="yours">{mine.map(h => <span key={h.id}><HabitIcon name={h.icon} size={44} /></span>)}</div><ArrowDown className="teal" />
    <div className="box teal">{[[<HabitIcon name="star" size={46} />, tr('Levels')], [<ChevronsRight size={46} strokeWidth={3} />, tr('Waves')], [<Chest grade="chest" size={50} />, tr('Chests')]].map(([a, n]) => <span key={String(n)}>{a}<b>{n}</b></span>)}</div><ArrowDown className="gold" />
    <div className="box gold">{[['layer-gear', tr('Gear')], ['ascension', tr('Ascension')], ['layer-trades', tr('Professions')]].map(([a, n]) => <span key={a}><ItemIcon id={a} size={46} /><b>{n}</b></span>)}</div><ArrowDown />
    <div className="end"><Portrait worn={lookOf(s.game)} race={s.game.race} realm={v.realm} tier={v.tier} motion={s.settings.motion} label={tr('Your hero')} /><div><h3>{tr('Your hero fights on, day and night')}</h3><small>{tr('Up to {n} h while you are away', { n: v.away })}</small></div></div>
  </div></Sheet>
}

// ---- one page for each feature

const bagName = (v: View) => tr('Bag, {n} of {max}', { n: v.owned.size, max: ITEMS.length + HUNTED.length })
function Bag({ s, g, v, onClose }: PageProps & { onClose: () => void }) {
  const art = useArt()
  return <Sheet title={bagName(v)} onClose={onClose}><div className="game itemview" style={tint(art, v.realm)}><BagList s={s} g={g} v={v} /></div></Sheet>
}
function Gear({ s, g, v, go }: PageProps) {
  const desk = useDesk(), [at, setAt] = useState<StanceId>(v.stance), [pos, setPos] = useState<Slot | null>(null), [shown, setShown] = useState(true), [bag, setBag] = useState(false), race = raceOf(g.race), name = useBoard().me?.name, best = wearBest(g, today()), by = best === g ? 0 : trying(g, today())(best.worn) - v.power
  // He celebrates what the person chose, or a new level, not the small steps the fight makes by itself.
  const joy = `${g.acted}/${v.level}`, cheer = useRef({ joy, n: 0, power: v.power }); if (cheer.current.joy !== joy) cheer.current = { joy, power: v.power, n: cheer.current.n + (v.power > cheer.current.power ? 1 : 0) }; else cheer.current.power = v.power
  return <>
    <div className={'plate ' + race.side}><Crest side={race.side} size={44} /><b><span className="who"><span><Seal at={g.deeds ?? 0} size={24} />{name ? `${name}, ` : ''}{race.name}</span><Rose n={g.climb} /><Torch g={g} /></span>{bynameOf(g) && <small>{bynameOf(g)}</small>}</b><Ask say={tr('What decides how you fight')} title={tr('The enemy decides the weapon')} tip={<StanceTip now={v.stance} />} /></div>
    <section className="sheet-hero">
      <Stances v={v} at={at} onPick={setAt} />
      <PaperDoll s={s} g={g} v={v} onArtifact={() => go('artifact')} stance={at} cheer={cheer.current.n} {...(desk && { picked: pos, onPick: (k: Slot) => setPos(pos === k ? null : k) })} />
      <Might power={v.power} onSeen={setShown}><Ask say={tr('What makes your power')} title={tr('Where power comes from')} tip={<PowerTip g={g} v={v} />} /></Might>
      <Rank worn={g.worn} title={g.title} />
      {v.sets.map(x => <div className="setrow" key={x.name}><b>{tr('{name} set', { name: x.name })}</b><em>+{pct(x.bonus)}</em><Pips n={x.worn} of={10} label={tr('{n} of {max} worn', { n: x.worn, max: 10 })} /></div>)}
      {v.kits.filter(k => k.n >= k.kit.tiers[0].at).map(({ kit, n }) => <button className="setrow kitrow" key={kit.id} onClick={() => { toSet(kit.set); go('book') }}><b>{tr('{name} set', { name: kit.name })}</b>{evenAt(n) > 0 && <em>+{pct(evenAt(n))}</em>}<small>{kit.tiers.filter(t => n >= t.at).map(t => gives(t.gift, t.n)).join(', ')}</small><Pips n={n} of={kit.tiers.at(-1)!.at} label={tr('{n} of {max} worn', { n, max: kit.tiers.at(-1)!.at })} /></button>)}
      <div className="prow two">{best !== g && <PixelButton main spark onClick={() => equip(x => wearBest(x, today()))}>{tr('Wear strongest')}{by > 0 ? ` +${short(by)}` : ''}</PixelButton>}{best === g && upgradeAll(g) !== g && <PixelButton main spark onClick={() => play(upgradeAll)}>{tr('Upgrade all')}</PixelButton>}{!desk && <PixelButton onClick={() => setBag(true)}>{tr('Bag {n}', { n: v.owned.size })}</PixelButton>}</div>
    </section>
    {desk && <section className="panel satchel"><header><h3>{pos ? SLOTS[pos] : bagName(v)}</h3>{pos && <PixelButton onClick={() => setPos(null)}>{tr('Bag {n}', { n: v.owned.size })}</PixelButton>}</header>{pos ? <Fits key={pos} s={s} g={g} pos={pos} v={v} onArtifact={() => go('artifact')} /> : <BagList s={s} g={g} v={v} />}</section>}
    <PowerPop power={v.power} hidden={shown} />
    {bag && <Bag s={s} g={g} v={v} now={0} go={go} onClose={() => setBag(false)} />}
  </>
}
/** What the trainer teaches, and below it what he will teach later, each with its wave. */
function Train({ g, v }: PageProps) {
  const cap = capOf(g, 'train'), later = TRACKS.filter(t => !teaches(g, t)), says = (t: Drill, n: number) => t.attrs ? `+${pct(n)} ${list(t.attrs.map(a => STAT[a]))}` : gives(t.gives!, n)
  return <><Cap art="star" from={tr('Level {n}', { n: v.level })} to={tr('Lessons to {n}', { n: cap })} />
    {v.ready.train && <div className="prow"><PixelButton main spark onClick={() => play(trainAll)}>{tr('Spend all on training')}</PixelButton></div>}
    <ul className="rows">{TRACKS.filter(t => teaches(g, t)).map(t => { const n = g.train[t.id] ?? 0; return <li key={t.id}><ItemIcon id={t.icon} size={42} /><div className="wide"><b>{t.name}</b><small>{n ? says(t, learned(g, t)) : tr('Next: {what}', { what: says(t, t.each) })}</small><div className="barnum"><Bar kind="xp" value={n} max={cap} label={tr('{n} of {max} lessons', { n, max: cap })} /><small>{n}/{cap}</small></div></div><Buy g={g} cost={trainCost(n, g, t.id)} wait={sworn(g, 'hand') ? tr('No trainer') : n >= cap ? tr('Lv {n}', { n: levelFor('train', n)! }) : null} onClick={() => play(x => train(x, t.id))}>{null}</Buy></li> })}</ul>
    {later.length > 0 && <section className="later"><h2><ItemIcon id="lock" size={28} />{tr('Still to come')}</h2><div className="gtiles">{later.map(t => <Shut key={t.id} v={v} name={t.name} wave={t.opens} brings={() => [{ art: <ItemIcon id={t.icon} size={46} />, big: tr('Each lesson'), small: says(t, t.each) }]} art={<ItemIcon id={t.icon} size={54} />} />)}</div></section>}</>
}
function SpellPage({ g, v }: PageProps) { const [at, setAt] = useState<StanceId>(v.stance); return <Spells g={g} v={v} at={at} onPick={setAt} /> }
/** What a relic does is a surprise, asked for by the owner: before it is found nothing here may say it, only where relics come from. */
function Relics({ v }: PageProps) {
  return <ul className="relics">{RELICS.map(r => { const n = v.relics[r.id] ?? 0; return <li key={r.id} className={n ? '' : 'none'}><ItemIcon id={`relic-${r.id}`} size={56} hidden={!n} /><b>{r.name}</b>{n ? <RelicSigns r={r} n={n} as={v.charms[r.id]} open /> : <Hint className="where" say={tr('{what}, not found yet', { what: r.name })} title={r.name} tip={<Gives list={[{ art: <Chest grade="boss" size={48} />, big: tr('Every {n} waves', { n: TUNING.wave.perFall }), small: tr('a boss drops a relic') }]} />}>?</Hint>}</li> })}</ul>
}
/** Everything about him on one page: what others see, how far he has come, where his Power comes from, and the character sheet. His level in the fight opens it. */
function About({ s, g, v, go }: PageProps) {
  return <><div className="selfpage"><Card s={s} g={g} v={v} go={go} />
    <div className="grown"><Progress s={s} g={g} v={v} go={go} tip={<Ask say={tr('Level {n} brings', { n: v.level + 1 })} title={tr('Level {n} brings', { n: v.level + 1 })} tip={<LevelTip v={v} />} />} />
      <section><h2><HabitIcon name="tab-hero" size={28} />{tr('Where power comes from')}</h2><div className="panel"><PowerTip g={g} v={v} /></div></section></div></div>
    <section><h2><ItemIcon id="layer-mastery" size={28} />{tr('Stats')}</h2><Character v={v} /></section>
    <section className="built"><h2><HabitIcon name="tab-habits" size={28} />{tr('Built by your habits')}</h2>
      <ul className="builds">{(['str', 'agi', 'sta', 'int', 'spi'] as const).map(a => <li key={a}><b>+{pct(habitBoost(v, a) - 1)}</b><small>{STAT[a]}</small></li>)}</ul>
      <ul className="rows">{(Object.keys(KINDS) as Kind[]).map(k => ({ k, ...v.mastery[k] })).sort((a, b) => b.level - a.level || b.into - a.into).map(m => <li key={m.k}><div className="wide"><b>{KINDS[m.k]} {m.level}</b><small>{FROM[m.k]} ▸ {STAT[BUILDS_UP[m.k]]}</small><Bar kind="wave" value={m.into} max={m.need} label={tr('{what} progress', { what: KINDS[m.k] })} /></div></li>)}</ul></section></>
}

/** What opens on the way without a tile of its own: two professions and the later vows. */
export const ALSO: Record<string, Pick<Feature, 'what' | 'brings'>> = {
  wood: { what: tr('Grow trees and carve their wood into totems') },
  fish: { what: tr('Catch fish and cook them for a daily bonus') },
  ...Object.fromEntries(['hand', 'table', 'old'].map(id => [id, { what: tr('A rule you can choose when you ascend'), brings: () => [{ art: <ItemIcon id={VOW[id].icon} size={46} />, big: tr('The bonus'), small: VOW[id].gain }, { art: <ItemIcon id="lock" size={46} />, big: tr('The price'), small: VOW[id].price }] }])),
  twin: { what: tr('Choose two vows for one ascension') }
}

/**
 * Every feature of the game: one entry is one tile in the camp and one page behind it. A new system is added here, never to the footer.
 * Without a group it has no tile: the store is a tab in the footer, while lib/flags.ts shows it.
 * opens: what in TUNING.opens it waits for. Until then its tile is there with a lock and the wave, and a tap shows what it brings.
 * what: one short sentence that says what it is, for somebody who never heard of it. brings: what to do there, and what that gives.
 * badge: a short note on the tile.
 * in: the page it is a part of. It has no tile then but a tab there, and its own id still leads to it. door: what the tile and the page are called that hold several parts, asked for by the owner on 2 Jan 2027.
 */
export interface Feature { id: string; name: string; icon: string; group?: 'upgrade' | 'explore'; opens?: Opens; in?: string; door?: string; what?: string; brings?: () => Parameters<typeof Gives>[0]['list']; badge?: (g: Game, v: View, now: number) => string; Page: (p: PageProps) => ReactNode }
export const FEATURES: Feature[] = [
  { id: 'gear', name: tr('Gear'), icon: 'layer-gear', group: 'upgrade', Page: Gear },
  { id: 'wardrobe', name: tr('Wardrobe'), icon: 'layer-wardrobe', group: 'upgrade', in: 'gear', badge: (g, v) => { const { n, of } = collected(g, v.owned); return pct(Math.floor(n / of * 100) / 100) }, Page: ({ s, g, v, go }) => <Wardrobe s={s} g={g} v={v} go={go} /> },
  { id: 'talents', name: tr('Talents'), icon: 'tal-star', group: 'upgrade', badge: (_, v) => v.points ? String(v.points) : '', Page: Talents },
  { id: 'spells', name: tr('Spells'), icon: 'spell-star', group: 'upgrade', opens: 'spells', what: tr('Powerful attacks your hero uses in fights'), brings: () => [{ art: <ItemIcon id="spell-quake" size={46} />, big: tr('Find new weapons'), small: tr('they teach you spells') }, { art: <ItemIcon id="scroll" size={46} />, big: tr('Earn scrolls'), small: tr('habits bring them, and they level up spells') }], badge: (_, v) => v.scrolls ? num(v.scrolls) : '', Page: SpellPage },
  { id: 'train', name: tr('Trainer'), icon: 'layer-train', group: 'upgrade', door: tr('Training'), badge: g => `${TRACKS.filter(t => teaches(g, t)).length}/${TRACKS.length}`, Page: Train },
  { id: 'feathers', name: tr('Ascension'), icon: 'ascension', group: 'upgrade', opens: 'feathers', what: tr('Start the waves over and come back stronger'), brings: () => [{ art: <ItemIcon id="layer-feathers" size={46} />, big: tr('Ascend'), small: tr('waves and training start over, and you get feathers') }, { art: <ItemIcon id="skill-fury" size={46} />, big: tr('Buy skills'), small: tr('feathers pay for skills that stay for good') }], badge: (g, v) => v.ascend && timeToGo(g, v.told) ? `+${num(v.ascend)}` : '', Page: Feathers },
  { id: 'trades', name: tr('Professions'), icon: 'layer-trades', group: 'upgrade', opens: 'mine', what: tr('Mine ore, cut wood and catch fish to make your hero stronger'), brings: () => TRADES.map(t => ({ art: <ItemIcon id={`tool-${t.id}`} size={46} />, big: t.name, small: tr('Wave {n}', { n: t.opens }) })), badge: (_, v) => newFinds(v) ? tr('New@found') : '', Page: ({ s, g, v, go }) => <Trades g={g} v={v} gear={() => go('gear')} motion={s.settings.motion} /> },
  { id: 'study', name: tr('Workshop'), icon: 'layer-study', group: 'upgrade', in: 'train', opens: 'study', what: tr('Spend gold and time on upgrades you keep for good'), brings: () => [...FLOORS[0].slice(0, 2), TOPIC.master].map(t => ({ art: <ItemIcon id={t.icon} size={46} />, big: t.name, small: t.effect(1) })), badge: (g, _, now) => g.lab ? left(g.lab.until - now) : '', Page: Workshop },
  { id: 'oath', name: tr('Oath Weapon'), icon: 'oa-blade-3', group: 'upgrade', door: tr('Weapon forge'), opens: 'oath', what: tr('Forge your own weapon in six steps'), brings: () => [{ art: <HabitIcon name="tab-today" size={46} />, big: tr('{n} full days', { n: TUNING.oath.days }), small: tr('for each step, plus gold and a special task') }, { art: <ItemIcon id="oa-blade-3" size={46} />, big: tr('A new look'), small: tr('it changes how your weapon looks, not its power') }], Page: ({ s, g, v, go }) => <OathPage s={s} g={g} v={v} go={id => go(id as Parameters<Go>[0])} /> },
  { id: 'artifact', name: tr('Artifact weapon'), icon: 'aw-axe-4', group: 'upgrade', in: 'oath', opens: 'artifact', what: tr('One mighty weapon that grows with your habits'), brings: () => [{ art: <ItemIcon id="aw-staff-4" size={46} />, big: tr('Choose one'), small: tr('an axe, a bow or a staff') }, { art: <ItemIcon id="art-crown" size={46} />, big: tr('Level it up'), small: tr('with habits, and unlock its talents') }], badge: (_, v) => v.artifact?.left ? num(v.artifact.left) : '', Page: ({ s, g, v }) => <ArtifactPage s={s} g={g} v={v} /> },
  { id: 'daily', name: tr('Daily chest'), icon: 'daily', group: 'explore', Page: ({ s, g, v, go }) => <Daily s={s} g={g} v={v} go={go} /> },
  { id: 'weekly', name: tr('Weekly challenge'), icon: 'sigil', group: 'explore', door: tr('The Week'), opens: 'weekly', what: tr('A new goal every Monday'), brings: () => [{ art: <HabitIcon name="tab-today" size={46} />, big: tr('Reach the goal'), small: tr('it is based on your last three weeks') }, { art: <ItemIcon id="sigil-wolf" size={46} />, big: tr('Win a sigil'), small: tr('a badge others see next to your name') }, { art: <ItemIcon id="sign-level" size={46} />, big: tr('Raise your weekly level'), small: tr('for bonuses that stay') }], badge: g => { const w = weeklyOf(g, today()); return `${w.n}/${w.need}` }, Page: ({ s, g, v, go }) => <Weekly s={s} g={g} v={v} go={go} /> },
  { id: 'dungeons', name: tr('Dungeons'), icon: 'layer-dungeons', group: 'explore', opens: 'dungeons', what: tr('Three rooms, then a boss. Your habits earn the keys'), brings: () => [{ art: <HabitIcon name="tab-today" size={44} />, big: tr('Keep your streak'), small: tr('a longer one opens harder dungeons with better rewards') }, { art: <Chest grade="raid" size={48} />, big: tr('Fight the weekly boss'), small: tr('everyone who helps gets a chest on Monday') }], badge: (_, v) => v.keys ? num(v.keys) : '', Page: ({ s, v, go }) => <Dungeons s={s} v={v} go={go} /> },
  { id: 'keep', name: tr('Stronghold'), icon: 'layer-keep', group: 'explore', opens: 'keep', what: tr('Build a castle from goods you do not need'), brings: () => [{ art: <HabitIcon name="tab-habits" size={46} />, big: tr('Do your habits'), small: tr('they bring ore, timber and fish') }, { art: <ItemIcon id="layer-keep" size={46} />, big: tr('Build with the rest'), small: tr('every piece stays on your hill for good') }], badge: g => `${builtParts(g)}/${PARTS}`, Page: Keep },
  { id: 'march', name: tr('The Long March'), icon: 'layer-march', group: 'explore', opens: 'march', what: tr('Conquer seven enemy fortresses, one after another'), brings: () => [{ art: <HabitIcon name="tab-habits" size={46} />, big: tr('Do all your habits'), small: tr('each full day is one step on the map') }, { art: <ItemIcon id="trophy-thorn" size={46} />, big: tr('Take a fortress'), small: tr('for gold, goods and a trophy you keep') }], badge: (_, v) => v.steps ? num(v.steps) : '', Page: ({ s, g, v }) => <LongMarch s={s} g={g} v={v} /> },
  { id: 'rivals', name: tr('Rivals'), icon: 'layer-rivals', group: 'explore', in: 'weekly', opens: 'rivals', what: tr('Six enemy champions to beat in duels'), brings: () => [{ art: <ItemIcon id="rival-scroll" size={46} />, big: tr('A duel every Sunday'), small: tr('keep up your habits that week to win') }, { art: <ItemIcon id="rival-5" size={46} />, big: tr('Win {n} times', { n: TUNING.rivals.wins }), small: tr('to beat a rival and keep their trophy') }], Page: ({ s, g, v }) => <Rivals s={s} g={g} v={v} /> },
  { id: 'pets', name: tr('Pets'), icon: 'layer-pets', group: 'explore', badge: (_, v) => v.pets.some(p => p.fresh) ? tr('New@found') : v.pets.some(p => p.next?.can) ? tr('Evolve') : `${v.pets.filter(p => p.found).length}/${v.pets.length}`, Page: ({ s, g, v }) => <Pets s={s} g={g} v={v} /> },
  { id: 'hunt', name: tr('Bestiary'), icon: 'layer-hunt', group: 'explore', in: 'book', opens: 'hunt', what: tr('A book of the enemies you fight and what they drop'), brings: () => [{ art: <ItemIcon id="spoil-0" size={46} />, big: tr('Do your habits'), small: tr('they bring spoils from the enemies around you') }, { art: <Coin size={42} />, big: tr('Rank up an enemy'), small: tr('collect its spoils, and it pays more gold') }], badge: g => g.hunt ? `${ranksOf(g)}/${RANKS}` : '', Page: ({ g, v }) => <Bestiary g={g} v={v} /> },
  { id: 'journey', name: tr('Journey'), icon: 'realm', group: 'explore', Page: Journey },
  { id: 'relics', name: tr('Relics'), icon: 'relic-heart', group: 'explore', in: 'book', opens: 'relics', what: tr('Rare finds that help you for good'), brings: () => [{ art: <Chest grade="boss" size={48} />, big: tr('Every {n} waves', { n: TUNING.wave.perFall }), small: tr('a boss drops a relic') }, { art: <ItemIcon id="sign-relic" size={46} />, big: tr('Find them all'), small: tr('what each one does is a surprise') }], Page: Relics },
  { id: 'book', name: tr('Deeds@tab'), icon: 'of-tome', group: 'explore', door: tr('Book of Deeds'), badge: (g, v) => { const b = bookOf(g, v); return pct(Math.floor(b.n / b.of * 100) / 100) }, Page: p => <Book {...p} tab="deeds" /> },
  { id: 'sets', name: tr('Item sets'), icon: 'of-tome', group: 'explore', in: 'book', Page: p => <Book {...p} tab="sets" /> },
  { id: 'ranks', name: tr('Ranks'), icon: 'tab-ranks', group: 'explore', Page: ({ s }) => <RanksScreen s={s} /> },
  { id: 'invite', name: tr('Invite friends'), icon: 'layer-invite', group: 'explore', Page: ({ s, g, go }) => <Invite s={s} g={g} go={go} /> },
  { id: 'clans', name: tr('Clans'), icon: 'layer-clans', group: 'explore', badge: () => asking() + unseen() ? num(asking() + unseen()) : '', Page: ({ s }) => <ClansScreen s={s} /> },
  { id: 'stats', name: tr('Character'), icon: 'layer-mastery', group: 'explore', Page: About },
  { id: 'store', name: tr('Store'), icon: 'gem', Page: ({ g }) => <Store g={g} /> }
]
const left = (ms: number) => ms > 3600e3 ? tr('{n} h', { n: Math.round(ms / 3600e3) }) : tr('{n} m@minutes', { n: Math.max(1, Math.ceil(ms / 60e3)) })

/** The tile a page belongs to, and everything that is on it. */
export const homeOf = (id: string) => FEATURES.find(f => f.id === id)?.in ?? id
export const partsOf = (id: string) => [...FEATURES.filter(f => f.id === homeOf(id)), ...FEATURES.filter(f => f.in === homeOf(id))]
export const isShut = (g: Game, f: Feature) => !isOpen(g, f.opens ?? f.id)

export function FeaturePage({ s, id, onBack, go }: { s: State; id: string; onBack: () => void; go: Go }) {
  const { g, v, now } = useToday(s, true), art = useArt(), parts = partsOf(id), home = homeOf(id), [at, setAt] = useState<string>(recall('part-' + id) ?? (id === 'book' && spot.book === 'sets' ? 'sets' : id)), f = FEATURES.find(x => x.id === at)!, fresh = isNew(g, at), shut = isShut(g, f)
  useEffect(() => { if (fresh) remember(x => visit(x, at)) }, [fresh, at]); useEffect(() => keep('part-' + id, at), [id, at])
  const pick = (x: string) => { if (home === 'book') spot.book = x === 'sets' ? 'sets' : 'deeds'; setAt(x) }
  return <div className={'game page p-' + at} style={tint(art, v.realm)}>
    <header className="top">{f.group && <Back onClick={onBack} />}<div><h1>{FEATURES.find(x => x.id === home)!.door ?? (parts.length > 1 ? parts[0].name : f.name)}</h1></div>{f.group === 'upgrade' && <span className="purse"><Coin size={20} /><Count to={coins(g.gold)} show={inPurse} bump /></span>}{['store', 'daily', 'pets', 'invite'].includes(at) && <span className="purse" aria-label={tr('{n} gem|{n} gems', { n: gemsOf(g) })}><Gem size={20} /><Count to={gemsOf(g)} bump /></span>}
      {parts.length > 1 && <div className="slots part-tabs" role="tablist" aria-label={FEATURES.find(x => x.id === home)!.door ?? parts[0].name}>{parts.map(x => <button key={x.id} role="tab" aria-selected={at === x.id} onClick={() => pick(x.id)}>{isShut(g, x) && <ItemIcon id="lock" size={22} />}<span>{x.name}</span>{at !== x.id && !isShut(g, x) && (isNew(g, x.id) || v.marks[x.id]) && <i className="ping" role="img" aria-label={tr('Something is ready')} />}</button>)}</div>}</header>
    {shut ? <section className="panel opens"><b>{tr('Wave {n}', { n: TUNING.opens[f.opens!] })}</b><Bar kind="wave" value={v.best} max={TUNING.opens[f.opens!]} label={tr('Way there')} /><small>{tr('You are at wave {n}', { n: v.wave })}</small><p className="what">{f.what}</p>{f.brings && <Gives list={f.brings()} />}</section> : <>
    <Ascended g={g} page={at} /><Thanked g={g} page={at} />
    <f.Page s={s} g={g} v={v} now={now} go={go} /></>}
    {at !== 'gear' && <PowerPop power={v.power} />}
  </div>
}
