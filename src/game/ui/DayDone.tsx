import type { ReactNode } from 'react'
import { HabitIcon } from '../../components/ui'
import type { State } from '../../lib/types'
import { today } from '../../lib/dates'
import { pct, tr } from '../../lib/words'
import { brought } from '../rules/brought'
import type { DayBoss } from '../rules/dayboss'
import { Chest, ItemIcon } from './bits'
import { Tomorrow } from './DayBoss'
import type { Today } from './useGame'
import './feel.css'

/** The end of a day, under its habits, once nothing more can be done: what today brought, in one row, and who waits tomorrow. After a habit that did not work the boss only limps away, and that is said without blame. */
export function DayDone({ s, g, v, deeds, boss }: Pick<Today, 'g' | 'v' | 'deeds'> & { s: State; boss: DayBoss }) {
  const b = brought(g, today()), xp = deeds.reduce((a, d) => a + (d.done ? d.xp : 0), 0)
  const list: [string, ReactNode, string][] = [['xp', <HabitIcon name="star" size={34} />, tr('+{n} XP', { n: xp })], ['chest', <Chest grade="chest" size={36} />, tr('+{p} of a chest', { p: pct(b.chest / 100) })]]
  if (b.keys) list.push(['key', <ItemIcon id="key" size={34} />, tr('{n} key|{n} keys', { n: b.keys })]); if (b.steps) list.push(['step', <ItemIcon id="way" size={34} />, tr('{n} step|{n} steps', { n: b.steps })])
  if (b.strikes) list.push(['strike', <ItemIcon id="tool-mine" size={34} />, tr('{n} strike|{n} strikes', { n: b.strikes })]); if (b.bait) list.push(['bait', <ItemIcon id="bait" size={34} />, tr('{n} bait', { n: b.bait })])
  return <div className="care daydone" role="status"><h2>{tr('Done for today')}</h2>{boss.left > 0 && <p>{boss.left < boss.of ? tr('{foe} limps away wounded. Rest well.', { foe: boss.name }) : tr('{foe} waits for another day. Rest well.', { foe: boss.name })}</p>}{xp > 0 && <ul>{list.slice(0, 6).map(([id, art, says]) => <li key={id}>{art}<b>{says}</b></li>)}</ul>}<Tomorrow s={s} v={v} bare /></div>
}
