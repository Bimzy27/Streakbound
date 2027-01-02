import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import type { Habit, State } from '../lib/types'
import { addDays, friendly, today } from '../lib/dates'
import { labelled } from '../lib/lab'
import { set } from '../lib/store'
import { isDone, on } from '../lib/streaks'
import { ease, easier, toEase } from '../lib/easier'
import { often } from '../lib/rhythm'
import { ItemIcon } from '../game/ui/bits'
import { dayName, habitFacts, until } from '../game/ui/Store'
import { strike } from '../game/ui/link'
import { play } from '../game/ui/useGame'
import { deedsOn } from '../game/rules/signals'
import { blows } from '../game/rules/dayboss'
import { endRest, mend, outOfReach, rescue, restingTo, toldGift, tokensOf, useMend } from '../game/rules/purse'
import { TUNING as T } from '../game/rules/tuning'
import { toggle } from './HabitRow'
import { HabitIcon, toast } from './ui'
import { num, spell, tr } from '../lib/words'

/** Over the habits of today, one card at a time: yesterday, a streak that broke, a habit that is too big, or the rest that is running. Nothing on any other day. */
export function Care({ s }: { s: State }) {
  const missed = useMissed(s), big = useMemo(() => toEase(s), [...habitFacts(s), s.skips]), line = until(s)
  return missed ?? (line ? <Resting s={s} line={line} /> : big && <Smaller h={big} />)
}

