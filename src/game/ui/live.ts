import { loadArt, type Art } from './useGame'
import { note, tally } from '../../lib/freezes'
import type { Procs } from '../rules/procs'
import type { Sheet } from '../rules/stats'
import type { StanceId } from '../rules/stances'
import type { Kind, Slot } from '../rules/types'
import type { Wound } from './link'
import { spoken } from '../../lib/words'
import { labelled } from '../../lib/lab'
import { fought } from '../../lib/sound'
import { fault } from '../../lib/faults'

/** One of the three stances: what he wears and holds in it, how strong that is, and the spells its weapons taught him. procs: what his talents set loose in it. */
export interface Arms { gear: Partial<Record<Slot, string>>; sheet: Sheet; spells: { id: string; name: string; stars: number; el?: string }[]; procs?: Procs; /** his signature move */ sign?: { id: string; name: string } }
export interface Look { realm: number; /** The sky of a later lap (rules/laps.ts). */ veil?: number; tier: number; might: number; moves: string[]; kits: Record<StanceId, Arms>; race?: string; skills?: { id: string; name: string }[]; /** How far the kinds that live here have come in the bestiary. */ ranks?: Record<string, number>; /** Great talents of the artifact weapon that show in the fight. */ boon?: string[]; pet?: { id: string; level: number } | null; /** In a duel: somebody like him in place of the boss. */ champ?: { race: string; gear: Partial<Record<Slot, string>> } }
/** top: how far down the readouts of the page reach, so that words in the picture stay below them. */
export interface Size { w: number; h: number; d: number; top?: number }
export type Wave = [wave: number, part: number, boss: boolean, lost?: boolean, weak?: StanceId, foe?: string, /** In the middle of a big push: bosses come and fall without the camera coming close. */ brisk?: boolean]
/** What they look like is in art/moments.js. */
export type Moment = ['cast', Kind, string, { first?: boolean; wound?: Wound }?] | ['wound', Wound] | ['worn'] | ['shout', string] | ['levelup', text: string, brings?: string] | ['surge', number] | ['fell', string]
/** begin: the damage of each blow, as it is shown, and whether it is the hardest. skip: straight to the end. bring: spoils that habits have earned, for the next ones to fall. */
export type Act = ['begin', { text: string; top: boolean }[]] | ['skip'] | ['calmly'] | ['signed'] | ['bring', { k: string; id: string; n: number; name: string }[]]
export interface Opening { look: Look; size: Size; wave: Wave; still: boolean; /** The fight at the end of a dungeon (art/duel.js), which waits for act('begin'). */ duel?: boolean }
/** What a screen can tell a running fight. It never answers, so it does not matter where it runs. */
export interface Live { look(l: Look): void; wave(...w: Wave): void; /** The coins he has now, and how many come in a second. fresh: he has seen them already, so no foe carries them. 'paid' is what the fight answers. */ gold(coins: number, rate: number, fresh: boolean): void; moment(...m: Moment): void; act(...a: Act): void; resize(s: Size): void; see(on: boolean): void; stop(): void }

let worker: Worker | null | undefined, count = 0
const heard = new Map<number, (m: { on?: boolean; error?: string; told?: string; text?: string; at?: number }) => void>()
/** What the fight says: what there is to hear, and how smoothly it runs. at: on the clock of the whole phone, because a thread has one of its own. */
const told = (what?: string, text = '', at = performance.timeOrigin + performance.now()) => what === 'heard' ? fought(text) : what === 'stuck' ? stuck() : what === 'tally' ? tally(text) : note(text, at - performance.timeOrigin)
const open = () => new Worker(new URL('../art/show-worker.js', import.meta.url), { type: 'module' })
let painter: Worker | undefined
/** A second thread draws the pictures for the fight. It comes once the first fight is on screen, so it never delays that. Without it the fight draws them itself, only less smoothly. */
function hire(give: (port: MessagePort) => void) {
  try { const { port1, port2 } = new MessageChannel(); painter = open(); painter.onerror = e => console.warn('No painter', e.message); painter.postMessage({ say: 'paint', port: port1 }, [port1]); give(port2) } catch { /* it draws for itself */ }
}
// Which WebView left the fight standing in its thread. With that one it starts on the page right away, and a newer one gets another chance.
const DEAF = labelled('streakbound-fight-here'), browser = /Chrome\/([\d.]+)/.exec(navigator.userAgent)?.[1] ?? navigator.userAgent
const wasDeaf = () => { try { return localStorage.getItem(DEAF) === browser } catch { return false } }
let fail: (error: string) => void = () => {}
/** The thread is no longer told when to draw. If the page still is, the fight goes on there. */
function stuck() {
  if (document.hidden || !worker) return; const late = setTimeout(() => cancelAnimationFrame(id), 300)
  const id = requestAnimationFrame(() => { clearTimeout(late); if (!worker) return; try { localStorage.setItem(DEAF, browser) } catch { /* it finds out again next time */ } fail('its thread was no longer told to draw') })
}
/** The fight's own thread. It stays for as long as the app is open, so what it has drawn before is still there. null: this browser cannot do it. */
function thread(): Worker | null {
  if (worker !== undefined) return worker
  try {
    if (wasDeaf()) { note('this WebView let the fight stand still before, so it runs on the page'); return worker = null }
    if (!('transferControlToOffscreen' in HTMLCanvasElement.prototype) || !new OffscreenCanvas(1, 1).getContext('2d')) return worker = null
    const w = worker = open(); fail = error => { if (worker !== w) return; worker = null; w.terminate(); painter?.terminate(); painter = undefined; for (const f of [...heard.values()]) f({ error }) }
    w.onmessage = e => { heard.get(e.data.id)?.(e.data); if (e.data.on && !painter) hire(port => w.postMessage({ say: 'hire', port }, [port])) }; w.onerror = e => fail(e.message || 'The thread could not start')
    return w
  } catch { return worker = null }
}
const verbs = ['look', 'wave', 'gold', 'moment', 'act', 'resize', 'see'] as const

