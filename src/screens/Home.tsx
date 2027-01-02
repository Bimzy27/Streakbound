import type { ReactNode } from 'react'
import { Pencil, Plus } from 'lucide-react'
import type { State } from '../lib/types'
import { fmt, lastDays, today } from '../lib/dates'
import { anyDay, isDone, isDue, isSkipped, keptLately, on, streak, wanted } from '../lib/streaks'
import { timed } from '../lib/timer'
import { latestWeight, plan, sum } from '../lib/nutrition'
import { isCalm, tracks } from '../lib/extras'
import { useFriends } from '../lib/friends'
import { Care, Gift } from '../components/Care'
import { freshGift } from '../game/rules/purse'
import { useBonds } from '../lib/bonds'
import { PalsToday } from './Bonds'
import { HabitRow } from '../components/HabitRow'
import { Glyph } from '../components/Glyph'
import { useParty } from '../components/juice'
import { HabitIcon } from '../components/ui'
import { BossBar, dayBoss, isEvening, Tomorrow, useRaised, useShare } from '../game/ui/DayBoss'
import { DayDone } from '../game/ui/DayDone'
import { DailyReady } from '../game/ui/Store'
import { Stage } from '../game/ui/Stage'
import { Safe } from '../game/ui/bits'
import { useToday } from '../game/ui/useGame'
import { unread } from '../lib/chronicle'
import { Offers, SmallThing, Upcoming } from './First'
import type { Go } from '../App'
import { locale, num, tr } from '../lib/words'

const Tile = ({ art, name, big, small, onClick, children }: { art: string; name: string; big?: string; small: string; onClick: () => void; children?: ReactNode }) =>
  <button className="tile" onClick={onClick}><span><HabitIcon name={art} size={28} />{name}</span><p>{big && <b>{big}</b>} {small}</p>{children}</button>

/** Everything else on the habit side. A new habit feature gets a tile here, never a tab. Food and Body are only there for who keeps track of them. */
function Tiles({ s, go }: { s: State; go: Go }) {
  const f = useFriends(), oath = useBonds().asking.length
  const t = today(), kcal = sum(s.foods.filter(f => f.date === t)).kcal, kg = latestWeight(s), target = plan(s.profile, kg).target, live = s.habits.filter(h => !h.archived), week = lastDays(7)
  const long = (k: { per: number }, n: number) => n * k.per, top = live.map(h => ({ h, k: streak(s, h, t) })).sort((a, b) => long(b.k, b.k.current) - long(a.k, a.k.current) || long(b.k, b.k.best) - long(a.k, a.k.best))[0], best = top?.k, lately = top && keptLately(s, top.h, t), done = week.map(d => live.filter(h => isDone(s, h, d)).length), most = Math.max(1, ...done)
  const w = [...s.weights].sort((a, b) => a.date.localeCompare(b.date)).slice(-12).map(x => x.kg), weighs = tracks(s, 'weight'), trains = tracks(s, 'workouts'), lo = Math.min(...w), high = Math.max(...w) - lo || 1
  return <div className="tiles">
    {tracks(s, 'food') && <Tile art="food" name={tr('Food@diary')} big={kcal.toLocaleString(locale)} small={target ? tr('of {n} kcal', { n: target }) : tr('kcal')} onClick={() => go('food')}>{target && <i className="fill"><i style={{ width: `${Math.min(100, kcal / target * 100)}%` }} /></i>}</Tile>}
    {(weighs || trains) && <Tile art="gym" name={tr('Body')} big={kg && weighs ? num(kg, 1) : ''} small={!weighs ? tr('Workouts') : kg ? s.profile.goalKg ? tr('kg, goal {n}', { n: s.profile.goalKg }) : tr('kg') : trains ? tr('Weight, workouts') : tr('Weight')} onClick={() => go('body')}>{weighs && w.length > 1 && <svg viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden><polyline points={w.map((x, i) => `${i / (w.length - 1) * 100},${14 - (x - lo) / high * 12}`).join(' ')} /></svg>}</Tile>}
    <Tile art="tab-today" name={tr('Calendar')} big={String(best?.current ?? 0)} small={best?.unit === 'month' ? tr('month streak') : best?.unit === 'week' ? tr('week streak') : tr('day streak')} onClick={() => go('calendar')}>{best && best.best > 2 && <p>{[best.best > best.current && tr('Best {n}', { n: best.best }), lately.n > 2 && (best.unit === 'month' ? tr('{k} of {n} months kept', { k: lately.k, n: lately.n }) : best.unit === 'week' ? tr('{k} of {n} weeks kept', { k: lately.k, n: lately.n }) : tr('{k} of {n} days kept', { k: lately.k, n: lately.n }))].filter(Boolean).join(' · ')}</p>}<i className="week">{done.map((n, i) => <i key={i} className={n ? 'on' : ''} />)}</i></Tile>
    <Tile art="star" name={tr('Trends')} big={String(done.reduce((a, n) => a + n, 0))} small={tr('done in 7 days')} onClick={() => go('trends')}><i className="week bars">{done.map((n, i) => <i key={i} className={n ? 'on' : ''} style={{ height: `${20 + n / most * 80}%` }} />)}</i></Tile>
    <Tile art="chronicle" name={tr('Chronicle')} small={unread(s.game) ? tr('A new page') : fmt(t, { month: 'long' })} onClick={() => go('chronicle')} />
    <Tile art="tab-friends" name={tr('Friends')} big={String(f.asking.length || oath || f.friends.length || '')} small={!f.asking.length && oath ? tr('wants to share an oath|want to share an oath', { n: oath }) : f.asking.length ? tr('wants to be friends|want to be friends', { n: f.asking.length }) : f.friends.length ? tr('friend|friends', { n: f.friends.length }) : tr('Keep going together')} onClick={() => go('friends')} />
  </div>
}

