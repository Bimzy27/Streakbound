import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { held, poses, type StanceId } from '../rules/stances'
import type { Game, Look } from '../rules/types'
import { rankOf } from '../rules/gear'
import { QUALITY } from '../rules/stats'
import { burst, flash, isStill, party, punch } from '../../components/juice'
import { BOX, closed, type Grade } from './chest'
import { type Art, useArt } from './useGame'
import { short, spell, tr, tx } from '../../lib/words'
import { sfx } from '../../lib/sound'
import { touch } from '../../lib/touch'
import { fault } from '../../lib/faults'

/** Keeps a fault in the game from ever getting in the way of the habits around it. */
export class Safe extends Component<{ children: ReactNode; quiet?: boolean; onBad?: () => void }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch(e: unknown) { fault('game', e); this.props.onBad?.() }
  render() { return this.state.bad ? this.props.quiet ? null : <p className="callout">{tr('The game hit a problem and stepped aside. Your habits are safe and still count. Open the app again to bring it back.')}</p> : this.props.children }
}
/** Text and colour for each quality. The word always comes with the colour. */
export const RARITY = QUALITY
const cache = new Map<string, Promise<HTMLCanvasElement>>()
export function ItemIcon({ id, size = 64, hidden }: { id: string; size?: number; hidden?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), art = useArt()
  useEffect(() => {
    const c = ref.current; if (!c || !art) return
    const n = Math.round(size * Math.min(3, devicePixelRatio || 1)), k = `${id}/${n}`; c.width = c.height = n
    let p = cache.get(k), over = false; if (!p) { const own = document.createElement('canvas'); own.width = own.height = n; p = art.drawItem(own, id).then(() => own); p.catch(() => cache.delete(k)); cache.set(k, p) }
    p.then(p => { if (!over) c.getContext('2d')!.drawImage(p, 0, 0) }, () => {}); return () => { over = true }
  }, [id, size, art])
  return <canvas ref={ref} className={'item' + (hidden ? ' shade' : '')} style={{ width: size, height: size }} aria-hidden />
}
/** The hero standing, breathing, cape moving. He fills the picture whatever his size: only in the fight somebody small is small.
    stance: which of his weapons he holds, or else the finest. part: a part of him from close by, see stand() in art/index.js. floor: how far down he stands. */
