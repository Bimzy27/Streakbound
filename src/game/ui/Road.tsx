import { Gives, Hint } from '../../components/Hint'
import { HabitIcon } from '../../components/ui'
import type { ReactNode } from 'react'
import { lapIn } from '../rules/laps'
import { VOW } from '../rules/chapters'
import { TRACK } from '../rules/drills'
import { REALMS } from '../rules/items'
import { TRADES } from '../rules/trades'
import { STANCE, weakAt } from '../rules/stances'
import { TUNING } from '../rules/tuning'
import type { View } from '../rules/types'
import { Bar, Chest, Count, ItemIcon, RealmArt } from './bits'
import { face } from './Camp'
import { FEATURES } from './Features'
import { Days, Rule } from './Journey'
import { Weak } from './Stances'
import { num, short, tr, tx } from '../../lib/words'

const FOES = import.meta.glob<string>('../../assets/pieces/boss*-[45].webp', { eager: true, import: 'default', query: '?url' }), W = TUNING.wave
export const foe = (realm: number, strikes?: boolean) => FOES[`../../assets/pieces/boss${realm}-${strikes ? 5 : 4}.webp`]
/** What a wave is weak to, or everybody on some days (days.ts). */
const weakOn = (v: View, wave: number) => v.weak ?? weakAt(wave)
/** The face of a realm's boss, cut close. */
export const Face = ({ realm, on, gone }: { realm: number; on?: boolean; gone?: boolean }) => <span className={'bossface' + (on ? ' on' : gone ? ' gone' : '')}><img src={foe(realm)} alt="" />{gone && <i />}</span>
/** Power as short as it can be while two that are close can still be told apart. */
const near = (n: number) => short(n, 4)

/** The picture of what a wave opens: the one of its tile, or its own where it has none. */
const pictured = ({ id, drill }: View['ahead'][number], v: View) => { const f = drill ? undefined : FEATURES.find(f => f.opens === id && f.id === id); return f ? face(f, v) : <ItemIcon id={drill ? TRACK[id].icon : TRADES.find(t => t.id === id)?.icon ?? VOW[id]?.icon ?? 'ascension'} size={34} /> }
/** The five times a boss is met before its chest, and everything that lies behind it: each feature, each lesson of the trainer, the nearest first. */
function Ahead({ v }: { v: View }) {
  const start = Math.floor((v.wave - 1) / W.perFall) * W.perFall, next = Math.ceil(v.wave / W.perBoss) * W.perBoss, realm = W.perFall * W.fallsPerRealm, lands = Math.floor((v.wave - 1) / realm) + 1, { twist } = lapIn(v)
  const signs: { at: number; name: string; art: ReactNode }[] = [{ at: start + W.perFall, name: tr('Boss chest'), art: <Chest grade="boss" size={34} /> }, { at: lands * realm + 1, name: tr('Next realm'), art: <RealmArt i={lands % REALMS.length} /> },
    ...v.ahead.map(x => ({ at: x.wave, name: x.drill ? tr('Trainer: {what}', { what: x.name }) : x.name, art: pictured(x, v) }))].sort((a, b) => a.at - b.at)
  return <><ul className="weak"><Weak to={weakOn(v, v.at.wave)}>{tr('Weakness of this wave')}</Weak>{!v.boss && <Weak to={weakOn(v, next)}>{tr('Weakness of {foe}', { foe: v.foe })}</Weak>}</ul>{twist && <Rule is={twist} />}<Days v={v} /><ol className="meets">{Array.from({ length: W.perFall / W.perBoss }, (_, i) => { const at = start + (i + 1) * W.perBoss, last = at === start + W.perFall
    return <li key={at} aria-current={at === next || undefined}>{last ? <Chest grade="boss" size={44} /> : <Face realm={v.realm} on={at === next} gone={at < next} />}<b>{num(at)}</b><span className="sr">{last ? tr('Boss chest') : at < next ? tr('Beaten') : at === next ? tr('Next') : tr('Comes back')}</span></li> })}</ol>
    <section className="tocome"><h4>{tr('Still to come')}</h4><ul tabIndex={0} aria-label={tr('Still to come')}>{signs.map(x => <li key={x.name}><span className="shows">{x.art}</span><b>{x.name}</b><span>{tr('Wave {n}', { n: x.at })}</span></li>)}</ul></section></>
}
/** Where he is on the way to the next boss, and how he stands against it. */
export function Road({ v }: { v: View }) {
  const step = (v.at.wave - 1) % W.perBoss, next = Math.ceil(v.wave / W.perBoss) * W.perBoss
  return <>
    <Hint className="road" say={`${tr('Wave {n}, boss at wave {boss}', { n: v.at.wave, boss: next })}. ${tr('Weakness of this wave')}: ${STANCE[weakOn(v, v.at.wave)].name}`} title={v.foe} tip={<Ahead v={v} />}>
      <b>{tx('Wave {n}', { n: <Count key="n" to={v.at.wave} /> })}</b>
      <ItemIcon id={`stance-${weakOn(v, v.at.wave)}`} size={26} />
      {!v.duel && <span className="links" aria-hidden>{Array.from({ length: W.perBoss - 1 }, (_, i) => <i key={i} className={i < step ? 'on' : i === step ? 'on now' : ''} />)}</span>}
      {!v.duel && <Face realm={v.realm} on={v.boss} />}
    </Hint>
    {v.duel && <div className="duel">
      <div><Bar kind="life" value={v.duel.you} max={1} label={tr('Your health')} /></div>
      <div><Bar kind="boss" value={v.duel.foe} max={1} label={tr('Strength left in {foe}', { foe: v.foe })} /><span><b>{v.foe}</b> <small>{near(v.must)}</small></span></div>
    </div>}
    {v.down && <Hint className="odds" say={tr('Your power {n}, {foe} needs {m}', { n: near(v.power), foe: v.foe, m: near(v.must) })} title={tr('To beat {foe}', { foe: v.foe })} tip={<Gives list={[{ art: <HabitIcon name="tab-habits" size={46} />, big: tr('Finish habits'), small: tr('Each one wounds the boss, and the wound stays') }, { art: <ItemIcon id="runeblade" size={46} />, big: tr('Grow stronger'), small: tr('Gear, trainer and talents raise your power') }]} />}>
      <span><span>{tr('You')} <b>{near(v.power)}</b></span><span>{v.foe} <b>{near(v.must)}</b></span><i className="q" aria-hidden>?</i></span>
      <Bar kind="xp" value={Math.min(v.power, v.must)} max={v.must} label={tr('Power')} />
    </Hint>}
  </>
}
