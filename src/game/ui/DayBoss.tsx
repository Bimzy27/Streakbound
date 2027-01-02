import { useEffect, useMemo, useRef } from 'react'
import { ChevronRight } from 'lucide-react'
import type { State } from '../../lib/types'
import { addDays, fmt, today } from '../../lib/dates'
import { dayBoss, EVENING, nextBoss, waits, type DayBoss } from '../rules/dayboss'
import { bank, settle } from '../rules/game'
import { deedsOn } from '../rules/signals'
import { raised, shareOf, whole, type Share } from '../rules/share'
import type { View } from '../rules/types'
import { PowerBar } from './PowerBar'
import { Face } from './Road'
import { useArt, type Today } from './useGame'
import { pct, tr } from '../../lib/words'
import './dayboss.css'

/** What of his Power is his for good and what today's habits brought, worked out when something changed and not with every second of the fight. */
export const useShare = (s: State): Share => useMemo(() => shareOf(bank(s.game, s.game.at).game, today()), [s.game, today()])
/** By how much each finished habit of today has raised his Power. */
export function useRaised(s: State, deeds: Today['deeds'], off: boolean): Record<string, number> {
  const done = deeds.filter(d => d.done).map(d => `${d.id}:${d.effort}`).join()
  return useMemo(() => { if (off || !done || !s.game.start) return {}; const g = settle(s.game, k => deedsOn(s, k), today(), s.game.at); const x = shareOf(g, today()), all = g.days[today()]?.e ?? 0; return Object.fromEntries(deeds.filter(d => d.done).map(d => [d.id, raised(x, d.effort, all)])) }, [s.game, done, off])
}
/** Under the fight: the boss of the day. Each part of the chain is a habit that is wanted today, and a finished one breaks that piece off him. */
export function BossBar({ boss: b, share, onClick }: { boss: DayBoss; share: Share; onClick: () => void }) {
  const n = b.of - b.left, full = !b.left, by = share.power / Math.max(1, share.kept) - 1
  return <button className={'game powerup' + (full ? ' full' : '')} onClick={onClick} aria-label={`${tr('Boss of the day: {foe}', { foe: b.name })}. ${tr("Today's habits, {k} of {n} habits done", { k: n, n: b.of })}`}>
    <Face realm={b.realm} gone={full} on={!full} />
    <span><b>{full ? tr('{foe} has fallen', { foe: b.name }) : b.name}</b><em>{full ? tr('Full day!') : n ? tr('{n} of {max}', { n, max: b.of }) : tr('Boss of the day')}</em><i className="parts" aria-hidden>{Array.from({ length: b.of }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</i>
      {by >= .005 && <small><PowerBar share={share} />{tr('+{p} Power today', { p: pct(whole(by)) })}</small>}</span><ChevronRight size={22} />
  </button>
}

/** The boss of the next day as a shadow, and the one thing that waits there. */
export function Tomorrow({ s, v, bare }: { s: State; v: View; bare?: boolean }) {
  const t = today(), next = useMemo(() => nextBoss(s, t), [s.habits, s.logs, s.skips, s.game.guards, s.game.start, t]), art = useArt(), cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (art && cv.current && next) art.drawShadow(cv.current, next.realm).catch(() => {}) }, [art, next?.realm])
  if (!next) return null
  const w = waits(s, v, next, t), says = w.what === 'streak' ? tr('{habit} makes {n} days in a row', { habit: s.habits.find(h => h.id === w.id)!.name, n: w.n }) : w.what === 'opens' ? tr('New at wave {n}: {what}', { what: w.name, n: w.wave }) : w.what === 'chest' ? tr('Your next chest is {p} full', { p: pct(whole(w.p)) }) : tr('{n} habit brings this boss down|{n} habits bring this boss down', { n: w.n })
  const body = <><canvas ref={cv} width={176} height={176} aria-hidden /><div><h3>{next.day === addDays(t, 1) ? tr('Tomorrow: {foe}', { foe: next.name }) : tr('{day}: {foe}', { day: fmt(next.day, { weekday: 'long' }), foe: next.name })}</h3><p>{says}</p></div></>
  return bare ? <div className="tomorrow">{body}</div> : <div className="care tomorrow">{body}</div>
}
export const isEvening = () => new Date().getHours() >= EVENING
export { dayBoss }
