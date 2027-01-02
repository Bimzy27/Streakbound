import type { DateKey } from '../../lib/types'
import type { Unit } from '../../lib/streaks'
import type { Attr, Build, Sheet } from './stats'
import type { StanceId } from './stances'
import type { SpellView } from './spells'
import type { TradeView } from './trades'
import type { ArtView } from './artifact'
import type { PetId, PetView } from './pets'
import type { KitWorn } from './kits'

/**
 * How the game is put together, so that any one part can change without the others:
 *   signals.ts  habits, meals and steps    ->  Deed[]        the only file that knows about habits
 *   layers.ts   everything earned          ->  Stats, Mods   one entry per progression system. Add an entry to add a system.
 *   stats.ts    Stats + Mods               ->  Sheet, Power  attributes, chances to hit and dodge, and one number for all of it
 *   gear.ts     items worn and in the bag  ->  Stats         what an item is worth, sets, and what is better to wear
 *   trades.ts   time + habits          ->  goods, Mods   mining, woodcutting and fishing beside the fight, and what their goods are for
 *   mine.ts, grove.ts, water.ts  effort -> stones, totems, records   what is played in each profession, and what only it can give
 *   dungeon.ts  streak + effort     ->  runs, goods   doors that ask for a streak, and what a run does to the boss both sides race for
 *   pets.ts     deeds + effort ->  pets, treats  each found by one deed, each pushing along something that is there already. Never Power
 *   artifact.ts effort from the day he took it -> level, points  the last tier of weapon: lifts all three stances, and a tree of its own read through gift()
 *   spoils.ts   effort + the realm he is in -> spoils, ranks  what the enemies of a realm leave behind, and how much more each kind pays. Never Power
 *   purse.ts    gems, shields, pauses      ->  streaks       the store. Knows nothing about Power, and Power nothing about it
 *   weekly.ts   days + rewards     ->  sigils        a theme each week, won with habits, for the nameplate. Each win is one weekly level with a small bonus (weeklevel.ts)
 *   patron.ts   packs bought           ->  tiers         an optional thank you for supporting the app: small bonuses for what is there already. Never Power
 *   deeds.ts    how full the book is   ->  Mods          a bonus for good at each mark, and a seal beside the name
 *   wardrobe.ts items found        ->  Look, Mods    what is seen over the gear, which never changes Power, and a small bonus for good at each share of all items found
 *   stances.ts  wave -> stance    melee, ranged or magic: what a wave is weak to, and which of the three weapons is in his hands
 *   spells.ts   weapons found + effort ->  Mods          what each weapon teaches, raised with scrolls. Works in its own stance only
 *   tree.ts     feathers               ->  nodes         what feathers buy, and what each node changes elsewhere
 *   waves.ts    Power + time               ->  waves, gold   knows nothing about where Power came from
 *   game.ts     ties them together         ->  View, rewards and what the person can do
 *   ../ui       View                       ->  screens       never works out a rule itself
 *   ../art      item ids and casts         ->  pixels        knows nothing about habits or rules
 * Numbers live in tuning.ts, lists of things in items.ts. Saved data holds facts (what was done, won or bought),
 * not totals, so new rules can re-read old days.
 */
export type Kind = 'stretch' | 'gym' | 'move' | 'food' | 'water' | 'rest' | 'focus'
/** One thing the person did, or could do, on a day. */
export interface Deed {
  skip?: boolean // left out for the day on purpose: it pays nothing, and the others are worth no more for it
  free?: boolean // a weekly or monthly goal that can still be reached without this day
  month?: true // its times are for the month
  slip?: true // something to leave out that did not work today, and the person said so
  id: string
  name: string
  kind: Kind
  part: number // 0 to 1, never more. Going past the goal earns nothing extra.
  extra: boolean // done on a day it was not asked for, such as one of three gym days a week
  times?: number // how many such days a week or a month its goal has
  small?: true // the one small thing of a new player's first visit (small.ts). No habit asked for it, so it never counts among those of the day
  week?: number // on a day with a session: how much the whole week asks for, in sessions and planned days
}
/** back: runs built up again after a break, in days, each with its first day and the longest one before it. */
export interface Streak { id: string; name: string; best: number; unit: Unit; /** How many days one of its units counts for. */ per: number; back?: { from: DateKey; n: number; was: number }[] }