export function Portrait({ worn: all, stance, race, realm, tier, part, floor, beside, motion, label, className, cheer = 0 }: { worn: Look; stance?: StanceId; race?: string; realm: number; tier: number; part?: [number, number, number]; floor?: number; beside?: boolean; motion: boolean; label: string; className?: string; cheer?: number }) {
  const worn = held(all, stance ?? poses(all)), ref = useRef<HTMLCanvasElement>(null), art = useArt(), joy = useRef(false), had = useRef(cheer)
  // A change of cheer is a reason to celebrate. The figure may be rebuilt by the same change, so the wish waits for it.
  if (had.current !== cheer) { had.current = cheer; joy.current = true }
  useEffect(() => {
    const c = ref.current; if (!c || !art) return
    let over = false; const still = !motion || matchMedia('(prefers-reduced-motion: reduce)').matches; let f: ReturnType<Art['stand']> | null = null, id = 0, last = 0, busy = 0, seen = true
    // A sheet has no size until it has opened, so wait for one.
    const size = new ResizeObserver(() => { if (over) return; const d = Math.min(3, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (!w || !h || (f && c.width === w && c.height === h)) return; c.width = w; c.height = h; f?.dispose(); f = art.stand(c, { worn, race, realm, tier, part, floor, beside }) }); art.dress(race, worn).then(() => { if (!over) size.observe(c) }, e => console.warn(e))
    if (still) return () => { over = true; size.disconnect(); f?.dispose() }
    const sight = new IntersectionObserver(l => { seen = l[l.length - 1].isIntersecting }); sight.observe(c)
    const tick = (t: number) => { id = requestAnimationFrame(tick); if (!f || t - last < (busy > 0 ? 16 : 45) || document.hidden || !seen) return; if (joy.current) { joy.current = false; f.cheer(); busy = 1.6 } busy -= (t - last) / 1000; f.idle(Math.min(.08, (t - last) / 1000)); last = t; f.draw() }
    id = requestAnimationFrame(tick); return () => { over = true; cancelAnimationFrame(id); size.disconnect(); sight.disconnect(); f?.dispose() }
  }, [art, JSON.stringify(worn), race, realm, tier, motion, part?.join(), floor, beside])
  return <canvas ref={ref} className={className} role="img" aria-label={label} />
}
const STILLS = import.meta.glob<string>('../../assets/realms/*.webp', { eager: true, import: 'default', query: '?url' })
/** The still picture of a realm, made from its scenery with `npm run art -- realms --save all`. */
export const realmStill = (realm: number) => STILLS[`../../assets/realms/${realm}.webp`]
export function RealmArt({ i, veil = 0 }: { i: number; veil?: number }) { return <img className={'realm-art' + (veil ? ' veil-' + veil : '')} src={realmStill(i)} alt="" /> }
const PLACES = import.meta.glob<string>('../../assets/places/*.webp', { eager: true, import: 'default', query: '?url' })
/** Where he fishes in a realm, and what the mine is made of there: four blocks side by side. */
export const waterOf = (realm: number) => PLACES[`../../assets/places/water-${realm}.webp`]
export const rockOf = (realm: number) => PLACES[`../../assets/places/rock-${realm}.webp`]
export const tint = (art: Art | null, realm: number) => { const p = art?.palette[realm] ?? { dark: '#0c2423', panel: '#1a4740', rim: '#f4ffb4', hot: '#a4ee6c' }; return { '--g-dark': p.dark, '--g-panel': p.panel, '--g-rim': p.rim, '--g-hot': p.hot } as React.CSSProperties }

/** A chest, closed. The big one that opens is played by trove.ts. */
export const Chest = ({ grade, size = 40 }: { grade: Grade; size?: number }) => <img className="chest" src={closed(grade)} width={size} height={size * BOX.h / BOX.w} alt="" aria-hidden draggable={false} />
/** Something painted as a plain picture, for what has to be there before the art engine is. */
const PLAIN = import.meta.glob<string>('../../assets/items/{coin,gem,float,soil,seal-*}.webp', { eager: true, import: 'default', query: '?url' })
export const plain = (id: string) => PLAIN[`../../assets/items/${id}.webp`]
export const Plain = ({ id, size, className = '' }: { id: string; size: number; className?: string }) => <img className={className} src={plain(id)} width={size} height={size} alt="" aria-hidden draggable={false} />
/** Large coins and gems are painted. Beside a number they are so small that a painting would only be a blur, so there they stay drawn. */
const LARGE = 30
export const Coin = ({ size = 16 }: { size?: number }) => size >= LARGE ? <Plain className="coin" id="coin" size={size} /> : <svg className="coin" width={size} height={size} viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10.500" fill="#f2a81d" stroke="#6b3d08" strokeWidth="2" /><circle cx="11.400" cy="11.200" r="7.600" fill="#ffd34d" /><path d="M12 6.500l1.600 3.500 3.800.400-2.800 2.600.800 3.800-3.400-1.900-3.400 1.900.800-3.800L6.600 10.400l3.800-.400z" fill="#f2a81d" /><path d="M6 8a7 7 0 0 1 4-3.200" stroke="#fff6cf" strokeWidth="1.800" strokeLinecap="round" fill="none" /></svg>
export const Gem = ({ size = 16 }: { size?: number }) => size >= LARGE ? <Plain className="coin" id="gem" size={size} /> : <svg className="coin" width={size} height={size} viewBox="0 0 24 24" aria-hidden><path d="M6.500 3h11L23 9.500 12 22 1 9.500z" fill="#d61f56" stroke="#3d0620" strokeWidth="2" strokeLinejoin="round" /><path d="M2.500 9.500H8L12 20z" fill="#8a0f3e" /><path d="M7 4.200h10l-1 5.300H8z" fill="#ff5c86" /><path d="M17 4.200l4.500 5.300H16z" fill="#ffb3c6" /></svg>
/** The fill slides in from the left, so its round tip keeps its shape. It flashes when a bar is filled or starts over. */
export function Bar({ value, max, label, kind }: { value: number; max: number; label: string; kind: 'xp' | 'boss' | 'wave' | 'life' }) {
  const ref = useRef<HTMLDivElement>(null), at = max ? Math.min(1, Math.max(0, value / max)) : 0, was = useRef(at)
  useEffect(() => { const up = kind === 'boss' || kind === 'life' ? was.current > .02 && at > was.current + .3 : (at >= 1 && was.current < 1) || (at < was.current - .15 && was.current > .3); if (up) { flash(ref.current); if (kind === 'xp') burst(ref.current, { n: 9, reach: 34, size: 11, ms: 600 }) } was.current = at }, [at, kind])
  return <div ref={ref} className={'gbar ' + kind} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={+value.toFixed(3)}><i style={{ transform: `translateX(${(at - 1) * 100}%)` }} /></div>
}
/** The highest title his outfits have earned him, and how far the next title is. A new title is a moment of its own. */
export function Rank({ worn, title }: Pick<Game, 'worn' | 'title'>) {
  const ref = useRef<HTMLDivElement>(null), r = rankOf(worn, title), was = useRef(r.n)
  useEffect(() => { if (r.n > was.current) { punch(ref.current, 1.2, 520); flash(ref.current, 900); party(ref.current) } was.current = r.n }, [r.n])
  return <div ref={ref} className="rank"><b>{r.name}</b>{r.to && <><Bar value={Math.round(r.next * 100)} max={100} label={tr('Gear on the way to {rank}', { rank: r.to })} kind="xp" /><small>{r.to}</small></>}</div>
}
export const PixelButton = ({ children, onClick, main, disabled, label, spark }: { children: ReactNode; onClick: () => void; main?: boolean; disabled?: boolean; label?: string; spark?: boolean }) => <button aria-label={label} className={'pbtn' + (main ? ' main' : '')} onClick={e => { punch(e.currentTarget); if (spark) { sfx('forge'); touch('tick'); burst(e.currentTarget, { n: 14, reach: 62 }) } onClick() }} disabled={disabled}>{children}</button>

/** A number that runs up to its new value, so a jump is seen. With bump it also hops when it jumps by a good deal, and climbs calmly while it only trickles in:
 *  gold comes in with every kill, and every step lays out the page again. show: how to write it. */
export function Count({ to, from, bump, show }: { to: number; from?: number; bump?: boolean; show?: (n: number) => string }) {
  const [n, setN] = useState(() => from !== undefined && !isStill() ? from : to), ref = useRef<HTMLElement>(null), was = useRef(to), goal = useRef({ to, at: 0 }), slow = useRef(false)
  if (goal.current.to !== to) { const by = to - goal.current.to, now = performance.now(); slow.current = !!bump && by <= to * (now - goal.current.at < 3000 ? .2 : .015); goal.current = { to, at: now } }
  useEffect(() => { const by = to - was.current; was.current = to; if (bump && !slow.current && by >= 5 && by > to * .015) { punch(ref.current, 1.32, 460); flash(ref.current) } }, [to, bump])
  useEffect(() => { if (n === to) return; if (to < n || isStill()) return setN(to); const h = setTimeout(() => setN(Math.min(to, n + Math.max(1, Math.ceil((to - n) / (slow.current ? 3 : 7))))), slow.current ? 260 : 45); return () => clearTimeout(h) }, [n, to])
  return <em ref={ref} className="count">{show ? show(n) : short(n, 4)}</em>
}
/** Shows what a choice was worth, wherever on the page it was made: "+217 power" rising over the new total. */
export function PowerPop({ power, hidden, inside }: { power: number; hidden?: boolean; inside?: boolean }) {
  const was = useRef(power), [pop, setPop] = useState<{ by: number; id: number } | null>(null)
  useEffect(() => { const by = power - was.current; was.current = power; if (by > 0) setPop(p => ({ by: by + (p?.by ?? 0), id: Date.now() })) }, [power])
  useEffect(() => { if (!pop) return; const h = setTimeout(() => setPop(null), 1500); return () => clearTimeout(h) }, [pop])
  return pop && !hidden ? <div className={inside ? 'powerpop inside' : 'powerpop'} key={pop.id} aria-hidden><b>+{short(pop.by)}</b><span>{tx('Power {n}', { n: <Count key="n" to={power} from={power - pop.by} /> })}</span></div> : null
}
export const span = (secs: number) => { const m = Math.round(secs / 60), h = Math.floor(m / 60); return secs < 90 ? tr('{n} s', { n: Math.max(1, Math.round(secs)) }) : m < 90 ? tr('{n} min', { n: m }) : h < 48 ? m % 60 ? tr('{h} h {m} min', { h, m: m % 60 }) : tr('{n} h', { n: h }) : spell(Math.round(h / 24), 'day') }
