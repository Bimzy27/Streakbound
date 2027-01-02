import { today } from '../../lib/dates'
import { threeAhead } from '../rules/days'
import { REALMS } from '../rules/items'
import { lapName, lawOf, type Twist, twistOf, veilOf } from '../rules/laps'
import { TUNING } from '../rules/tuning'
import type { Game, View } from '../rules/types'
import { Bar, ItemIcon, RealmArt } from './bits'
import { Said } from './Story'
import { tr } from '../../lib/words'
import './journey.css'

const PER = TUNING.wave.perFall * TUNING.wave.fallsPerRealm
/** What a lap or a realm in it changes: its picture and one plain sentence. */
export const Rule = ({ is, name, when }: { is: Pick<Twist, 'icon' | 'says'>; name?: string; when?: string }) => <p className="rule"><ItemIcon id={is.icon} size={30} /><span>{name && <b>{name}</b>} {is.says} {when && <small>{when}</small>}</span></p>
/** How long the three days of a month still last, or how long until they begin. */
export const whenThree = (t: NonNullable<ReturnType<typeof threeAhead>>) => t.wait ? tr('Starts in {n} day|Starts in {n} days', { n: t.wait }) : tr('{n} day left|{n} days left', { n: t.left })
/** What the three days of a month change, while they last. soon: also while they are still to come. */
export function Days({ v, soon }: { v: View; soon?: boolean }) { const t = threeAhead({ run: { wave: v.best, part: 0 }, tops: [] }, today()); return t && (soon || !t.wait) ? <Rule is={t.three} name={t.three.name} when={whenThree(t)} /> : null }
/** The law of a lap, under its moon. */
function Law({ lap, wave }: { lap: number; wave?: number }) {
  const law = lawOf(lap)!
  return <section className={'law panel' + (wave ? ' later' : '')}><ItemIcon id={law.icon} size={72} /><div><h2>{lapName(lap)}</h2><p>{law.says}</p>{wave && <small>{tr('Wave {n}', { n: wave })}</small>}</div></section>
}
/** The seven realms, where he is among them, and what is different this time round (rules/laps.ts). */
export function Journey({ g, v }: { g: Game; v: View }) {
  const base = v.lap * PER * REALMS.length, next = Math.ceil(v.wave / TUNING.wave.perFall) * TUNING.wave.perFall, veil = veilOf(v.lap)
  return <>{v.lap > 0 && <Law lap={v.lap} />}{v.best > TUNING.wave.perFall && <section className="law panel three"><Days v={v} soon /></section>}
    <ol className="realms">{REALMS.map((r, i) => { const twist = twistOf(v.lap, i); return <li key={r.name} className={i < v.realm ? 'past' : i === v.realm ? 'here' : 'next'} aria-current={i === v.realm ? 'step' : undefined}>
      <RealmArt i={i} veil={veil} /><div><h3>{r.name}</h3>{i === v.realm ? <><Bar kind="wave" value={(v.wave - 1) % PER + v.part} max={PER} label={tr('Way through {realm}', { realm: r.name })} /><p>{tr('{foe}, wave {n}', { foe: v.foe, n: next })}</p></> : <p>{i < v.realm ? tr('Cleared') : tr('Wave {n}, {set} set', { n: base + i * PER + 1, set: r.set })}</p>}
        {twist && i >= v.realm && <Rule is={twist} />}<Said realm={i} best={v.best} race={g.race} /></div></li> })}</ol>
    <Law lap={v.lap + 1} wave={base + PER * REALMS.length + 1} /></>
}
