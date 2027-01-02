import type { ReactNode } from 'react'
import type { State } from '../lib/types'
import { FEATURES, homeOf } from '../game/ui/Features'
import { face, farOff, GameDot, Locked, noteOf, opening } from '../game/ui/Camp'
import { Safe } from '../game/ui/bits'
import { useToday } from '../game/ui/useGame'
import type { Go, Tab } from '../App'
import { shown } from '../lib/flags'
import { useFriends } from '../lib/friends'
import { tracks } from '../lib/extras'
import { tr } from '../lib/words'
import { Token } from './tokens'

const Key = ({ children }: { children: string }) => <kbd aria-hidden>{children}</kbd>
const Line = ({ id, at, go, art, children, end }: { id: Tab; at: Tab; go: Go; art: ReactNode; children: string; end?: ReactNode }) => <li><button className="line" aria-current={at === id || at === 'habit' && id === 'habits' ? 'page' : undefined} onClick={() => go(id)}><i>{art}</i><span>{children}</span>{end}</button></li>

const PAGES: [Tab, string, string][] = [['home', 'sun', tr('Today')], ['habits', 'tab-habits', tr('Your habits')], ['food', 'food', tr('Food@diary')], ['body', 'gym', tr('Body')], ['calendar', 'tab-today', tr('Calendar')], ['trends', 'star', tr('Trends')], ['chronicle', 'chronicle', tr('Chronicle')], ['friends', 'tab-friends', tr('Friends')]]

/** Food and Body are only there for who keeps track of them. */
const has = (s: State, id: Tab) => id === 'food' ? tracks(s, 'food') : id !== 'body' || tracks(s, 'weight') || tracks(s, 'workouts')

/** Every feature of the game, in the order of the camp. What is still locked stands in its place and says on a click what opens it. */
function GameLines({ s, at, go }: { s: State; at: Tab; go: Go }) {
  const { g, v, now, daily } = useToday(s, true), far = farOff(g, v)
  const line = (f: (typeof FEATURES)[number]) => {
    const x = noteOf(f, g, v, now, { daily: daily.length > 0, packs: false }), name = f.door ?? f.name
    if (x.shut) return <li key={f.id}><Locked v={v} name={name} wave={opening(f)} what={f.what} brings={f.brings} className="line shut"><i>{face(f, v)}</i><span>{name}</span><small>{tr('Wave {n}', { n: opening(f) })}</small></Locked></li>
    return <Line key={f.id} id={f.id as Tab} at={homeOf(at) as Tab} go={go} art={face(f, v)} end={x.badge ? <em className={x.ready ? 'gold' : ''}>{x.badge}</em> : x.ready && <i className="ping" role="img" aria-label={tr('Something is ready')} />}>{name}</Line>
  }
  return <>{([['upgrade', tr('Upgrade')], ['explore', tr('Explore')]] as const).map(([k, name]) => <section key={k}><h3>{name}</h3><ul>{FEATURES.filter(f => f.group === k && !f.in && !far.includes(f.id)).map(line)}</ul></section>)}</>
}

/** The way around on a desktop: both sides of the app at the top, and every page of the one that is open under it, so nothing is more than a click away. */
export function Side({ s, at, game, go }: { s: State; at: Tab; game: boolean; go: Go }) {
  const news = useFriends().asking.length
  return <nav className="deskbar" aria-label={tr('Main')}><img className="brand" src="./logo.png" alt="Streakbound" />
    <div className="both">
      <button className="side" aria-current={!game ? 'page' : undefined} aria-keyshortcuts="h" onClick={() => go('home')}><Token name="tab-habits" />{tr('Habits')}<Key>H</Key></button>
      <button className="side" aria-current={game ? 'page' : undefined} aria-keyshortcuts="g" onClick={() => go('hero')}><Token name="tab-hero" />{tr('Game')}<Key>G</Key><Safe quiet><GameDot s={s} /></Safe></button></div>
    <div className="lines">{game ? <Safe quiet><GameLines s={s} at={at} go={go} /></Safe>
      : <ul>{PAGES.filter(([id]) => id === at || has(s, id)).map(([id, art, name]) => <Line key={id} id={id} at={at} go={go} art={<Token name={art} />} end={id === 'friends' && news > 0 && <em className="gold">{news}</em>}>{name}</Line>)}</ul>}</div>
    <footer><ul>{shown('store') && <Line id="store" at={at} go={go} art={<Token name="tab-store" />}>{tr('Store@shop')}</Line>}<Line id="settings" at={at} go={go} art={<Token name="tab-settings" />}>{tr('Settings')}</Line></ul></footer></nav>
}