/**
 * Starts a fight inside this box and calls on() with its first picture. It runs beside the page where the browser allows it. If that ever fails,
 * it starts again on the page itself, and what it was told last still holds. hear: what it has to say and about what: 'duel' ('blow 3' or 'over'), 'paid' (how many coins he has once some have landed in the purse), 'scene' (the camera is 'near', on a 'wound', or back: ''), 'acting' (a habit strikes or waits to, or the camera is close, and '' when none of it is so) and 'wounded' (how many pieces the boss has left, as the blow lands).
 */
export function start(box: HTMLElement, o: Opening, on: () => void, hear?: (text: string, what: string) => void): Live {
  const say: typeof told = (what, text, at) => what === 'duel' || what === 'paid' || what === 'scene' || what === 'acting' || what === 'wounded' ? hear?.(text ?? '', what) : told(what, text, at)
  const id = ++count, now = { ...o }; let seen = true; let cv: HTMLCanvasElement, old: HTMLCanvasElement | undefined, tell: (say: string, a: unknown[]) => void = () => {}, over = false
  const canvas = () => { old = cv; if (old) old.style.cssText = 'position: absolute; inset: 0' /* its last picture stays until the new one is there */; cv = document.createElement('canvas'); box.append(cv) }, shown = () => { if (!over) { cv.dataset.on = ''; if (old) setTimeout(() => old?.remove(), 300); on() } }
  const here = () => { canvas(); loadArt().then((art: Art) => { if (over) return; const show = new art.Show(cv, { ...now, started: shown, told: say }) as unknown as Record<string, (...a: unknown[]) => void>; tell = (say, a) => show[say](...a); if (!seen) tell('see', [false]); if (!now.still && !painter) hire(port => art.REEL.hire(port)) }).catch(e => { console.warn('The fight could not start', e); fault('fight', e) }) }
  // With less motion the fight is one still picture, and some Android WebViews now and then show only a patch of one that comes from another thread. It costs next to nothing, so the page draws it.
  const w = o.still ? null : thread()
  if (w) {
    canvas(); const off = cv!.transferControlToOffscreen()
    heard.set(id, m => { if (m.told) return say(m.told, m.text, m.at); if (m.on) { note('fight started'); shown() } if (m.error && !over) { console.warn('The fight moves to the page', m.error); say('scene', ''); say('acting', ''); note('fight moved to the page: ' + m.error.slice(0, 200)); fault('fight', { name: 'FightMoved', message: m.error, stack: m.error }); heard.delete(id); here() } })
    tell = (say, a) => w.postMessage({ id, say, a }); w.postMessage({ id, say: 'start', a: [o], cv: off, words: spoken() }, [off])
  } else here()
  const live = Object.fromEntries(verbs.map(v => [v, (...a: unknown[]) => { if (v === 'look') now.look = a[0] as Look; if (v === 'wave') now.wave = a as Wave; if (v === 'resize') now.size = a[0] as Size; if (v === 'see') seen = a[0] as boolean; tell(v, a) }]))
  return { ...live, stop: () => { over = true; heard.delete(id); tell('stop', []); cv.remove(); old?.remove() } } as Live
}
