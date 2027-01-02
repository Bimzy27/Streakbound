import { useEffect, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import type { State } from '../lib/types'
import { addDays, fmt, today } from '../lib/dates'
import { beforeOf, newPage, newThree, pageOf, pagesOf, keepMonths, saidOf, saidThree, tell, unread, wasThree } from '../lib/chronicle'
import { isCalm } from '../lib/extras'
import { get, set } from '../lib/store'
import { way } from '../lib/trail'
import { Back, HabitIcon } from '../components/ui'
import { monthOf, threeAhead } from '../game/rules/days'
import { bank, view } from '../game/rules/game'
import { STARTER } from '../game/rules/items'
import { PET } from '../game/rules/pets'
import { streaksOf } from '../game/rules/signals'
import type { Month } from '../game/rules/types'
import { ItemIcon, PixelButton, Portrait, Safe } from '../game/ui/bits'
import { news } from '../game/ui/Found'
import { Rule, whenThree } from '../game/ui/Journey'
import { useMe } from '../game/ui/Me'
import { calm as walking, remember } from '../game/ui/news'
import { Shown } from '../game/ui/Share'
import { useToday } from '../game/ui/useGame'
import { num, short, tr } from '../lib/words'
import './chronicle.css'

export const called = (m: string) => fmt(`${m}-15`, { month: 'long', year: 'numeric' })
const day = (d: string) => fmt(d, { day: 'numeric', month: 'long' })

/** Writes the page of a month that is over, and says that it is there. The same for the three days of a month, once and while they last. */
export function Scribe({ s }: { s: State }) {
  const d = today(), on = s.onboarded && !!s.game.start
  useEffect(() => {
    if (!on) return
    const h = setTimeout(() => {
      const x = get(), now = Date.now(), g = bank(x.game, now).game, all = { ...x, game: g }, n = keepMonths(all, d, () => view(g, streaksOf(all), d))
      if (n !== g) set(y => y.game === x.game ? { ...y, game: n } : y)
      if (walking()) return
      const m = newPage(get().game, d); if (m) { remember(y => tell(y, saidOf(m), 1)); news({ art: 'chronicle', name: called(m), says: tr('Your month is in the chronicle'), act: { label: tr('See it'), go: () => way.go('chronicle', m) } }) }
      const t = !isCalm(x) && newThree(get().game, d); if (t) { remember(y => tell(y, saidThree(monthOf(d)), 1)); news({ art: t.icon, name: t.name, says: t.says, act: { label: tr('See it'), go: () => way.go('chronicle') } }) }
    }, 1500)
    return () => clearTimeout(h)
  }, [on, d, s.logs, s.game.news])
  return null
}

/** The three days of this month or the next: what they are, and when. */
function Three({ s }: { s: State }) {
  const t = threeAhead(s.game, today()); if (!t) return null
  const to = addDays(t.from, 2)
  return <section className="card three-days"><header><h2>{t.three.name}</h2><b className={t.wait ? undefined : 'on'}>{whenThree(t)}</b></header>
    <Rule is={t.three} /><p>{tr('{from} to {to}, for everyone. Your habits stay the same.', { from: day(t.from), to: day(to) })}</p></section>
}

/** The hero before the month and after it, with what was won in between. */
function Then({ s, m, p }: { s: State; m: string; p: Month }) {
  const was = beforeOf(s.game, m), race = p.race ?? s.game.race, shape = p.worn?.as ? { as: p.worn.as } : {}, facts: [string, string][] = [[tr('Level'), p.level ? num(p.level) : ''], [tr('Wave'), p.wave ? num(p.wave) : ''], [tr('Power'), short(p.power)], [tr('Bosses beaten'), p.boss ? num(p.boss) : ''], [tr('Items found'), p.items ? num(p.items) : '']]
  return <section className="card then"><header><h2>{tr('Your hero')}</h2></header>
    {p.worn && <div className="pairing"><figure><Portrait worn={was?.[1].worn ?? { ...STARTER, ...shape }} race={was?.[1].race ?? race} realm={was?.[1].realm ?? 0} tier={1} motion={false} label={was ? called(was[0]) : tr('At the start')} /><figcaption>{was ? fmt(`${was[0]}-15`, { month: 'long' }) : tr('At the start')}</figcaption></figure>
      <ArrowRight aria-hidden size={26} strokeWidth={3} /><figure><Portrait worn={p.worn} race={race} realm={p.realm ?? 0} tier={1} motion={false} label={called(m)} /><figcaption>{fmt(`${m}-15`, { month: 'long' })}</figcaption></figure></div>}
    <dl className="facts">{facts.filter(([, x]) => x).map(([k, x]) => <div key={k}><dt>{k}</dt><dd>{x}</dd></div>)}</dl>
    {!!p.pets?.length && <p className="met">{p.pets.filter(id => id in PET).map(id => <ItemIcon key={id} id={`pet-${id}`} size={44} />)}<span>{tr('Pets')}</span></p>}
    {wasThree(p) && <Rule is={{ ...wasThree(p)!, says: wasThree(p)!.name }} />}</section>
}

/** One page for each month: the habits first, then the hero. Kept for good (lib/chronicle.ts). */
export function Chronicle({ s, start }: { s: State; start?: string }) {
  const t = today(), now = monthOf(t), pages = pagesOf(s, t), last = pages[pages.length - 2], calm = isCalm(s), { v, g } = useToday(s), me = useMe(s, v), [at, setAt] = useState(() => start && pages.includes(start) ? start : unread(s.game) && last ? last : now), [share, setShare] = useState(false)
  const i = pages.indexOf(at), live = at === now, p = live ? pageOf({ ...s, game: g }, at, t, v) : s.game.months?.[at] ?? null, most = Math.max(1, ...p?.top.map(x => x[1]) ?? []), list = p?.top.flatMap(([id, n]) => { const h = s.habits.find(x => x.id === id); return h ? [{ h, n }] : [] }) ?? []
  useEffect(() => { if (!live) remember(x => tell(x, saidOf(at), 2)) }, [at, live])
  return <>
    <header className="top"><Back onClick={way.back} /><div><h1>{tr('Chronicle')}</h1></div></header>
    <div className="chronicle">
      <section className="cal turn"><button className="icon-btn" aria-label={tr('Previous month')} disabled={i < 1} onClick={() => setAt(pages[i - 1])}><ChevronLeft size={22} /></button><h2 aria-live="polite">{called(at)}{live && <small>{tr('So far')}</small>}</h2><button className="icon-btn" aria-label={tr('Next month')} disabled={i >= pages.length - 1} onClick={() => setAt(pages[i + 1])}><ChevronRight size={22} /></button></section>
      <div>
        {p ? <><dl className="hstats"><div className="hstat first"><dt>{tr('Habits done')}</dt><dd><b>{num(p.n)}</b></dd></div><div className="hstat"><dt>{tr('Days with a habit')}</dt><dd><b>{num(p.d)}</b></dd></div><div className="hstat"><dt>{tr('Full days')}</dt><dd><b>{num(p.full)}</b></dd></div>
          {p.week && <div className="hstat"><dt>{tr('Best week')}</dt><dd><b>{num(p.week[1])}</b><small>{tr('from {day}', { day: day(p.week[0]) })}</small></dd></div>}</dl>
          {list.length > 0 && <section className="card"><header><h2>{tr('Habit by habit')}</h2></header><ul className="done-list">{list.map(({ h, n }) => <li key={h.id} style={{ ['--ink-c' as string]: `var(--s-${h.color})` }}><HabitIcon name={h.icon} size={32} /><span>{h.name}</span><b>{num(n)}</b><i className="pctbar" aria-hidden><i style={{ width: `${n / most * 100}%` }} /></i></li>)}</ul></section>}</>
          : <section className="card blank"><HabitIcon name="chronicle" size={64} /><p>{tr('The first habit you do this month starts this page.')}</p></section>}
      </div>
      {!calm && s.game.race && <div><Safe quiet>{p && <Then key={at} s={s} m={at} p={p} />}{p && <div className="game prow"><PixelButton main onClick={() => setShare(true)}>{tr('Share this month')}</PixelButton></div>}{live && <Three s={s} />}</Safe></div>}
    </div>
    {share && p && <Shown p={{ ...me.p, power: p.power, ...(p.level && { level: p.level }), ...(p.wave && { wave: p.wave }), ...(p.worn && p.race === s.game.race && { worn: p.worn }) }} named={me.named} realm={p.realm ?? v.realm} line={[tr('{n} day of habits|{n} days of habits', { n: p.d }), called(at)]} onClose={() => setShare(false)} />}
  </>
}