/** Where an item goes, and every place on the character sheet. There are two fingers and two trinket pockets. Each stance has a weapon of its own: weapon is the one for melee. */
export type ItemSlot = 'weapon' | 'ranged' | 'magic' | 'off' | 'head' | 'neck' | 'shoulder' | 'back' | 'body' | 'wrist' | 'hands' | 'waist' | 'legs' | 'feet' | 'ring' | 'trinket'
export type Worn = Partial<Record<Slot, string>>
/** An outfit as it is drawn. oath: the Oath Weapons that cover what he really holds (lookOf in wardrobe.ts). artifact: his artifact weapon and its shape, "axe-3", and "axe-3-x" when another look lies over it, so only its aura shows. sigil: the one on his nameplate (weekly.ts), which only the leaderboard gets. Never saved with the outfit. */
export type Look = Worn & { oath?: string; artifact?: string; sigil?: string; plate?: string; frame?: string; bond?: string; as?: As }
/** A man or a woman. Every people has both, and nothing but the looks follows from it. */
export type As = 'm' | 'f'
export type Slot = Exclude<ItemSlot, 'ring' | 'trinket'> | 'ring1' | 'ring2' | 'trinket1' | 'trinket2'
export type Rarity = 'poor' | 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'
/** two: needs both hands. proc: what it sometimes does, and how much damage that is worth. note: the line in quotes at the bottom. */
export interface Item { id: string; slot: ItemSlot; name: string; rarity: Rarity; build: Build; type: string; realm?: number; two?: boolean; proc?: [string, number]; note?: string; /** how strong a chased one is for him by now (ripe in gear.ts) */ grown?: { points: number; level: number } }
export type TradeId = 'mine' | 'wood' | 'fish'
/** Ore, timber and fish, by the profession that brings them in. */
export type Mats = Partial<Record<TradeId, number>>
/** v: which rules filled it. Chests from before there were this many slots are read as holding a little more. */
export interface Loot { items: string[]; gold: number; at: number; relic?: string; mats?: Mats; gems?: number; v?: number }
/** One line in the purse: gems, streak shields and streak pauses that came in (above 0) or were paid (below 0). pack: a supporter pack that was bought (patron.ts). */
export interface Entry { g?: number; s?: number; p?: number; pack?: string; /** a clan battle that was won (war.ts) */ w?: 1; at: number; dug?: { floor: number; open: number } }
/** A day on which no streak breaks. A pause covers a few days and remembers the first, so that it counts as one, and so does planned rest. half: the day of a gap that no shield reached, which costs half of the streak. */
export type Guard = { k: 'shield' | 'half' } | { k: 'rest'; from: DateKey } | { k: 'pause'; from: DateKey }
/** The mine. from: the effort from which strikes are counted, spent: strikes used, open: blocks broken on this floor, one bit each, stones: found so far, by attribute. */
export interface Dig { from: number; spent: number; floor: number; open: number; stones: Partial<Record<Attr, number>>; pieces?: number; due?: number; hit?: number } // pieces of chased items found, due: the floor from which the next one lies hidden, hit: the floor of the last one
/** A tree, and all the effort there was when it was planted. Its rings follow from what came after. */
export interface Tree { k: 'birch' | 'oak' | 'iron'; at: number }
export interface Grove { trees: (Tree | null)[]; heart: number; totems: Record<string, number>; felled: number; old?: number; aged?: Partial<Record<Tree['k'], number>>; cut?: string[]; aim?: string } // old: ancient ones felled, aged: those by kind since items are carved from them, cut: items carved, aim: the one he saves up for
/** Fishing. log: by kind of fish, how many and the best size from 0 to 1. */
export interface Water { from: number; spent: number; log: Record<string, { n: number; best: number }>; deep?: number } // deep: what perfect pulls and dawn and dusk have added up to
/** A chapter that is over. c: which climb, f: the feathers it brought, d: the full days of habits in it, v: its vows. */
export interface Chapter { c: number; f: number; d: number; v: string[] }
/** Dungeons. from: the effort from which keys are counted, spent: keys used, runs: those of the last weeks, weeks: how the ones that are over ended, s the share of the boss and w whether his side won. */
export interface Delve { from: number; spent: number; runs: { at: number; door: number; score: number }[]; weeks?: Record<string, { s: number; w: number }>; /** the run he is in the middle of: which one, when it began, and what he did in each room */ on?: { n: number; at: number; door: number; steps: { i: number; w?: number }[] } }
/** The Long March. from: the effort from which steps are counted, spent: steps used, fort: fortresses taken, way: the stop taken in each row of the map he is on, siege: days outside the walls, won: when each fortress fell. */
export interface March { from: number; spent: number; fort: number; way: number[]; siege: number; won?: number[]; /** marches that are over on which he beat a captain */ caps?: number }
/** The Oath Weapon. kind: the one he is forging, step: steps finished, from: the effort from which its days are counted, base and at: how often the deed had been done and what time it was when the step began, met: it has been done since. done: the finished ones with their names. hide: he shows his real weapons, from before there was a wardrobe. */
export interface Oath { kind: string; step: number; from: number; base: number; at: number; met?: 1; hide?: 1; done: Partial<Record<'blade' | 'bow' | 'staff', { name: number; at: number }>> }
/** The artifact weapon. kind: axe, bow or staff, from: the effort from which its level is counted, tree: points by talent, swaps: how often it became another one, each time for a streak pause. */
export interface Artifact { kind: string; from: number; at: number; tree: Record<string, number>; swaps?: number }
/** The wardrobe (wardrobe.ts). on: the look chosen for a place, an item, a shape of an Oath Weapon, '-' for nothing or '=' for the weapon he really holds. kits: outfits he keeps. mark: the highest share of all items found so far, in percent, that brought a bonus. */
export interface Looks { on: Partial<Record<Slot, string>>; kits?: (Partial<Record<Slot, string>> | null)[]; mark?: number }
/** Rivals. seen: the Monday of the last week whose duel was fought or that came before, beat: rivals beaten, wins: against the one he faces now, won: when each was beaten. */
export interface Rivals { seen: DateKey; beat: number; wins: number; won?: number[] }
/** The weekly challenge. from: the Monday of the first one, won: the Mondays of the weeks each sigil was won in, wear: the one on his nameplate, empty once it was taken off, seen: how many wins he has looked at, shut: the last week for dungeon runs in which there were no dungeons yet. */
export interface Weekly { from: DateKey; won: Record<string, DateKey[]>; wear?: string; seen?: number; shut?: DateKey }
/** Pets. from: the effort from which treats are counted, pal: who walks beside him, own: when each was found, how much of what it loves had been done by then, its treats, and whether he has seen it. */
export interface Pets { from: number; pal: string; own: Record<string, { at: number; n: number; fed: number; met?: 1; /** 1 or 2 once it has evolved (evolve.ts) */ form?: number }> }
/** Spoils. e: the effort made in each realm, by its place in REALMS (spoils.ts). */
export interface Hunt { e: number[] }
/** part: 0 to 1 through this wave. At a boss it is what habits have wounded it by, which stays. f: seconds into the fight with the boss, or since it threw him back. down: it did, and he fights in the waves before it until he is strong enough. */
export interface Run { wave: number; part: number; f?: number; down?: boolean; /** the next boss falls in one blow (Final Word in artifact.ts) */ word?: boolean }
export interface Lab { id: string; until: number }

