import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Check, ChevronRight, ExternalLink, FastForward, Minus, Plus } from 'lucide-react'
import type { DateKey, Habit, State } from '../lib/types'
import { isAuto, isDone, isSkipped, on, slipped, stepOf, streak, valueOn, countIn } from '../lib/streaks'
import { get, setLog, setSkip } from '../lib/store'
import { today } from '../lib/dates'
import { AppUsage, isAndroid } from '../lib/native'
import { HabitIcon, holdNews, toast } from './ui'
import { press, TimerButton, useSeconds } from './Timer'
import { isRunning, leftOf, timed } from '../lib/timer'
import { canSkip, useHold } from './Skip'
import { Gives, Hint } from './Hint'
import { Answer, tooSoon, useAsks } from './Avoid'
import { way } from '../lib/trail'
import { whole } from '../game/rules/share'
import { Chest, ItemIcon } from '../game/ui/bits'
import type { Worth } from '../game/ui/useGame'
import { ahead, planned } from '../lib/when'
import { burst, punch } from './juice'
import { locale, pct, spell, tr } from '../lib/words'
import { sfx } from '../lib/sound'
import { touch } from '../lib/touch'
import type { Go } from '../App'

export const toggle = (s: State, h: Habit, d: DateKey) => {
  const done = isDone(s, h, d), hand = s.logs[d]?.[h.id]
  if (!done) return setLog(d, h.id, on(h, d).target)
  // Clearing a hand-entered tick falls back to synced data; if that also says done, record a clear "no".
  const without = { ...s, logs: { ...s.logs, [d]: Object.fromEntries(Object.entries(s.logs[d] ?? {}).filter(([k]) => k !== h.id)) } }
  setLog(d, h.id, hand !== undefined && !isDone(without, h, d) ? null : 0)
}
export const openApp = async (h: Habit) => {
  if (h.source.kind !== 'app') return
  if (!(await AppUsage.launch({ packageName: h.source.packageName })).opened) toast(tr('{app} is not installed on this phone.', { app: h.source.appName }))
}
export const sourceNote = (h: Habit) => h.source.kind === 'workout' ? tr('From your workouts') : h.source.kind === 'steps' ? tr('From your steps') : tr('From your food log')

