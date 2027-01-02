import type { Game, View } from './types'
import { TUNING as T } from './tuning'
import { num, pct, tr } from '../../lib/words'

/**
 * The laps, asked for by the owner on 2 Jan 2027. After the seventh realm the seven begin again, and each round through them is fought by a law of its own, under another sky.
 *   a law     for the whole lap, and only about which weapon is called for. It changes what the fight looks like, never how hard it is.
 *   a twist   for each realm in it. Every one gives something, and the one that asks for more as well pays for it.
 * The first lap has neither. All of it follows from the wave alone, so nothing is saved and no two devices can disagree. What a twist does to habits is read at the moment they come in.
 */
const W = T.wave, L = T.laps, REALM = W.perFall * W.fallsPerRealm
export const LANDS = 7, LAP = REALM * LANDS
/** 0 for the first time through the realms. */
export const lapAt = (wave: number) => Math.floor((wave - 1) / LAP)
const landAt = (wave: number) => Math.floor((wave - 1) / REALM) % LANDS
export type LawId = 'night' | 'red' | 'ghost'
export interface Law { id: LawId; name: string; says: string; icon: string }
export const LAWS: Law[] = [
  { id: 'night', name: tr('Night'), says: tr('Every boss is weak to another weapon than before.'), icon: 'moon-night' },
  { id: 'red', name: tr('Red Moon'), says: tr('In each realm, all enemies except bosses are weak to the same weapon.'), icon: 'moon-red' },
  { id: 'ghost', name: tr('Ghost Light'), says: tr('Enemies change their weakness with every wave.'), icon: 'moon-ghost' }
]
/** The law of a lap. After the last one they come round again, in other realms with other twists. */
export const lawOf = (lap: number): Law | null => lap > 0 ? LAWS[(lap - 1) % LAWS.length] : null
/** Which sky hangs over the realms: 0 for the one of the first lap (VEILS in ../art/realms.js). */
export const veilOf = (lap: number) => lap > 0 ? (lap - 1) % LAWS.length + 1 : 0
export const lapName = (lap: number) => tr('Lap {n}: {name}', { n: num(lap + 1), name: lawOf(lap)?.name ?? '' })

export type TwistId = 'hoard' | 'sweep' | 'giants' | 'spoils' | 'wounds' | 'goods' | 'push'
export interface Twist { id: TwistId; says: string; icon: string }
/** In the order of the realms they belong to on the second lap. */
export const TWISTS: Twist[] = [
  { id: 'hoard', says: tr('Every fifth wave pays {n} times the gold.', { n: L.hoard }), icon: 'relic-coin' },
  { id: 'sweep', says: tr('The first three waves after every boss fall at once.'), icon: 'skill-road' },
  { id: 'giants', says: tr('Bosses are tougher, and pay {n} times the gold.', { n: L.bounty }), icon: 'relic-tooth' },
  { id: 'spoils', says: tr('Your habits bring twice the spoils.'), icon: 'layer-hunt' },
  { id: 'wounds', says: tr('Your habits wound bosses twice as deep.'), icon: 'relic-horn' },
  { id: 'goods', says: tr('Your habits bring twice the ore, timber and fish.'), icon: 'mat-ore' },
  { id: 'push', says: tr('Your habits push you {p} further.', { p: pct(L.push) }), icon: 'relic-glass' }
]
/** What is different in a realm on a lap. It moves on with every lap, so no realm feels the same twice. */
export const twistOf = (lap: number, realm: number): Twist | null => lap > 0 ? TWISTS[(realm + (lap - 1) * 2) % TWISTS.length] : null
export const twistAt = (wave: number) => twistOf(lapAt(wave), landAt(wave))
export const hasTwist = (wave: number, id: TwistId) => wave > LAP && twistAt(wave)!.id === id

/** Which of the three stances a wave asks for, when the law of its lap says so. was: what it would be on the first lap. Null where nothing changes. */
export function turned(wave: number, was: number): number {
  const lap = lapAt(wave); if (!lap) return was
  if (wave % W.perBoss === 0) return (was + lap) % 3 // on every law, so that a boss one has beaten is never quite the same
  const law = lawOf(lap)!.id; return law === 'red' ? (landAt(wave) + lap) % 3 : law === 'ghost' ? (wave + Math.floor(wave / W.perBoss)) % 3 : was
}
/** The lap he is in, and what is different where he stands. */
export const lapIn = (v: Pick<View, 'lap' | 'realm'>) => ({ law: lawOf(v.lap), twist: twistOf(v.lap, v.realm) })

// ---- a word when a lap begins (unlocks.ts). Three of them, and after that they are known.
export const LAPS = LAWS.map((_, i) => `lap-${i + 1}`)
export const lapWave = (id: string) => +id.slice(4) * LAP + 1
export const isLap = (id: string) => id.startsWith('lap-')
export const lapSeen = (g: Pick<Game, 'run' | 'tops'>, id: string) => Math.max(g.run.wave, ...g.tops) >= lapWave(id)
