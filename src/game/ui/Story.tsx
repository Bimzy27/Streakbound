import { useEffect, useRef, useState } from 'react'
import type { State } from '../../lib/types'
import type { Tab } from '../../App'
import { isCalm } from '../../lib/extras'
import { askTurn } from '../../lib/turn'
import { onBack } from '../../components/ui'
import { REALMS } from '../rules/items'
import { raceOf } from '../rules/races'
import { BEGINS, freed, lineOf, storyOf, swears, tellStory } from '../rules/story'
import type { Game } from '../rules/types'
import { lookOf } from '../rules/wardrobe'
import { PixelButton, Portrait, realmStill } from './bits'
import { calm, remember } from './news'
import { foe } from './Road'
import { useToday } from './useGame'
import { tr } from '../../lib/words'
import './story.css'

const ENEMY = REALMS.length - 1
/** One line of story at a time, on the page Game and, once the last boss of a realm has fallen, on Today as well. Never in the calm view. */
export function Story({ s, at }: { s: State; at: Tab }) {
  const { g, v } = useToday(s), next = storyOf(g, v.best), [now, setNow] = useState<number | null | undefined>(undefined), wants = !calm() && !!next && now === undefined && (at === 'hero' || at === 'home' && next.realm !== null && !isCalm(s))
  useEffect(() => { if (wants) return askTurn('story', () => { setNow(next!.realm); remember(x => tellStory(x, next!.ids)) }, 1400, '.card-note') }, [wants, next?.ids.join()])
  return now === undefined ? null : <Told realm={now} g={g} tier={v.tier} onClose={() => setNow(undefined)} />
}
function Told({ realm, g, tier, onClose }: { realm: number | null; g: Game; tier: number; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), close = useRef(onClose), born = useRef(performance.now()), side = raceOf(g.race).side; close.current = onClose
  useEffect(() => { const d = box.current!; d.showModal(); const off = onBack(() => close.current()); return () => { off(); d.close() } }, [])
  const name = realm === null ? REALMS[ENEMY].name : REALMS[realm].bosses[2]
  return <dialog ref={box} className="game delve is-choose story" aria-label={name} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (!(e.target as Element).closest('button') && performance.now() - born.current > 500) onClose() }}>
    <img className="far" src={realmStill(realm ?? ENEMY)} alt="" />
    <div className="in">{realm === null ? <Portrait className="big-hero dark" worn={lookOf(g)} race={g.race} realm={ENEMY} tier={tier} motion={false} label={REALMS[ENEMY].name} /> : <><blockquote>{lineOf(side, realm)}</blockquote><img className="speaks" src={foe(realm)} alt="" /></>}
      <h2>{name}</h2>{realm === null ? <><p>{BEGINS}</p><p className="vowed">{swears(side)}</p></> : <p className="vowed">{tr('{realm} has its light back', { realm: REALMS[realm].name })}</p>}
      <div className="prow"><PixelButton main onClick={onClose}>{tr('Carry on')}</PixelButton></div></div></dialog>
}
/** What the boss of a realm said, to read again on the page Journey. */
export const Said = ({ realm, best, race }: { realm: number; best: number; race?: string }) => freed(best).includes(realm) ? <blockquote className="said">{lineOf(raceOf(race).side, realm)}</blockquote> : null