const LET = labelled('streakbound-let-go'), NIGHT = 3 // until this hour it still feels like yesterday
const letGo = (): string[] => { try { const x = JSON.parse(localStorage.getItem(LET) ?? '[]'); return Array.isArray(x) ? x : [] } catch { return [] } }
/** What was left open yesterday and can still be ticked, and the streak that broke, with what the shields can do about it. */
function useMissed(s: State) {
  const t = today(), y = addDays(t, -1), [let0, setLet] = useState(letGo), hour = new Date().getHours()
  const { open, r, m, far } = useMemo(() => {
    const ids = new Map(s.habits.map(h => [h.id, h])), night = hour < NIGHT && !s.habits.some(h => !h.archived && isDone(s, h, t)), r = rescue(s, t)
    // A weekly goal that can still be reached is not missing. Only at night, when somebody is about to tick it, it is there as well.
    const open = deedsOn(s, y).filter(d => d.part < 1 && !d.skip && !d.slip && (night || !d.free || d.id === r?.id && r.days.includes(y))).map(d => ids.get(d.id)!)
    // After some days without anything nobody is asked about yesterday: the welcome has just said that one habit is enough.
    const idle = !r && s.habits.some(h => h.created < addDays(t, -3)) && ![1, 2, 3].some(n => s.habits.some(h => isDone(s, h, addDays(t, -n))))
    return { open: idle ? [] : open, r, m: r && mend(s, r, t), far: r ? null : outOfReach(s, t) }
  }, [...habitFacts(s), s.skips, s.game.ledger, hour < NIGHT])
  const gone = (k: string) => let0.includes(k), days = s.game.guards[y] || gone(y) ? [] : open, broke = r && !gone(`${r.id}/${r.days[0]}`) ? r : null, past = far && !gone(`${far.id}/${far.end}`) ? far : null
  if (!days.length && !broke && !past) return null
  const n = tokensOf(s.game, 'shield'), one = days.length === 1 ? days[0] : null, k = broke?.days.length ?? 0, week = broke?.unit === 'week', part = !!m?.halves.length
  // The day itself is said by the button to tick it, so here only what lies further back.
  const when = broke && (k > 1 ? tr('{habit} was missed on {n} days.', { habit: broke.name, n: k }) : broke.days[0] < y ? tr('{habit} was missed on {day}.', { habit: broke.name, day: dayName(broke.days[0]) }) : '')
  const shield = !broke ? '' : !n ? tr('You have no streak shield. {days} in a row earn one.', { days: spell(T.shield.every, 'day') }) : !m ? tr('Your shields cover {n} of these days. Each day without one halves the streak, so too little would be left.', { n }) : (part ? tr('Each day without a shield halves the streak.') + ' ' : '') + tr('This uses {k} of your {n} shield.|This uses {k} of your {n} shields.', { k: m.shields.length, n })
  const title = broke && m ? part ? week ? tr('Keep {n} week of your streak|Keep {n} weeks of your streak', { n: m.streak }) : tr('Keep {n} day of your streak|Keep {n} days of your streak', { n: m.streak }) : week ? tr('Save your {n} week streak', { n: m.streak }) : tr('Save your {n} day streak', { n: m.streak }) : days.length ? tr('Yesterday') : tr('Your streak starts again')
  const drop = () => { const l = [...let0, y, ...(broke ? [`${broke.id}/${broke.days[0]}`] : []), ...(past ? [`${past.id}/${past.end}`] : [])].slice(-12); try { localStorage.setItem(LET, JSON.stringify(l)) } catch { /* asks again */ } setLet(l) }
  const says = [when, shield, past ? tr('{habit} was missed for longer than the {n} days a shield can reach back. Your best stays.', { habit: past.name, n: T.backfillDays }) : ''].filter(Boolean).join(' '), no = <button className="btn" onClick={drop}>{tr('Let it go')}</button>
  // The link of the chain sets off from what was tapped, before the card is gone.
  const did = (h: Habit, el: Element) => { const d = deedsOn(s, y).find(d => d.id === h.id); if (d) strike({ el, kind: d.kind, label: tr('{day}: {what}', { day: friendly(y), what: h.name }), key: `${y}/${h.id}`, wound: blows({ ...s, logs: { ...s.logs, [y]: { ...s.logs[y], [h.id]: on(h, y).target } } }, y, [h.id]).get(h.id) }); toggle(s, h, y) }
  return <div className="care missed" role="status">{one ? <HabitIcon name={one.icon} size={48} /> : broke ? <ItemIcon id="shield" size={52} /> : <HabitIcon name="tab-today" size={48} />}
    <div><h2>{title}</h2>{days.length ? <p>{one?.avoid ? tr('{habit}: did you hold out? It still counts.', { habit: one.name }) : one ? tr('{habit}: done, but not ticked? It still counts.', { habit: one.name }) : tr('Tap what you did. It still counts.')}</p> : <p>{says}</p>}</div>
    {one ? <div className="row"><button className="btn solid" onClick={e => did(one, e.currentTarget)}><Check size={18} aria-hidden />{one.avoid ? tr('I held out') : tr('I did it')}</button>{!says && no}</div>
      : days.length > 1 && <div className="row did" role="group" aria-label={tr('Yesterday')}>{days.map(h => <button key={h.id} className="btn" onClick={e => did(h, e.currentTarget)}><HabitIcon name={h.icon} size={26} />{h.name}<Check size={17} aria-hidden /></button>)}</div>}
    {days.length > 0 && says && <p className="or">{says}</p>}
    {!(one && !says) && <div className="row">{broke && m && <button className={'btn' + (days.length ? '' : ' solid')} onClick={() => { play(g => toldGift(useMend(g, m), Date.now())); toast(week ? tr('Your {n} week streak goes on', { n: m.streak }) : tr('Your {n} day streak goes on', { n: m.streak })) }}>{tr('Use a shield|Use {n} shields', { n: m.shields.length })}</button>}{no}</div>}
  </div>
}
/** The shields everybody starts with, told once a streak has begun. It comes up as a habit is ticked, so it stands below them: above, it would push the row away from under the finger. */
export const Gift = ({ s }: { s: State }) => { const n = tokensOf(s.game, 'shield'); return <div className="care" role="status"><ItemIcon id="shield" size={52} /><div><h2>{tr('A present: {n} streak shield|A present: {n} streak shields', { n: Math.min(n, T.shield.start) })}</h2><p>{tr('Each one saves your streak when you miss a day.')}</p></div><div className="row"><button className="btn" onClick={() => play(g => toldGift(g, Date.now()))}>{tr('Good to know')}</button></div></div> }
/** Asked once for a habit that hardly ever gets done. Every answer is one tap. */
function Smaller({ h }: { h: Habit }) {
  const list = easier(h), answer = (to: Parameters<typeof ease>[2], says?: string) => { set(x => ease(x, h, to)); if (says) toast(says, () => set(x => ({ ...x, habits: x.habits.map(y => y.id === h.id ? { ...h, eased: y.eased } : y) }))) }
  return <div className="care" role="status"><HabitIcon name={h.icon} size={48} /><div><h2>{tr('Make it smaller?')}</h2><p>{tr('{habit} is hard to fit in right now. A smaller one is easier to keep.', { habit: h.name })}</p></div>
    <div className="row">{list.map(({ how, habit }) => { const says = how === 'fewer' ? often(habit.schedule) : habit.source.kind === 'app' ? tr('{n} min', { n: habit.source.minMinutes }) : `${num(habit.target)} ${habit.unit ?? ''}`.trimEnd(); return <button key={how} className="btn solid" onClick={() => answer(habit, `${h.name}: ${says}`)}>{says}</button> })}
      <button className="btn" onClick={() => answer('rest', tr('{habit} rests. You find it under Your habits.', { habit: h.name }))}>{tr('Let it rest')}</button><button className="btn" onClick={() => answer(null)}>{tr('Keep it as it is')}</button></div></div>
}
/** The pause or the rest that is running or planned. */
function Resting({ s, line }: { s: State; line: string }) {
  const r = restingTo(s.game, today())
  return <div className="care calm" role="status"><ItemIcon id="pause" size={34} /><b>{line}</b>{r && r.from <= today() && <button className="btn small" onClick={() => play(g => endRest(g, today()))}>{tr('I am back')}</button>}</div>
}
