import { packsFor } from '../rules/invite'
import { useNews } from '../../lib/news'
import { Waiting } from './Invite'
import { useState, type ReactNode } from 'react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { Gives, Hint } from '../../components/Hint'
import { HabitIcon } from '../../components/ui'
import { Glyph } from '../../components/Glyph'
import { canCut } from '../rules/chase'
import { isNew } from '../rules/unlocks'
import { monday } from '../rules/rivals'
import { themeOf } from '../rules/weekly'
import { today } from '../../lib/dates'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import { Bar, Chest, Coin, ItemIcon, RealmArt, tint } from './bits'
import { ALSO, chestAt, ChestTip, type Feature, FEATURES, HowItWorks, isShut, LevelTip, partsOf, RestedTip } from './Features'
import { NextCard } from './Next'
import { Stage } from './Stage'
import { useArt, useToday } from './useGame'
import { isCalm } from '../../lib/extras'
import { pct, tr } from '../../lib/words'

/** Something can be opened or bought right now. */
export function GameDot({ s }: { s: State }) { const { g, v, daily } = useToday(s), { friends } = useNews(); return !isCalm(s) && (packsFor(g, friends).length || v.rewards.length || daily.length || Object.values(v.marks).some(Boolean)) ? <i className="ping" role="img" aria-label={tr('Something is ready')} /> : null }
export const face = (f: Feature, v: View) => f.icon === 'realm' ? <span className="porthole"><RealmArt i={v.realm} /></span> : f.icon === 'sigil' ? <ItemIcon id={`sigil-${themeOf(monday(today())).id}`} size={46} /> : f.icon === 'daily' ? <Chest grade="daily" size={52} /> : f.icon.startsWith('tab-') ? <HabitIcon name={f.icon} size={46} /> : <ItemIcon id={f.icon} size={46} />
/** What a feature waits for: always a wave. */
export const opening = (f: Feature) => TUNING.opens[f.opens!]
/** Something still to come: what it is, the wave that opens it, and how far that is. */
export function Locked({ v, name, wave, what, brings, className, children }: { v: View; name: string; wave: number; what?: string; brings?: Feature['brings']; className: string; children: ReactNode }) {
  return <Hint className={className} say={tr('{what}, opens at wave {n}', { what: name, n: wave })} title={name} what={what} tip={<div className="opens"><b>{tr('Wave {n}', { n: wave })}</b><Bar kind="wave" value={v.best} max={wave} label={tr('Way there')} /><small>{tr('You are at wave {n}', { n: v.wave })}</small>{brings && <Gives list={brings()} />}</div>}>{children}</Hint>
}
/** A tile that is still locked: its picture in the shade, a padlock in the corner where badges sit, and an iron strap across with the wave. The strap fills up on the way there. */
export const Shut = ({ art, ...o }: { v: View; name: string; wave: number; what?: string; brings?: Feature['brings']; art?: ReactNode }) => <Locked {...o} className="shut">
  <span className="pic">{art ?? <ItemIcon id="lock" size={46} />}<span className="strap"><i style={{ width: `${Math.min(1, o.v.best / o.wave) * 100}%` }} /><span>{tr('Wave {n}', { n: o.wave })}</span></span></span><b>{o.name}</b>{art && <ItemIcon id="lock" size={28} />}</Locked>