/** How long a habit that was just ticked offers to take that back, in its own row. */
const UNDO = 6000
/** The whole row ticks it, apart from its own buttons. gives: what it is worth in the game. Only shown for today, where it can still be earned. first: the very first one of a new player, which shows where to tap. go: for the button that opens the log a habit ticks itself from. Food stays open all day, there is more than one meal. */
export function HabitRow({ s, h: habit, d, plain, gives, first, go }: { s: State; h: Habit; d: DateKey; plain?: boolean; gives?: Worth & { raised?: number; foe?: string; of?: number }; first?: boolean; go?: Go }) {
  const h = on(habit, d), v = valueOn(s, h, d), done = isDone(s, h, d), k = streak(s, habit), count = h.target > 1, skipped = !plain && isSkipped(s, h, d), hold = useHold(s, habit, !plain, !plain && canSkip(s, habit, d)), asks = useAsks(h, d), slid = slipped(s, h, d), mute = !!h.avoid && !done && (slid || !asks)
  // However it was finished, by hand, by a counter or by another app, the ring bursts. Only after the fact, so ticking is never slowed.
  const tick = useRef<HTMLButtonElement>(null), was = useRef({ done, d })
  useEffect(() => { if (done && !was.current.done && was.current.d === d) { sfx('done'); touch('tick'); holdNews(); const c = `var(--s-${h.color})`; burst(tick.current, { colors: [c, '#ffd45c', c, '#fff3c0'], n: 18, reach: 44, ring: true, ms: 780, size: 23 }); punch(tick.current?.querySelector('.token') ?? null, 1.42, 520) } else if (!done && was.current.done && was.current.d === d) sfx('undone'); was.current = { done, d } }, [done, d])
  const step = stepOf(h), clock = timed(h) && d === today() && (!done || isRunning(s, h.id)), had = clock ? h.target - leftOf(s, habit) / 60_000 : v
  useSeconds(clock && isRunning(s, h.id))
  const wk = h.schedule.type === 'weekly' ? tr('{k} of {n} this week', { k: countIn(s, h, d), n: h.schedule.times }) : h.schedule.type === 'monthly' ? tr('{k} of {n} this month', { k: countIn(s, h, d), n: h.schedule.times }) : ''
  // Time in a linked app shows whether it ticks the habit or not.
  const mins = h.source.kind === 'app' ? Math.floor(s.appUsage[h.source.packageName]?.[d] ?? 0) : 0
  // Ticking is one tap on the row, and so is taking it back for a moment. Later a tap on a finished row only offers it again, so nothing is lost by a stray finger.
  const [back, setBack] = useState<{ to: number | null } | null>(null), hand = h.source.kind === 'manual', own = clock || count, xp = gives && own && !skipped ? tr('{n} XP', { n: gives.xp }) : ''
  useEffect(() => { if (!back) return; const t = setTimeout(() => setBack(null), UNDO); return () => clearTimeout(t) }, [back]); useEffect(() => { if (!done) setBack(null) }, [done])
  const tap = () => { if (mute) { if (!slid) tooSoon(); return } const to = s.logs[d]?.[h.id] ?? null; toggle(s, habit, d); if (!done) setBack({ to }) }
  const row = (e: MouseEvent) => {
    if ((e.target as Element).closest('button, a, dialog, .stepper')) return
    if (clock) press(habit); else if (count) { if (hand && !done) { sfx('logged'); setLog(d, h.id, v + step) } } else if (!done) tap(); else if (!isAuto(s, h, d)) setBack({ to: null })
  }
  const later = gives && !done && !skipped ? planned(h, first && ahead()) : '', sub = [first && !later ? count ? tr('Tap here for each one') : tr('Tap here when done') : skipped ? tr('Skipped today') : '', !h.avoid || done || skipped ? '' : slid ? tr('Slipped@label') : !asks ? tr('You say this evening how it went') : d === today() ? tr('Did you hold out today?') : tr('Did you hold out?'), later, h.source.kind === 'app' ? mins > 0 ? tr('{n} min in {app}', { n: mins, app: h.source.appName }) : '' : isAuto(s, h, d) ? sourceNote(h) : '', wk, !plain && !slid && k.current > 0 ? spell(k.current, k.unit) : !plain && k.best > 2 ? tr('Best {n}', { n: k.best }) : ''].filter(Boolean)
  // What it did for the hero, always in the same place. Late in the game one habit may move his Power by less than a percent, and then it says what it took off the boss.
  const up = whole(gives?.raised ?? 0), piece = gives?.of ? pct(whole(1 / gives.of)) : '', did = !gives || !done || skipped ? '' : up >= .01 ? tr('+{p} Power', { p: pct(up) }) : piece && gives.foe ? tr('{foe} −{p}', { foe: gives.foe, p: piece }) : ''
  const taps = !mute && (clock || (count ? hand && !done : !done || !isAuto(s, h, d)))
  return (
    <li data-habit={h.id} className={'habit' + (done ? ' done' : first ? ' first' : skipped ? ' skipped' : '') + (taps ? ' taps' : '')} onClick={row} {...hold.on} style={{ ['--c' as string]: `var(--s-${h.color})` }}>
      <button ref={tick} className="tick" role="checkbox" aria-checked={done} aria-label={h.name} onClick={tap}>
        {(count || clock) && !done && <svg className="ring" viewBox="0 0 52 52" aria-hidden><circle cx="26" cy="26" r="24.5" pathLength="100" strokeDasharray={`${Math.min(100, (had / h.target) * 100)} 100`} /></svg>}
        <HabitIcon name={h.icon} size={36} />
        {done && <span className="badge"><Check size={13} strokeWidth={4} /></span>}
      </button>
      <div className="habit-t"><strong>{h.name}</strong>{(sub.length > 0 || xp || did) && <small>{did && <span className="xp">{did}</span>}{sub.map(x => <span key={x}>{x}</span>)}{xp && <span className="xp">{done ? '✓ ' : '+'}{xp}</span>}</small>}</div>
      {hold.sheet}{skipped ? <button className="btn small" aria-label={tr('Undo, {name}', { name: h.name })} onClick={() => setSkip(d, h.id, false)}>{tr('Undo')}</button> : h.avoid && !done ? <Answer s={s} h={h} d={d} asks={asks} plain={plain} onYes={tap} /> : clock ? <TimerButton s={s} h={habit} /> : count ? (
        <div className="stepper">
          <button aria-label={tr('Less, {name}', { name: h.name })} disabled={v <= 0} onClick={() => setLog(d, h.id, Math.max(0, v - step))}><Minus size={18} /></button>
          <span aria-live="polite"><b>{(h.timer ? Math.floor(v) : v).toLocaleString(locale)}</b>/{h.target.toLocaleString(locale)}{plain && h.unit ? ` ${h.unit}` : ''}</span>
          <button aria-label={tr('More, {name}', { name: h.name })} onClick={() => { sfx('logged'); setLog(d, h.id, v + step) }}><Plus size={18} /></button>
        </div>
      ) : h.source.kind === 'app' && isAndroid && !done && d === today() ? <button className="btn small" onClick={() => openApp(h)}>{tr('Open {app}', { app: h.source.appName })}<ExternalLink size={14} /></button>
        : go && (h.source.kind === 'food' || h.source.kind === 'workout' && !done) ? <button className="btn small" aria-label={h.source.kind === 'food' ? tr('Log food') : tr('Log workout')} onClick={() => h.source.kind === 'food' ? go('food') : go('body', 'workout')}>{tr('Log')}</button> : null}
      {back && done && !own ? <button className="undo" aria-label={tr('Undo, {name}', { name: h.name })} onClick={() => { setLog(d, h.id, back.to); if (isDone(get(), h, d)) setLog(d, h.id, 0); setBack(null) }}>{tr('Undo')}</button>
        : !gives || own || skipped || h.avoid && !done && (asks || slid) ? null : !done ? <span className="worth">+{tr('{n} XP', { n: gives.xp })}</span> : <Hint className="worth got" say={tr('{name}, gave {xp} XP', { name: h.name, xp: gives.xp })} title={tr('{name} gave', { name: h.name })} tip={<Gives list={[
        ...(up >= .005 ? [{ art: <ItemIcon id="layer-spirit" size={44} />, big: tr('+{p} Power', { p: pct(up) }), small: tr('from this habit today') }] : []), ...(piece ? [{ art: <ItemIcon id="runeblade" size={44} />, big: `−${piece}`, small: gives.foe }] : []),
        { art: <HabitIcon name="star" size={44} />, big: tr('+{n} XP', { n: gives.xp }) }, { art: <FastForward size={44} strokeWidth={0} fill="currentColor" />, big: tr('+{n} h', { n: gives.hours < 1 ? Math.round(gives.hours * 10) / 10 : Math.round(gives.hours) }), small: tr('of fighting') }, { art: <Chest grade="chest" size={48} />, big: `+${gives.chest}%`, small: tr('next chest') }]} />}>
        <Check size={14} strokeWidth={4} />{tr('{n} XP', { n: gives.xp })}</Hint>}
      {!plain && !first && <button className="more" aria-label={tr('How {habit} is going', { habit: h.name })} onClick={() => way.go('habit', h.id)}><ChevronRight size={20} aria-hidden /></button>}
    </li>
  )
}
