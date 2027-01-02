import type { ItemSlot, Look, Worn } from './types'
import { auraOf, paintingOf, stanceShown } from './artifact'
import { ITEM, RARITIES, REALMS } from './items'
import { turned } from './laps'
import { TUNING as T } from './tuning'
import { tr } from '../../lib/words'

/**
 * Three ways to fight, asked for by the owner in place of classes: melee, ranged and magic. The hero carries a weapon for each at once, in a slot of its own.
 * Every monster and boss is weak to one of them, and the hero takes up that weapon by himself. Nothing about it is chosen or saved: it follows from the wave.
 */
export type StanceId = 'melee' | 'ranged' | 'magic'
export type Arm = 'weapon' | 'ranged' | 'magic'
/** arm: the slot of its weapon. foes: who is weak to it (WEAK in ../art/figure.js). lean: which attributes count for more, always five in all, so no kind of habit is worth less than another. */
export interface Stance { id: StanceId; arm: Arm; name: string; arms: string; foes: string; lean: Record<'str' | 'agi' | 'sta' | 'int' | 'spi', number>; ap: number; sp: number }
export const STANCES: Stance[] = [
  { id: 'melee', arm: 'weapon', name: tr('Melee@stance'), arms: tr('Swords, axes, hammers and daggers'), foes: tr('Against beasts, raiders and bones'), lean: { str: 1.5, agi: .9, sta: 1.1, int: .6, spi: .9 }, ap: 1.2, sp: .5 },
  { id: 'ranged', arm: 'ranged', name: tr('Ranged@stance'), arms: tr('Bows and crossbows'), foes: tr('Against fliers, spiders and casters'), lean: { str: .8, agi: 1.5, sta: .9, int: .8, spi: 1 }, ap: 1.2, sp: .5 },
  { id: 'magic', arm: 'magic', name: tr('Magic@stance'), arms: tr('Staves and wands'), foes: tr('Against heavy armor, ghosts and elementals'), lean: { str: .6, agi: .75, sta: 1, int: 1.5, spi: 1.15 }, ap: .4, sp: 1.2 }
]
export const STANCE = Object.fromEntries(STANCES.map(s => [s.id, s])) as Record<StanceId, Stance>
export const ARMS: Arm[] = STANCES.map(s => s.arm)
export const isArm = (s: ItemSlot): s is Arm => (ARMS as string[]).includes(s)
/** One number for each stance, or the same one for all. */
export type By = number | Record<StanceId, number>
export const each = <X,>(f: (s: Stance) => X) => Object.fromEntries(STANCES.map(s => [s.id, f(s)])) as Record<StanceId, X>
export const mean = (m: Record<StanceId, number>) => STANCES.reduce((a, s) => a + m[s.id], 0) / STANCES.length

/**
 * What a wave is weak to. Waves come in threes that share a weakness, so he fights on with one weapon for a while, and the order turns with every boss.
 * A boss keeps its own weakness for as long as it comes back, and the three bosses of a realm have one each. On later laps the law of the lap turns it (laps.ts).
 */
export function weakAt(wave: number): StanceId {
  const n = T.wave.perBoss
  if (wave % n === 0) { const boss = Math.ceil(wave / T.wave.perFall) - 1; return STANCES[turned(wave, (Math.floor(boss / T.wave.fallsPerRealm) % REALMS.length + boss % T.wave.fallsPerRealm) % 3)].id }
  return STANCES[turned(wave, (Math.floor((wave % n - 1) / 3) + Math.floor(wave / n)) % 3)].id
}
export const by = (m: By, wave: number) => typeof m === 'number' ? m : m[weakAt(wave)]

/** The painting of the Oath Weapon he holds in a stance, if there is one: oa-blade-3. */
const sworn = (w: Look, i: number, form = '[1-3]') => { const m = w.oath?.match(new RegExp(`${['blade', 'bow', 'staff'][i]}-${form}`)); return m ? `oa-${m[0]}` : undefined }
/** The stance to show someone in who is not fighting: the one with the finest weapon. */
export const poses = (worn: Look): StanceId => stanceShown(worn) ?? STANCES.find((_, i) => sworn(worn, i, '3'))?.id ?? [...STANCES].sort((a, b) => fine(worn[b.arm]) - fine(worn[a.arm]))[0].id
const fine = (id?: string) => RARITIES.indexOf(ITEM[id ?? '']?.rarity)

/** What he has in his hands in one stance: its weapon as the weapon, and the other hand only if it is free. Everything that draws him gets this. */
export function held(worn: Look, s: StanceId): Worn & Pick<Look, 'as'> & { aura?: string } {
  const mighty = stanceShown(worn) === s ? paintingOf(worn) : undefined, { ranged: _r, magic: _m, off, oath: _o, artifact: _a, sigil: _s, plate: _p, frame: _f, ...rest } = worn, real = worn[STANCE[s].arm], weapon = mighty ?? sworn(worn, STANCES.indexOf(STANCE[s])) ?? real
  return { ...rest, ...(weapon ? { weapon } : { weapon: undefined }), ...(off && !mighty && !ITEM[real ?? '']?.two && { off }), ...(stanceShown(worn) === s && !mighty && { aura: auraOf(worn) }) }
}