/** What a tile says: whether it is still shut, something new or ready on it, and its note. A page of several parts speaks for all of them, and the part that is ready goes first. */
export function noteOf(f: Feature, g: Game, v: View, now: number, x: { daily: boolean; packs: boolean }) {
  const parts = partsOf(f.id).filter(p => !isShut(g, p)), on = (id: string) => id === 'daily' ? x.daily : id === 'invite' ? x.packs : id === 'book' ? !!g.grove?.aim && canCut(g, g.grove.aim) : !!v.marks[id], hot = parts.filter(p => on(p.id)), who = hot.find(p => p.badge) ?? (hot.length ? undefined : parts.find(p => p.id === f.id))
  return { shut: !parts.length, fresh: parts.some(p => isNew(g, p.id)), ready: hot.length > 0, badge: who?.badge?.(g, v, now) ?? '' }
}
/** In the first realm only the next two things stand there with their lock, or a new player meets more locks than pages. What is not shown yet. */
export function farOff(g: Game, v: View, next?: { id: string; wave: number } | null): string[] {
  if (v.best > TUNING.wave.perFall * TUNING.wave.fallsPerRealm) return []
  return FEATURES.filter(f => f.group && !f.in && partsOf(f.id).every(x => isShut(g, x))).map(f => ({ id: f.id, at: opening(f) })).concat(next ? [{ id: next.id, at: next.wave }] : []).sort((a, b) => a.at - b.at).slice(2).map(x => x.id)
}
/** The game's own front page: the fight, what habits brought in, and a tile for every feature. */
export function Camp({ s, go }: { s: State; go: Go }) {
  const { g, v, now, daily } = useToday(s, true), art = useArt(), [help, setHelp] = useState(false), packs = packsFor(g, useNews().friends), next = v.next && !FEATURES.some(f => f.opens === v.next!.id && !f.in) ? v.next : null
  const [all, setAll] = useState(false), far = all ? [] : farOff(g, v, next) // the rest is one tile, and opens on a tap
  const tile = (f: Feature) => {
    if (far.includes(f.id)) return null; const x = noteOf(f, g, v, now, { daily: daily.length > 0, packs: packs.length > 0 }), name = f.door ?? f.name
    return x.shut ? <Shut key={f.id} v={v} name={name} wave={opening(f)} what={f.what} brings={f.brings} art={face(f, v)} /> : <button key={f.id} onClick={() => go(f.id as 'gear')} aria-label={x.fresh ? tr('{what}, new', { what: name }) : x.ready ? tr('{what}, ready', { what: name }) : name}><span className="pic">{face(f, v)}</span><b>{name}</b>{x.fresh ? <span className="fresh">{tr('New@found')}</span> : x.badge ? <em className={x.ready ? 'gold' : ''}>{x.badge}</em> : x.ready && <i className="ping" />}</button>
  }
  const group = (id: Feature['group'], title: string, icon: ReactNode, end?: ReactNode) => <section><h2>{icon}{title}</h2><div className="gtiles">{FEATURES.filter(f => f.group === id && !f.in).map(tile)}{end}</div></section>
  return <div className="game camp" style={tint(art, v.realm)}>
    <header className="top only-phone"><div><h1>{tr('Game')}</h1></div><button className="icon-btn" aria-label={tr('Settings')} onClick={() => go('settings', 'hero')}><Glyph name="settings" /></button></header>
    <Stage s={s} camp onHero={() => go('stats')} />
    <NextCard s={s} g={g} v={v} daily={daily} go={go} />
    <Waiting go={go} />
    <section><h2><HabitIcon name="tab-habits" size={28} />{tr('Fed by your habits')}<button className="ask" aria-label={tr('How it works')} onClick={() => setHelp(true)}>?</button></h2>
      <div className="fed">
        <Hint say={tr('Level {n}, {into} of {need} XP', { n: v.level, into: v.into, need: v.need })} title={tr('Level {n} brings', { n: v.level + 1 })} tip={<LevelTip v={v} />}><span><HabitIcon name="star" size={26} /><b>{v.into}/{v.need}</b></span><Bar kind="wave" value={v.into} max={v.need} label={tr('XP')} /></Hint>
        <Hint say={tr('Momentum, {n} of {max}', { n: v.flame, max: TUNING.flame.max })} title={tr('Momentum')} tip={<RestedTip v={v} />}><span><HabitIcon name="tab-today" size={26} /><b>{v.flame}/{TUNING.flame.max}</b></span><i className="dots" aria-hidden>{Array.from({ length: TUNING.flame.max }, (_, i) => <i key={i} className={i < v.flame ? 'on' : ''} />)}</i></Hint>
        <Hint say={tr('Next chest, {p}', { p: pct(chestAt(v) / 100) })} title={tr('Next chest')} tip={<ChestTip v={v} />}><span><Chest grade="chest" size={27} /><b>{pct(chestAt(v) / 100)}</b></span><Bar kind="wave" value={chestAt(v)} max={100} label={tr('Next chest')} /></Hint>
      </div></section>
    {group('upgrade', tr('Upgrade'), <Coin size={24} />)}
    {group('explore', tr('Explore'), <ItemIcon id="relic-tooth" size={28} />, <>{next && !far.includes(next.id) && <Shut v={v} wave={next.wave} {...ALSO[next.id] ?? FEATURES.find(f => f.opens === next.id)} name={next.name} />}{far.length > 0 && <button className="more" aria-label={tr('{n} more to come. Show all', { n: far.length })} onClick={() => setAll(true)}><span className="pic"><span>+{far.length}</span></span><b>{tr('Later')}</b></button>}</>)}
    {help && <HowItWorks s={s} v={v} onClose={() => setHelp(false)} />}
  </div>
}