/** Saved and synced. */
export interface Game {
  start: DateKey | null
  gold: number
  at: number // the moment the fight has been worked out up to
  acted: number // when the person last chose something, such as an outfit. Settles which device wins.
  worn: Worn
  // e: effort that day, p: average power it was done with, b: effort already turned into a surge, k: effort by kind of habit, r: 1 for a day of rest, when nothing was due, x: the weekly goals whose session was paid that day
  days: Record<DateKey, { e: number; p: number; b?: number; k?: Partial<Record<Kind, number>>; r?: number; x?: string[] }>
  loot: Record<string, Loot> // rewards already opened, by reward id
  ledger: Record<string, Entry> // the purse, line by line. Only added up when read (purse.ts), so two devices can never lose each other's
  guards: Record<DateKey, Guard> // days a shield or a pause was spent on, or that were planned as rest
  forge: Record<string, number> // upgrades by item id. They count for the whole slot, see forgeOf in gear.ts
  run: Run
  climb: number // how many times he has set out again
  tops: number[] // the wave reached in each earlier climb
  from: number // total effort when this climb began
  feathers: number // all there ever were. What is left to spend follows from tree (loose in tree.ts)
  vow?: string[] // what this chapter is climbed under
  chapters?: Chapter[] // the ones that are over, since vows came
  tree?: string[] // the nodes feathers were spent on (tree.ts)
  uprooted?: number // goes up each time he takes all feathers back. Before 1.36 it was the chapter in which he last did
  spells?: Record<string, number> // levels bought with scrolls, by spell (spells.ts). What is left of the scrolls follows from it
  runes?: Record<string, { on: string; all: number[] }> // the element each spell carries, and the realms he paid for one (runes.ts)
  heirs?: Record<string, number> // what feathers bought before there was a tree. No longer read, so those feathers are free again
  kept?: string[] // systems he had opened before the waves for them moved
  byname?: string // the title from the Book of Deeds he wears
  deeds?: number // the highest mark the Book of Deeds has reached, in percent (deeds.ts). New pages never take it away
  train: Record<string, number>
  study: Record<string, number>
  talents: Record<string, number>
  sign?: Partial<Record<'melee' | 'ranged' | 'magic', { id: string; on: DateKey | '' }>> // the signature move of each stance and the day it was chosen, empty when the app chose it (signature.ts)
  lab: Lab | null
  trades: Partial<Record<TradeId, { w: number; s: number }>> // professions: work done so far, and what is in the store
  tools: Record<string, number>; halls: Record<string, number>; dishes: Record<string, number> // what gold, timber and fish were spent on
  dig: Dig | null; grove: Grove | null; water: Water | null // what each profession has of its own. Empty until it opens (openCrafts in game.ts)
  delve: Delve | null // the dungeons
  march: March | null // the Long March
  oath: Oath | null // the Oath Weapon
  artifact: Artifact | null // the artifact weapon, empty until he takes one (artifact.ts)
  looks: Looks | null // the wardrobe: what he shows over his gear
  quill?: number // effort that brings feathers on top, from what he wore while it came in (kits.ts)
  finds?: Record<string, number> // chased items found outside the professions, and when (quests.ts)
  hints?: Record<string, number> // the little that secret items have to remember
  rivals: Rivals | null // the champions of the other side
  weekly: Weekly | null // the weekly challenge and its sigils
  pets: Pets | null // empty until the first one is found
  news?: Record<string, 1 | 2> // what of the game was announced or looked at (unlocks.ts). hero: made since there is a chest for it
  months?: Record<string, Month> // the chronicle, a page for each month that is over (lib/chronicle.ts)
  keep?: { w: Record<string, number>; help?: boolean } // the stronghold: how far each part is built, and whether its people do the day's work in the professions (keep.ts)
  hunt: Hunt | null // the bestiary and what enemies of a realm leave behind
  focus: string; feast: string // the profession that works harder, and the dish on the table. Empty for the first one
  rules?: number // which rules dressed him last
  title?: number // the highest title an outfit has given him (TUNING.ranks). The strongest outfit is not always the rarest, and nothing earned is taken away
  race?: string // who he is, chosen once when the hero is created. Without it the app asks before anything else
  as?: As // man or woman. Without it, whichever the people began with (bornAs in races.ts)
  remade?: number // how often he became someone else, each time for a streak pause
  reset?: number // when everything was wiped to start over. Tells records from before apart from the new hero, on every device
}
/** One page of the chronicle, as plain facts. n: times a habit was done, d: days on which one was, full: full days, top: how often each habit was done, by its id (never its name).
    What the hero looked like is only there for months that ended while the app was in use. */