export function Home({ s, go }: { s: State; go: Go }) {
  const t = today(), calm = isCalm(s), { g, v, deeds, daily } = useToday(s), all = s.habits.filter(h => !h.archived), due = all.filter(h => wanted(s, h, t)), planned = all.filter(h => due.includes(h) || isSkipped(s, h, t) && isDue(h, t)), rest = all.filter(h => isDue(h, t) && !planned.includes(h) && on(h, t).schedule.type !== 'monthly'), later = all.filter(h => anyDay(s, h, t)), done = due.filter(h => isDone(s, h, t)).length
  const boss = calm ? null : dayBoss(s, t), over = boss?.open === 0, share = useShare(s), raised = useRaised(s, deeds, calm), gives = (id: string) => { const d = calm ? undefined : deeds.find(d => d.id === id); return d && { ...d, raised: raised[id], ...(boss && { foe: boss.name, of: boss.of }) } }
  // Until something was ever written down, the first habit says how it is finished.
  const first = done || Object.values(s.logs).some(l => Object.keys(l).length) ? undefined : due.find(h => h.source.kind === 'manual' && !timed(h) && !h.avoid)?.id
  const soon = !due.length && all.length > 0 && !Object.values(s.logs).some(l => Object.keys(l).length)
  useParty(!calm && due.length > 0 && done === due.length, t)
  return <>
    <header className="top">
      <div><h1>{tr('Today')}</h1><p>{fmt(t, { weekday: 'long', day: 'numeric', month: 'long' })}{calm && due.length > 0 && ` · ${tr('{n} of {max}', { n: done, max: due.length })}`}</p></div>
      <button className="icon-btn" aria-label={tr('Edit habits')} onClick={() => go('habits')}><Pencil size={21} /></button>
      <button className="icon-btn only-phone" aria-label={tr('Settings')} onClick={() => go('settings')}><Glyph name="settings" /></button>
    </header>
    <div className={'today-page' + (calm ? ' calm' : '')}>
      {!calm && <div className="arena"><Safe><Stage s={s} onHero={() => go('stats', 'home')} />{boss && <BossBar boss={boss} share={share} onClick={() => go('hero')} />}</Safe></div>}
      <section aria-label={tr("Today's habits")}>
        <Safe quiet><Care s={s} /><SmallThing s={s} due={due} /></Safe>
        {planned.length ? <ul className="habits">{planned.map(h => <HabitRow key={h.id} s={s} h={h} d={t} go={go} first={h.id === first} gives={gives(h.id)} />)}</ul>
          : !rest.length && !later.length && <div className="empty art">{soon ? <Upcoming s={s} all={all} /> : <><HabitIcon name="star" size={84} /><p>{all.length ? tr('Nothing is planned for today.') : tr('Add your first habit to start a streak.')}</p></>}<button className="btn" onClick={() => go('habits', 'new')}><Plus size={17} />{tr('Add a habit')}</button></div>}
        {later.length > 0 && <><h2 className="reached">{tr('Any day this month')}</h2><ul className="habits">{later.map(h => <HabitRow key={h.id} s={s} h={h} d={t} go={go} gives={gives(h.id)} />)}</ul></>}
        {rest.length > 0 && <><h2 className="reached">{tr('Done for this week')}</h2><ul className="habits">{rest.map(h => <HabitRow key={h.id} s={s} h={h} d={t} go={go} />)}</ul></>}
        <Safe quiet>{!calm && <DailyReady s={s} />}{freshGift(s.game) ? <Gift s={s} /> : <>{calm ? due.length > 0 && done === due.length && <div className="care calm" role="status"><HabitIcon name="star" size={34} /><b>{tr('Done for today')}</b></div> : over ? !daily.length && <DayDone s={s} g={g} v={v} deeds={deeds} boss={boss!} /> : all.length > 0 && !soon && (isEvening() || !boss) && <Tomorrow s={s} v={v} />}<Offers s={s} /></>}</Safe>
        <Safe quiet><PalsToday /></Safe>
      </section>
      <Tiles s={s} go={go} />
    </div>
  </>
}
