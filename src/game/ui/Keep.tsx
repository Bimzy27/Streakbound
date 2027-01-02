import { useEffect, useMemo, useRef } from 'react'
import { Ask, Gives } from '../../components/Hint'
import { burst, party } from '../../components/juice'
import { BEACON, build, buildAll, builtOf, canAny, canBuild, fuel, hasFolk, nextOf, PARTS, partsOf, spareOf, toHelp, WORKS, type Work, type WorkId } from '../rules/keep'
import { TRADES, TRADE } from '../rules/trades'
import { inCoins } from '../rules/coin'
import type { Game, TradeId, View } from '../rules/types'
import { ItemIcon, PixelButton } from './bits'
import { Price } from './Trades'
import { play } from './useGame'
import { num, short, tr } from '../../lib/words'
import './keep.css'

const ART = import.meta.glob<string>('../../assets/keep/*.webp', { eager: true, import: 'default', query: '?url' }), file = (n: string) => ART[`../../assets/keep/${n}.webp`]
const WIDE = 960, HIGH = 672
/** What stands on the hill at each step: picture, middle, foot and width, in the painting's own pixels. A step adds one more, or puts up a bigger one. */
type Spot = [art: string, x: number, y: number, w: number]
const some = (art: string, l: [number, number, number][]) => (n: number): Spot[] => l.slice(0, n).map(([x, y, w]) => [art, x, y, w]), grows = (art: string, x: number, y: number, l: number[]) => (n: number): Spot[] => n ? [[art, x, y, l[Math.min(n, l.length) - 1]]] : []
const ON: Record<WorkId, (n: number) => Spot[]> = {
  keep: n => [[['keep-1', 'keep-2', 'keep-3'][Math.min(2, n)], 390, 280, [190, 214, 240][Math.min(2, n)]]],
  wall: some('wall', [[324, 322, 104], [690, 320, 104], [222, 322, 104], [792, 318, 104], [120, 318, 104]]), gate: grows('gate', 570, 326, [104, 132]), tower: some('tower', [[150, 262, 84], [640, 250, 84], [865, 272, 84], [250, 240, 74]]),
  mill: grows('mill', 800, 430, [98, 130]), smoke: grows('smoke', 800, 552, [108, 140]), statue: grows('statue', 330, 425, [58, 78]), tree: some('tree', [[185, 520, 118], [600, 535, 118], [70, 545, 118], [300, 520, 100], [690, 522, 96]]),
  lamp: some('lamp', [[395, 480, 48], [520, 545, 48], [455, 392, 44], [600, 425, 44], [300, 640, 52]]), beacon: grows('beacon', 770, 232, [64, 72, 80, 88])
}
/** The buildings from Woodcutting stand here too. */
const HALL: Record<string, Spot> = { hall: ['hall-hall', 105, 425, 120], shed: ['hall-shed', 232, 420, 104], bank: ['hall-bank', 680, 425, 96] }
const hallArt = import.meta.glob<string>('../../assets/items/hall-{hall,shed,bank}.webp', { eager: true, import: 'default', query: '?url' })
function Hill({ g }: { g: Game }) {
  const spots = [...[...WORKS, BEACON].flatMap(w => ON[w.id](builtOf(g, w.id)).map((s, i) => ({ k: `${w.id}-${i}-${s[0]}-${s[3]}`, s, url: file(s[0]) }))), ...Object.entries(HALL).filter(([id]) => g.halls[id]).map(([id, s]) => ({ k: id, s, url: hallArt[`../../assets/items/${s[0]}.webp`] }))].sort((a, b) => a.s[2] - b.s[2])
  const keys = spots.map(x => x.k).join(), was = useRef(keys), ref = useRef<HTMLDivElement>(null), before = useMemo(() => was.current.split(','), [keys])
  useEffect(() => { const n = spots.filter(x => !was.current.split(',').includes(x.k)); was.current = keys; for (const x of n.slice(0, 4)) burst(ref.current?.querySelector(`[data-k="${x.k}"]`) as HTMLElement | null, { n: 16, reach: 60 }); if (n.some(x => x.k.startsWith('keep'))) party(ref.current) }, [keys]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="hill" ref={ref} role="img" aria-label={tr('Your stronghold, {n} of {max} built', { n: partsOf(g), max: PARTS })} style={{ backgroundImage: `url(${file('hill')})` }}>
    {spots.map(({ k, s: [, x, y, w], url }) => <img key={k} data-k={k} className={before.includes(k) ? undefined : 'new'} src={url} alt="" draggable={false} style={{ left: `${x / WIDE * 100}%`, bottom: `${(1 - y / HIGH) * 100}%`, width: `${w / WIDE * 100}%` }} />)}</div>
}
const ICON = (w: Work, n: number) => w.id === 'keep' ? `keep-${Math.min(3, n + 1)}` : w.id
function Line({ g, v, w, has }: { g: Game; v: View; w: Work; has: Record<TradeId, number> }) {
  const n = builtOf(g, w.id), next = nextOf(g, w), gold = w.id === 'beacon' ? fuel(v.rate) : 0, goods = Object.entries(next ?? {}) as [TradeId, number][]
  return <li className={next ? '' : 'whole'}><div className="pick"><img src={file(ICON(w, n))} alt="" /><span><b>{w.name}</b>{w.costs.length ? <span className="built-of" role="img" aria-label={tr('{n} of {max}', { n, max: w.costs.length })}>{w.costs.map((_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</span> : <small>{n ? tr('Level {n}', { n }) : tr('Burns higher with every level')}</small>}</span></div>
    {next ? <PixelButton spark label={[tr('Build {what}', { what: w.name }), ...goods.map(([k, c]) => `${short(c)} ${TRADE[k].stuff}`), ...(gold ? [`${inCoins(gold)} ${tr('Gold')}`] : [])].join(', ')} disabled={!canBuild(g, w, v.rate, has)} onClick={() => play(x => build(x, w.id, v.rate))}><span className={'costs' + (gold ? ' four' : '')}>{goods.map(([k, c]) => <span key={k} className={has[k] < c ? 'short' : ''}><Price n={c} icon={TRADE[k].icon} /></span>)}{gold > 0 && <span className={g.gold < gold ? 'short' : ''}><Price n={gold} /></span>}</span></PixelButton> : <span className="wait">{tr('Finished@workshop')}</span>}</li>
}
/** The stronghold: the hill as it stands, what is spare, and what can be built from it (rules/keep.ts). */
export function Keep({ g, v }: { g: Game; v: View }) {
  const has = spareOf(g), open = WORKS.filter(w => nextOf(g, w)), done = WORKS.filter(w => !nextOf(g, w))
  return <div className="stronghold"><div className="keep-hill"><Hill g={g} />
      <div className="panel spare"><h2>{tr('To spare')}<Ask say={`${tr('To spare')}, ${tr('How it works')}`} title={tr('To spare')} tip={<Gives list={[{ art: <ItemIcon id="layer-trades" size={46} />, big: tr('What you do not need'), small: tr('goods for your next upgrades are kept for them') }, { art: <ItemIcon id="layer-keep" size={46} />, big: tr('Build with the rest'), small: tr('every piece stays on your hill for good') }]} />} /></h2>
        <ul>{TRADES.map(t => <li key={t.id} aria-label={`${num(has[t.id])} ${t.stuff}`}><ItemIcon id={t.icon} size={30} /><b>{short(has[t.id])}</b></li>)}</ul></div>
      {canAny(g) && <div className="prow"><PixelButton main spark onClick={() => play(buildAll)}>{tr('Build all I can')}</PixelButton></div>}</div>
    <div className="keep-list"><ul className="rows work-list">{[...open, BEACON, ...done].map(w => <Line key={w.id} g={g} v={v} w={w} has={has} />)}</ul>
      {hasFolk(g) && <label className="check panel"><input type="checkbox" checked={!!g.keep?.help} onChange={() => play(toHelp)} /><span>{tr('Let your people work')}<small>{tr('They mine, cut wood and fish for you every day')}</small></span></label>}</div></div>
}