export interface Month { n: number; d: number; full: number; week?: [DateKey, number]; top: [id: string, n: number][]; boss: number; items: number; pets?: string[]; power: number; three?: string; level?: number; wave?: number; realm?: number; race?: string; worn?: Look }
export interface Reward { id: string; title: string; why: string; grade: 'chest' | 'streak' | 'boss' | 'daily' | 'raid' }
/** One progression system. mult: how much stronger he is with it than without. */
export interface LayerView { id: string; name: string; open: boolean; opens: number; mult: number }
export interface View {
  level: number; into: number; need: number // progress inside this level
  power: number; bossPower: number; layers: LayerView[]; sheet: Sheet // the mean of the three stances, the power against the next boss with the weapon it is weak to, and the sheet in the stance he is in
  stances: Record<StanceId, { power: number; boss: number; sheet: Sheet }>; stance: StanceId // each stance by itself, and the one he fights in now
  spells: SpellView[]; scrolls: number
  gear: number; sets: { name: string; worn: number; bonus: number }[]; kits: KitWorn[]; points: number // stat points from gear, sets started, talent points to spend
  flame: number; boost: number // days of momentum, and the XP it adds as a fraction
  effort: number; active: number // today's effort, and days with any effort
  tier: number; nextTier: number | null // size of his own sword, and the active day it next grows
  wave: number; part: number; best: number; weak: StanceId | null /* on a few days a month every enemy is weak to the same (days.ts) */; secs: number // seconds this whole wave takes at this power
  at: { wave: number; part: number }; boss: boolean // where he stands: in the waves before the boss that threw him back, or in the middle of a boss fight
  down: boolean; duel: { you: number; foe: number } | null // health left in that fight, his and the boss's
  must: number; strong: boolean // the Power that beats the next boss, less what habits have wounded it by
  realm: number; lap: number; foe: string // where he is, and the next boss
  rewards: Reward[]; toChest: number // effort left until the next chest
  rate: number; away: number; surge: number // gold an hour, hours he fights alone, hours a full day of habits is worth at once
  combos: string[]
  owned: Set<string>
  relics: Record<string, number> // how many he has of each
  charms: Record<string, number> // what they count for, which a vow can double
  mastery: Record<Kind, { level: number; into: number; need: number }>
  keys: number // runs waiting in the dungeons
  steps: number // stops his army can march on
  pets: PetView[]; treats: number; pal: { id: PetId; level: number; form: number } | null // who walks beside him
  artifact: ArtView | null // his artifact weapon and how far it has come
  trades: TradeView[]; crafts: Record<TradeId, number> // professions, and what waits to be done in each: strikes, trees and plots, bait
  feast: boolean // whether today's habits put the feast on the table
  ascend: number // feathers waiting if he sets out again now
  full: number; told: number // full days of habits so far, and in this chapter
  next: { id: string; name: string; wave: number } | null // what opens next
  ahead: { id: string; name: string; wave: number; drill?: true }[] // everything his best wave has not opened yet, lessons of the trainer too, the nearest first
  ready: Record<string, boolean> // layers where the person can do something right now
  marks: Record<string, boolean> // and the few of them that are worth a gold mark: something new, or a choice only he can make
}
/** What happened while nobody was looking. */
export interface Report { hours: number; waves: number; bosses: number; gold: number }

/** What something helps with, for the signs that say it without words. */
export type Gift = 'attrs' | 'gear' | 'boss' | 'fullday' | 'habits' | 'push' | 'xp' | 'gold' | 'away' | 'odds' | 'off' | 'tough' | 'works'
