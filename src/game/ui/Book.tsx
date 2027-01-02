import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Go } from '../../App'
import type { State } from '../../lib/types'
import { Sheet } from '../../components/ui'
import { Ask, Gives } from '../../components/Hint'
import { bookOf, callHim, type Section } from '../rules/book'
import { MARKS } from '../rules/deeds'
import type { Game, View } from '../rules/types'
import { Bar, ItemIcon, PixelButton, RealmArt, tint } from './bits'
import { ItemSets } from './Chase'
import { Seal } from './Seal'
import { Shelf } from './Shelf'
import { play, useArt } from './useGame'
import { pct, tr } from '../../lib/words'

/** Everything he has met on one page, and the titles it brings. What is still missing stands there as a shadow with its name, so there is something to look for. */
export function Book({ s, g, v, go, tab }: { s: State; g: Game; v: View; go: Go; tab: 'deeds' | 'sets' }) {
  const [open, setOpen] = useState<Section | null>(null), art = useArt(), b = useMemo(() => bookOf(g, v), [g.water, g.dig, g.pets, g.hunt, g.chapters, v.owned.size, v.best, JSON.stringify(v.relics), v.trades.map(t => t.found).join()])
  const shelf = (x: Section) => <li key={x.id}><button onClick={() => setOpen(x)}>{<ItemIcon id={x.icon} size={42} hidden={!x.n} />}<span className="wide"><b>{x.name}</b><Bar kind="xp" value={x.n} max={x.pages.length} label={x.name} /></span><small>{x.n}/{x.pages.length}</small><ChevronRight size={20} /></button></li>, gear = b.sections.find(x => x.id === 'items')!
  return <>
    {tab === 'sets' ? <ItemSets g={g} v={v} motion={s.settings.motion} go={go}>{shelf(gear)}</ItemSets> : <>
    <div className="panel center"><b className="huge">{pct(Math.floor(b.n / b.of * 100) / 100)}</b><Bar kind="xp" value={b.n} max={b.of} label={tr('Book of Deeds')} /><small>{tr('{n} of {max} found', { n: b.n, max: b.of })}</small></div>
    <section><h2><Seal at={g.deeds || MARKS[0].at} size={28} />{tr('Bonuses')}<Ask say={tr('What the marks are for')} title={tr('Bonuses')} what={tr('Find more for the book to unlock these')} tip={<Gives list={[{ art: <ItemIcon id="of-tome" size={44} />, big: tr('For good'), small: tr('you keep every bonus you unlock') }, { art: <Seal at={g.deeds || MARKS[0].at} size={44} />, big: tr('A seal'), small: tr('beside your name on the leaderboard') }]} />} /></h2>
      <ul className="rows names marks-got">{MARKS.map(m => { const has = (g.deeds ?? 0) >= m.at, of = Math.ceil(b.of * m.at / 100); return <li key={m.at} className={has ? 'on' : 'none'} aria-label={`${pct(m.at / 100)}, ${m.says}, ${has ? tr('reached') : `${b.n}/${of}`}`}><Seal at={m.at} size={42} off={!has} /><div className="wide"><b>{m.says}</b><small>{tr('{p} full', { p: pct(m.at / 100) })}</small>{!has && <Bar kind="xp" value={b.n} max={of} label={m.says} />}</div><span className="wait">{has ? '✓' : `${b.n}/${of}`}</span></li> })}</ul></section>
    <ul className="rows shelves">{b.sections.filter(x => x !== gear).map(shelf)}</ul>
    <section><h2><ItemIcon id="of-tome" size={28} />{tr('Titles')}</h2>
      <ul className="rows names">{b.titles.map(t => { const has = t.at >= t.of, on = has && g.byname === t.id; return <li key={t.id} className={has ? on ? 'on' : '' : 'none'}><div className="wide"><b>{t.name}</b><small>{t.from}</small>{!has && <Bar kind="xp" value={t.at} max={t.of} label={t.name} />}</div>{has ? <PixelButton main={!on} label={`${on ? tr('Take off') : tr('Wear it')}, ${t.name}`} onClick={() => play(x => callHim(x, v, t.id))}>{on ? tr('Take off') : tr('Wear it')}</PixelButton> : <span className="wait">{t.at}/{t.of}</span>}</li> })}</ul></section></>}
    {open && <Sheet title={`${open.name}, ${tr('{n} of {max}', { n: open.n, max: open.pages.length })}`} onClose={() => setOpen(null)}><div className="game itemview" style={tint(art, v.realm)}>
      {open.id === 'items' ? <Shelf pages={open.pages} /> : <ul className="bag pages">{open.pages.map(p => <li key={p.id} className={p.has ? 'has' : ''} aria-label={p.has ? p.name : tr('{what}, not found yet', { what: p.name })}>{p.realm === undefined ? <ItemIcon id={p.icon} size={52} hidden={!p.has} /> : <RealmArt i={p.realm} />}<span>{p.name}</span></li>)}</ul>}
    </div></Sheet>}
  </>
}
