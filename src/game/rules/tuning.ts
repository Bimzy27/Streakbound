import type { Rarity } from './types'
import { tr } from '../../lib/words'

/** Every number that shapes how the game feels. Change them freely: saved days are re-read with the new values. */
export const TUNING = {
  // A full day is worth 100 effort, however many habits it holds, so adding habits is never a way to get ahead.
  fullDay: 100,
  extraDeed: 25, // what a session of a "times a week" habit adds to a day that had something else planned, at most
  extraSpare: 35, // what all of them together may add to a week in which every day is asked for already, so weekly goals beside or in place of daily habits never beat seven full days by more than this (tested)
  small: { effort: 25 }, // the one small thing of a first visit (small.ts), once for each hero
  extraAlone: 100, // the first one on a day with nothing else planned: he did what the day asked, so it is a full day. More that day add as much as beside something planned
  extraWeek: 500, // the sessions of a week share this when little else is planned, so three gym visits are a good week and not three sevenths of one. Never less than extraAlone each, never more than dayCap
  dayCap: 150,
  backfillDays: 7, // how far back late syncs and forgotten ticks still count

  // Momentum: an active day adds one, a missed day takes two, and a day with nothing due leaves it alone. It never drops straight to nothing.
  flame: { max: 10, lose: 2, perDay: 0.05 },
  xpToNext: (level: number) => 60 + 18 * level,

  // Every attribute starts at `attribute` and grows by `perLevel`, and past level growsFrom + 1 faster and faster (levelGrows). Gear comes on top: about ten times the Power after a month, where it once was 35.
  // With more of `gear` or gearGrows it dwarfs every other system again: a test in lab.test.ts and the bots both watch that.
  // young: what gear counts for on top at level one, less with each level up to youngTo. So the first finds are felt, and nothing changes for who is past them.
  power: { attribute: 21.5, perLevel: 2.1, levelGrows: 0.15, growsFrom: 5, unworn: 0.08, perForge: 0.07, perRealm: 0.05, gear: 0.19, gearGrows: 0.05, young: 0.17, youngTo: 14 },
  // Points an item brings at full weight, and its item level. The sixteen other slots are why this is less than half of what four slots once gave.
  // Each quality is worth about half as much again as the one before, so a better colour is always felt.
  itemPoints: { poor: 1.5, common: 5, uncommon: 8, rare: 12, epic: 18, legendary: 27 } as Record<Rarity, number>,
  itemLevel: { poor: 0, common: 2, uncommon: 5, rare: 9, epic: 14, legendary: 20 } as Record<Rarity, number>,
  // How many pieces of a realm's set, and what they add to every attribute
  // A boss hands over one piece at a time, so the first steps come early.
  sets: [[2, 0.03], [3, 0.05], [5, 0.07], [7, 0.09], [10, 0.12]] as [number, number][],

  effortPerChest: 120,
  // What the first chests from habits hold, in this order: a weapon with a spell he does not know yet, a helmet and something for the chest. felt: what a find should add to his Power, and for how many full days of habits a chest without
  // such a find goes one quality further for it. near: finds within this share of the best one are all fine. dress: the finds that are put on by themselves.
  heroFind: 'traveller', firstFinds: ['bo-short', 'viking', 'squire'], aim: { felt: 0.05, days: 7, near: 0.7, most: 'rare' as Rarity }, dress: 5,
  // One find a chest, and it is better than what he has for that slot. Short streaks bring goods, long ones a find as well.
  streakFind: 10, // the shortest streak with a find in its chest: 21 days or 10 weeks
  chestHours: { streak: 48, empty: 48 }, // goods in a streak chest, and in one with nothing left to find, in hours of work
  streakDays: [3, 7, 21, 50, 100, 200, 365],
  streakWeeks: [2, 5, 10, 20, 40],
  streakMonths: [2, 4, 8, 12],
  streakMost: 10, // how many chests each of these lengths gives in all, however many habits someone makes
  // The comeback chest: a streak built up again after a break pays a little at these lengths, though it is no record. Each at most once in `every` days, and less than one missed day costs, so nobody gains by breaking one. back: how long such a chest waits.
  comeback: { every: 28, back: 60, days: [[3, { gold: 20, gems: 3, hours: 4 }], [7, { gold: 30, gems: 5, hours: 8 }]] as [number, { gold: number; gems: number; hours: number }][] },
  // What chests hold gets better with the full days behind him: plain iron first, legends for those who stay. A streak chest is one line ahead.
  // It goes by when a chest was earned, so there is nothing to gain by keeping it shut.
  odds: [
    [0, { common: 88, uncommon: 12 }], [4, { common: 40, uncommon: 50, rare: 10 }], [10, { common: 12, uncommon: 40, rare: 42, epic: 6 }],
    [18, { common: 4, uncommon: 20, rare: 46, epic: 28, legendary: 2 }], [32, { uncommon: 8, rare: 32, epic: 48, legendary: 12 }], [45, { uncommon: 4, rare: 20, epic: 50, legendary: 26 }]
  ] as [number, Partial<Record<Rarity, number>>][],
  // What people call him, by the average quality of what he wears: 0 for rags and nothing, 5 for all legendary.
  ranks: [[tr('Nobody@rank'), 0], [tr('Recruit@rank'), 0.35], [tr('Fighter@rank'), 1], [tr('Veteran@rank'), 2.05], [tr('Champion@rank'), 3.05], [tr('Legend@rank'), 4.25]] as [string, number][],
  chestGold: 60, streakGold: 150, bossGold: 80, bossGoldGrows: 1.12, nothingNew: 4, // gold is multiplied when there is nothing left to find

  // Waves. Every tenth is a boss. The realm's boss comes back each time and falls for good on the fiftieth, which is what fills a boss chest.
  // How long one takes: secs x (needed / power) ^ steep. Each wave needs a little more power, so he slows down but never stops.
  wave: { needs: 60, early: 1.0319, earlyTo: 150, grows: 1.00884, secs: 24, steep: 3.3, least: 3, blow: 1, boss: 4, perBoss: 10, perFall: 50, fallsPerRealm: 3 },
  // The fight with a boss takes `secs` at most. He wins when his Power would have worn it down within `hold`, or else he falls after `falls` and goes back to the waves before it.
  // Only habits leave wounds that stay, so whoever keeps any of them gets past in the end. A longer hold makes every boss easier.
  duel: { hold: 3600, secs: 60, falls: 45 },
  // Later laps through the realms (laps.ts). hoard: gold of every fifth wave. tough and bounty: how much longer a boss takes, and the gold for it. push: how much further habits push.
  // days: three days each month with something different (days.ts). Gold for bosses that are a little tougher.
  // The stronghold (keep.ts). Each step about five times the last, so the first stand within days and the last after about four months. beacon: of each goods, `more` of that again for each level, and hours of gold.
  keep: {
    works: {
      keep: [{ mine: 2000, wood: 2000 }, { mine: 250_000, wood: 150_000 }], lamp: [{ fish: 300 }, { fish: 1500 }, { fish: 8000 }, { fish: 40_000 }, { fish: 120_000 }], tree: [{ wood: 500 }, { wood: 3000 }, { wood: 15_000 }, { wood: 80_000 }, { wood: 250_000 }],
      wall: [{ mine: 1000 }, { mine: 6000 }, { mine: 30_000 }, { mine: 150_000 }, { mine: 500_000 }], tower: [{ mine: 4000, wood: 2000 }, { mine: 25_000, wood: 12_000 }, { mine: 120_000, wood: 50_000 }, { mine: 400_000, wood: 150_000 }], gate: [{ mine: 10_000, wood: 5000 }, { mine: 200_000, wood: 80_000 }],
      smoke: [{ fish: 3000, wood: 3000 }, { fish: 60_000, wood: 60_000 }], mill: [{ wood: 8000 }, { wood: 200_000 }], statue: [{ mine: 60_000 }, { mine: 700_000 }]
    } as Record<'keep' | 'wall' | 'gate' | 'tower' | 'mill' | 'smoke' | 'tree' | 'statue' | 'lamp', { mine?: number; wood?: number; fish?: number }[]>,
    beacon: { mine: 300_000, wood: 100_000, fish: 60_000 }, more: 0.5, hours: 6
  },
  laps: { hoard: 5, tough: 1.6, bounty: 5, push: 0.2 }, days: { gold: 2, tough: 1.4 },
  surgeHours: 12, // a full day of habits also pushes him this far ahead on the spot
  // Power for the rest of the day from today's habits, and from momentum
  spirit: { today: 0.15, perFlame: 0.01 },
  heart: 0.025, stone: 0.03, horn: 0.015, // all attributes, per level of these relics
  // The wave that brings each system in, one at a time, and after them the later vows (LATER in chapters.ts). Always a wave, never a number of days, asked for by the owner.
  // Rivals come in the second week, asked for by the owner on 2 Jan 2027. Whoever opened something under earlier numbers keeps it (keptOf in chapters.ts). A steady player is at 700 after two weeks, 1100 after three or four, 1400 after a month and 2000 after six to eight weeks.
  opens: { spells: 11, feathers: 31, hunt: 41, relics: 51, weekly: 111, dungeons: 131, mine: 151, study: 231, rivals: 361, wood: 401, fish: 551, keep: 651, march: 701, hand: 901, oath: 1101, table: 1301, old: 1551, artifact: 1801, twin: 2001 },
  // No upgrade can go past his level, and only habits raise his level. This is what keeps habits in charge.
  cap: { train: (level: number) => level + 2, forge: (level: number) => Math.min(15, 1 + Math.floor(level / 2)), study: (level: number) => Math.min(25, 1 + Math.floor(level / 2)), tool: (level: number) => level + 2, hall: (level: number) => 1 + Math.floor(level / 2), pet: (level: number) => 1 + Math.floor(level / 2), spell: (level: number) => 3 + Math.floor(level * .6) },
  // The trainer (drills.ts). each: of its attribute, per lesson. drills: the wave that opens one, what a lesson adds, and how many times the plain price it costs.
  // A steady player gets past wave 130 on day 3, 550 in two weeks, 1200 in a month and 1500 in six weeks. No two open on the wave of another system.
  // first and steps: the first lessons cost only this part of their price, and each one after so many times more of it, up to all of it. So gold buys something every few minutes of the first hour, and not once.
  train: { each: 0.015, cost: 20, grows: 1.4, first: 0.1, steps: 1.7, drills: {
    edge: [21, 0.003, 2], plunder: [71, 0.015, 4], giants: [101, 0.01, 6], spells: [171, 0.01, 20], lore: [261, 0.01, 40], delve: [331, 0.015, 80],
    march: [451, 0.01, 200], toil: [601, 0.01, 600], guard: [751, 0.003, 1500], beasts: [951, 0.015, 4000], paths: [1251, 0.02, 12_000], master: [1601, 0.005, 30_000]
  } as Record<'edge' | 'plunder' | 'giants' | 'spells' | 'lore' | 'delve' | 'march' | 'toil' | 'guard' | 'beasts' | 'paths' | 'master', [number, number, number]> },
  // The workshop (workshop.ts). link: the level that opens what hangs below. top: as far as a new one goes, the first row goes on to cap.study. price and time: by row.
  // At this pace a steady player opens the bottom one after about six weeks and has every last level after a year and a half (tested). each: what a level adds, by row.
  study: { gold: 60, grows: 1.6, hours: [0.5, 1, 2, 4, 6, 8, 12, 16, 20, 24], habitHours: 3, link: 5, top: 18, price: [1, 2, 6, 30, 150, 500, 2000], time: [1, 1, 1.25, 1.5, 1.75, 2, 3], each: {
    gear: [0.02, 0.022, 0, 0, 0.03], attrs: [0.025, 0.026, 0.027, 0.028, 0, 0.03], tough: [0, 0, 0.03], off: [0, 0, 0, 0.04], boss: [0.1, 0.12, 0.15, 0, 0.25, 0.35], push: [0.1, 0.12, 0.15, 0.2, 0.25], gold: [0.1, 0.105, 0.11, 0.12], works: [0, 0, 0, 0, 0, 0, 0.02]
  } as Record<'gear' | 'attrs' | 'boss' | 'push' | 'gold' | 'off' | 'tough' | 'works', number[]> },
  // Spells (spells.ts). effort: what a scroll takes, weapon: scrolls that come with each weapon found. star: levels to a star, max: five stars.
  // What a level and a star add, times what that kind of bonus counts for: a hundredth of crit is worth more than a hundredth of damage.
  // Elements for spells: from this level on, for so many spoils each. each and perStar: what one adds, before the weight of its kind.
  runes: { level: 10, cost: 30, each: .015, perStar: .006 },
  spells: { effort: 25, weapon: 3, star: 5, max: 25, each: 0.004, perStar: 0.02, kinds: { off: 1, boss: 1.2, crit: 0.45, tough: 1, rec: 1.3, all: 0.3 } },
  // Talents (talents.ts, procs.ts). row: points in a tree for each further tier. dmg: the damage of what they set loose, next to a plain hit. low, full: how much of a fight an enemy is nearly dead or unhurt.
  // alone: what counts of a talent for crowds against a boss, brief: what counts of one for long fights against everyone else.
  talents: { row: 5, dmg: { riposte: 1, quake: 1.45, titan: 4, venom: 1.5, blast: 1.2, rain: 3.5, pierce: 5, bolt: 1.25, burn: 1.2, star: 2, void: 3.5 }, low: 0.3, full: 0.25, alone: 0.65, brief: 0.7 },
  // Signature moves (signature.ts). opens: the level for the first, second and third stance. gives: what one adds, point: how much more of that for each point in its tree, up to `most` of them.
  // One for bosses counts against every third boss, the other two all the time, so those give a third of it. Set so that three of any kind end up within a few waves of each other (tested).
  sign: { opens: [5, 9, 13], gives: { giant: 1, trail: 0.3, hoard: 0.35 }, point: 0.02, most: 25 },
  mastery: { perDay: 3, step: 1.5, each: 0.04 }, // points a full day gives, shared between the kinds of habit you did
  // Setting out again. A full day of habits brings each + (wave / per) ^ steep feathers: enough for a skill within the first week, while a chapter that went deep still pays far better.
  // first: what the first chapter brings on top, whenever it ends. The owner wants the tree on day one, and this buys a first skill there and then.
  // full: the days of habits that make a full chapter, which leaves a chest and counts for Old Scars.
  feathers: { first: 12, each: 1.5, per: 500, steep: 1.5, full: 7 },
  chapter: { gold: 400, hours: 96 }, // what a chapter's chest holds beside its find and its relic
  // The skill tree (tree.ts). cost: by the place in a branch, from the middle out. gives: what small nodes are worth, far in the outer half. scars: how many ascensions count. bosses: how many boss chests.
  // A first chapter buys the start of two branches and a skill, the whole tree is a matter of many months.
  tree: { cost: { a: 2, b: 3, c: 3, n: 6, s: 7, p: 5, d: 9, e: 9, m: 35, t: 35, q: 20, x: 75, f: 25, g: 25, j: 25, h: 45, i: 45, r: 30, k: 35, l: 35, u: 60, v: 60, y: 70, z: 110 }, gives: { attr: 0.08, off: 0.04, tough: 0.05, rec: 0.08, all: 0.02, chance: 0.02, surge: 0.06, gold: 0.15, work: 0.08, plume: 0.04, boots: 0.2, far: { attr: 0.12, off: 0.06, tough: 0.08, rec: 0.12, all: 0.03, chance: 0.03, surge: 0.09, gold: 0.25, work: 0.12, plume: 0.05, boots: 0.3, boss: 0.08 } }, scars: 10, bosses: 20 },
  vows: { giants: { boss: 0.6, relics: 2 }, dawn: { surge: 1.5, alone: 0.7 }, craft: { work: 1.6, gold: 0.5 }, hand: { feathers: 1.4 }, table: { train: 0.5 }, old: { each: 0.02, boss: 0.6 } },

  gold: { base: 8, power: 0.55, away: 24, startWith: 6, perWave: 0.016, perBoss: 0.12 }, // an hour, growing with power. Clearing waves pays extra hours.
  // Upgrades belong to the slot, so a better find never costs him one. From the third on they take ore as well.
  forge: { gold: 40, goldGrows: 1.7, ore: 40, oreGrows: 1.75, oreFrom: 2 },

  // Professions. Work is counted in hours of plain work. A full day of habits is worth `habit` hours at once for each of them,
  // and `play` more in what it gives to do there: strikes, rings and bait. None of that runs out, so a day without the app costs nothing.
  // next: hours from a level to the one after. ahead: how far a profession may get past his level. spots: the levels that open one, each `richer` than the last.
  trades: { next: (level: number) => 12 + 30 * level, habit: 16, play: 32, ahead: 3, yield: 4, richer: 1.55, spots: [1, 5, 10, 15, 20, 26, 32], findAfter: 3, focus: 2, tool: 0.1, toolGold: 150, toolGrows: 2.2, skill: 0.01, find: 0.005 },
  halls: { cost: 60, grows: 1.5, all: 0.01, boss: 0.05, work: 0.05, gold: 0.06 },
  dishes: { cost: [70, 1.5], all: [0.04, 0.005], boss: [0.15, 0.03], work: [0.2, 0.04], gold: [0.25, 0.05] } as Record<'cost' | 'all' | 'boss' | 'work' | 'gold', [number, number]>, // at first, and more with each improvement

  // Mining. effort: what a strike takes. veins: in a floor of 25 blocks. vein, rubble: hours of ore. deeper: more ore with each floor, up to `deepest`. vault: every so many floors one holds more geodes. stone: one attribute, per level of its stone.
  dig: { effort: 10, start: 10, veins: 5, vein: 11, rubble: 1.2, deeper: 0.02, deepest: 50, vault: 10, vaultGeodes: 3, stone: 0.01 },
  // Items that are chased (chase.ts). mine: pieces to each, floors between two of them, and one floor more with every so many items. wood: ancient trees (birch, oak, ironwood) and heartwood for each.
  // fish: perfect pulls for the first chest and more for each after it, perfect: how good a pull that is, and the hours of dawn and dusk, when any pull counts.
  chase: { mine: { pieces: 3, gap: 3, slower: 2 }, fish: { first: 8, more: 3, perfect: .85, hours: [[5, 8], [17, 20]] },
    wood: [[2, 0, 0, 3], [3, 0, 0, 4], [2, 1, 0, 5], [1, 2, 0, 6], [0, 3, 0, 8], [3, 2, 0, 9], [1, 4, 0, 10], [6, 2, 0, 12], [0, 3, 1, 14], [0, 3, 2, 16], [2, 2, 2, 18], [0, 0, 4, 20]] as [number, number, number, number][] },
  // The other chased items (quests.ts). doors: days and score. pet: the level for its first gift. vows: for the last three of ascension. The rest is for secrets.
  // all: what every finished set (chase.ts) adds to all attributes for good, worn or not. gifts: what else each of them gives, always something from its own part of the game.
  quests: { all: 0.01, gifts: { mine: ['mining', .15], wood: ['felling', .15], fish: ['fishing', .15], hunt: ['hunter', .1], delve: ['delve', .1], pets: ['pals', .1], streak: ['after', .1], march: ['boots', .1], rivals: ['duels', .25], feathers: ['plume', .05], weekly: ['jack', .1], secret: ['scholar', .1] } as Record<string, [string, number]>, doors: [[1, 50], [1, 75], [3, 50], [3, 75], [7, 50], [7, 70], [7, 90], [30, 50], [30, 75]] as [number, number][], pet: 5, streak: [7, 14, 21, 30, 45, 60, 75, 90, 120], vows: [1, 3, 6], downs: 3, trades: 10, silence: 7, rest: 10, gems: 300 },
  // Chased items as gear (kits.ts, ripe in gear.ts). points: what an epic one is worth at full weight once the bosses of each realm have fallen, and level: its item level. They grow with him from boss to boss, a little short of what
  // the realm he is in gives, so they are worth wearing at any time and never simply better. fine: times this for a legendary one, which then is as good as the last realm's.
  // build: makes up for what some stats are worth less than others, and even: how much of an item is spread evenly. So nobody's habits make a set the wrong one. all: what 3, 6 and 9 pieces of any set add to every attribute.
  // sets: what so many pieces give on top. The step at six is worth about the same Power in each (tested). own: what a single cloak or secret does.
  kits: { points: [8, 12, 15, 18, 21, 28, 34], even: .6, all: [[3, .02], [6, .05], [9, .1]] as [number, number][], level: [5, 9, 13, 16, 18, 22, 24], fine: 1.1, fineLevel: 2, slot: { weapon: .88, ranged: .88, magic: .85, off: .78, neck: .78 } as Partial<Record<string, number>>, fit: { fang: 1.16, jail: 1.18, king: 1.09, streak: 1.14, march: .9, fish: .97 } as Partial<Record<string, number>>, build: { guard: 1.3, hardy: 1.02, might: 0.95, hunter: 1, swift: 1, balanced: 1, war: 0.97, duelist: 1.08, mystic: 1.2, sage: 1.2, calm: 1.25, mender: 1.25 }, sets: {
    mine: [[3, 'mining', .25], [6, 'tough', .05], [9, 'lode', 4]], wood: [[3, 'felling', .25], [6, 'rec', .15], [9, 'sprout', 1]], fish: [[3, 'fishing', .25], [6, 'off', .02], [9, 'lure', 1]],
    fang: [[3, 'hunter', .1], [6, 'crit', .03], [9, 'bounty', .5]], shell: [[3, 'jack', .2], [6, 'dodge', .05], [9, 'rush', 4]], jail: [[3, 'delve', .1], [6, 'guard', .05], [9, 'share', 1]], king: [[3, 'gold', .05], [6, 'off', .025], [9, 'dash', 4]],
    streak: [[3, 'crown', 1], [6, 'all', .015], [9, 'after', .2]], march: [[3, 'camps', .5], [6, 'tough', .05], [9, 'stride', 40]], feathers: [[3, 'boots', .5], [6, 'surge', .08], [9, 'plume', .08]],
    pets: [[1, 'pals', .05], [3, 'pals', .1], [5, 'pals', .15]], rivals: [[2, 'duels', .5]]
  } as Record<string, [number, string, number][]>, own: {
    'ba-wolf': ['pals', .05], 'ba-smith': ['forge', .08], 'ba-stag': ['hunter', .05], 'ba-gold': ['jack', .1], 'ba-dusk': ['away', 3], 'ba-tower': ['dash', 1],
    'cl-beggar': ['haggle', .05], 'of-dented': ['tough', .02], 'st-tides': ['lure', .25], 'ne-mirror': ['scholar', .05], 'ax-trade': ['work', .05], 'of-lantern': ['away', 4],
    'ne-coin': ['jack', .1], 'wd-owl': ['scholar', .05], 'bo-root': ['plume', .03], 'ma-nine': ['rush', 1], 'of-hoard': ['gold', .03], 'ne-bells': ['pals', .05]
  } as Record<string, [string, number]> },
  // Woodcutting. plots: the levels that bring one. ring: hours of timber in each. ancient: twice as old as ripe. carve: heartwood for a totem, and more for each level it has.
  grove: { plots: [1, 1, 1, 8, 16], ring: 10, ancient: 1.25, ancientHeart: 2.5, mixed: 1.2, carve: [4, 3], totem: 0.015 },
  // Fishing. effort: what a bait takes. odds and rich: by kind, everyday to rare. unseen: how much likelier a kind he has not caught yet is. skill: how much of the size is his moment. plain: the moment when the rod is left alone.
  water: { effort: 25, start: 4, odds: [60, 30, 10], rich: [0.8, 1.2, 2.2], unseen: 1.6, skill: 0.5, plain: 0.4, stars: [0.6, 0.85], star: 0.0015, dawn: 6, dusk: 18 },

  // Dungeons. effort: what a key takes, start: keys to begin with. needs: the Power at which a door gives `par` blows, and one more or less for each `step` times that. hours: of gold and goods for a perfect run.
  // chest: what Monday's chest holds of the week's hours, at least and with the boss down. bonus: more of everything for the side that won. least: hours for whoever fought at all.
  // odds: how likely a guard falls, strong: more when it is weak to his best weapon, slayer: when his signature move there is one for bosses. loot: a treasure, next to the hours of a perfect run, hoarder: more for each move for gold.
  // altar: what it adds to every blow for one blow less, trailer: more for each move for habits. pay: the part of its hours that the worst and the best run bring. skulls: the scores for the second and the third.
  delve: { effort: 50, start: 2, blows: [3, 8], par: 4, step: 4, doors: [{ needs: 300, worth: 1, hours: 2 }, { needs: 1500, worth: 1.4, hours: 3 }, { needs: 10_000, worth: 2, hours: 5 }, { needs: 5_000_000, worth: 3, hours: 8 }],
    edge: 0.3, flurry: 2, finish: 3, opening: 2.5, rising: 0.12, twin: 0.6, odds: 0.65, strong: 0.1, slayer: 0.25, loot: 0.24, hoarder: 0.25, altar: 0.75, trailer: 0.1, pay: [0.15, 1.1], skulls: [45, 70], chest: [0.4, 0.6], bonus: 0.25, least: 3, weeks: 9 },

  // The Long March (march.ts). start: steps to begin with. rows: stops on a map, captain: what one takes in steps.
  // blows, walls, stronger, strongest: the fight for the fortress. gold, goods: hours that a stop is worth, captainLoot times that for a captain, fortress: hours for taking one.
  // The Oath Weapon: six steps of so many full days, with gold for that many hours and one deed each. score: what a dungeon run has to reach for the fourth.
  oath: { days: 5, gold: 24, score: 80 },
  // Artifact weapons (artifact.ts). next: effort from a level to the one after. tree: the level that fills the tree, and forms: those that change its shape. after: what each level past that adds.
  // own: how much harder its own stance hits at the top. least, lend: how close the other two are brought to the mean, at first and at the top. Without lending, no choice would be felt.
  // small: points in a small talent. branch: what the damage branches give, the same in all three. third and night: the crowns of the bow and the staff, set so that all three weapons end up within a few waves (tested).
  // tie: how much weaker, with the artifact weapon, the outfit may be that is the strongest without it, and still be the one "Wear strongest" puts on.
  artifact: { tie: 0.01, next: (level: number) => 100 + 18 * level, tree: 35, forms: [1, 12, 24, 35], after: 0.01, own: 1.5, least: 0.7, lend: 0.8, share: 0.7, point: 0.02, small: 3, branch: { own: 0.02, boss: 0.02, great: [0.1, 0.12] }, third: 0.5, night: 8 },
  // The weekly challenge (weekly.ts). A goal is what the last three weeks usually held, at least `least`, and at most `most` days, `row` in a row, `daily` chests or `runs`. back: how many weeks later one is still counted.
  // rungs: what the weekly level brings (weeklevel.ts), as [level, gift, how much]. One win is one level, so the first four weeks bring something each.
  weekly: { least: 2, most: 5, row: 3, daily: 4, runs: 3, back: 2, rungs: [[1, 'surge', .03], [2, 'gold', .04], [3, 'after', .05], [4, 'hunter', .06], [6, 'coffers', .1], [8, 'away', 2], [10, 'delve', .08], [12, 'surge', .04], [16, 'work', .05], [20, 'boots', .1], [24, 'plume', .05], [28, 'pals', .08], [32, 'gold', .06], [36, 'scholar', .08], [40, 'surge', .05], [44, 'plume', .05], [48, 'crown', 1]] },
  // Rivals: a duel every Sunday, won with `less` full days fewer than usual, between least and most. wins: how many beat a rival. won and beaten: hours of gold and goods.
  rivals: { less: 1, least: 1, most: 5, wins: 3, won: 18, beaten: 48 },
  march: { start: 1, rows: 12, captain: 2, captains: 5, blows: 3, walls: 10, stronger: 0.04, strongest: 6, gold: 6, goods: 18, captainLoot: 2.5, fortress: 36 },

  // Pets. effort: what a treat takes, start: treats that come with the first pet. next: growth from a level to the one after, treat: growth in one treat.
  // love: growth for each thing a pet loves, chosen so that every one brings about four a day. beside: how much more the one that walks along counts.
  // The rest is what one level is worth: habits push further, gold, hours away, dungeon runs, professions, power against bosses. ravenFalls: bosses that have to fall for good.
  pets: { effort: 50, start: 3, max: 10, next: (level: number) => 10 + 10 * level, treat: 5, love: { full: 4, active: 4, bosses: 0.5, runs: 2, work: 0.25, falls: 2 }, beside: 2, /* evolving: the level it takes, spoils of its own realm and of the last one, and what a form makes its help worth */ forms: [{ level: 4, own: 40, last: 0 }, { level: 8, own: 80, last: 40 }], help: [1, 1.25, 1.5], boarDays: 3, tortoiseDays: 30, ravenFalls: 4,
    surge: 0.02, gold: 0.03, away: 1, haul: 0.05, work: 0.02, boss: 0.02 },

  // Spoils (spoils.ts). effort: what a hunt takes, start: hunts to begin with, two: how often one leaves two. ranks: what a kind has to have left behind for each rank.
  // What a rank adds: gold in the waves of that kind, push: how far habits push in its realm, more: the chance that it leaves one more.
  hunt: { effort: 10, start: 5, two: 0.35, ranks: [5, 15, 35, 70, 120], gold: 0.1, push: 0.01, more: 0.15 },

  // The Book of Deeds: the share of it that is filled, in percent, and the bonus that brings for good. They add up.
  marks: [[10, { gold: 0.1 }], [25, { all: 0.03 }], [50, { work: 0.15 }], [100, { all: 0.1 }]] as [number, { gold?: number; all?: number; work?: number }][],

  // The wardrobe: the share of all items he has found, in percent, and the bonus that brings for good. They add up. outfits: how many he can keep.
  wardrobe: { outfits: 5, marks: [[10, { chest: 0.15 }], [25, { push: 0.05 }], [50, { all: 0.03 }], [75, { push: 0.1 }], [100, { all: 0.05 }]] as [number, { chest?: number; push?: number; all?: number }][] },

  // The store. Gems come from the daily chest and from bosses. Shields and pauses may never touch Power, chests or the leaderboard.
  // big: every so many daily chests, one holds more. hold: how many can be bought ahead. Earned ones have no limit.
  // Clan battles (war.ts). usual: the most full days a week that are asked of anybody. hours: what a chest holds, and win how much more after a victory. ranks: gems for reaching each rank in a season, Iron to Undying.
  // ends: gems for ending a season there. faithful: how many of its eight battles somebody has to fight in for that and for the frame.
  war: { usual: 5, hours: 6, win: .5, ranks: [0, 0, 10, 20, 30, 50], ends: [0, 0, 0, 30, 60, 100], faithful: 4 },
  shop: false as boolean, // whether gems can be spent yet. Until then the store says that it is coming, its tab is hidden (lib/flags.ts), and streaks earn every token
  // What gems are spent on: the price of each gem on a pet's collar, and of each on the jewel of a profession. help: how much more a pet helps with each.
  // mixed: more timber beside another kind. rare: likelier rare fish. The lamp of the mine shows one find on every floor for each.
  jewels: { collar: [30, 60, 90, 120, 150], tool: [60, 120, 180], help: 0.2, mixed: 0.1, rare: 0.5 },
  // Supporter packs (patron.ts), hidden with the store. days: how long someone has played, and how many full days of habits, before they are mentioned. packs: points in each.
  // tiers: the points each takes, and what it adds. Only things that save time or bring a little more, never an attribute, a chest, a gem or a shield.
  patron: { days: 7, packs: { fire: 5, banner: 15, keep: 30 }, tiers: [[5, { gold: 0.1 }], [15, { haggle: 0.1, away: 4 }], [20, { work: 0.1, tools: 0.1 }], [30, { forge: 0.1, thrift: 0.1 }], [45, { scholar: 0.1, delve: 0.1 }], [50, { pals: 0.1, boots: 0.5 }]] as [number, Partial<Record<'gold' | 'haggle' | 'away' | 'work' | 'tools' | 'forge' | 'thrift' | 'scholar' | 'delve' | 'pals' | 'boots', number>>][] },
  gems: { daily: 10, big: 30, every: 7, boss: 5 },
  // Inviting friends (invite.ts). packs: gems for each mark a friend's streak passes, in days. friends: how many of them bring gems. plate: how many with a week in a row it takes for the Herald's nameplate.
  // guest: what the one who was invited gets, once, for the first mark of their own.
  // Five friends who stay a month are worth about nine weeks of daily chests. The marks stand in the database too (private.mark_of).
  invite: { packs: { 3: 20, 7: 40, 30: 100 } as Record<number, number>, friends: 10, plate: 5, guest: { mark: 3, gems: 20 } },
  shield: { every: 7, price: 100, hold: 3, start: 2 }, // start: a present for everybody, once. The rest is earned with each week of a streak. Saves one missed day, or starts the skill tree over
  pause: { every: 30, price: 250, hold: 2, days: 3 }, // earned with each month of a streak. Holds every streak for a few days, or changes people or side
  rest: 30, // days of planned rest in a calendar year. It is free: streaks wait, and nothing grows
  skip: 2, // how often one habit can be skipped in a calendar month
  rescue: 3, // the shortest streak worth asking about, in days
  swordDays: [7, 30, 100],
  combos: [['Woodcutter', 1], ['Boomerang', 1], ['Whirlwind', 2], ['Needlepoint', 4], ['Skyfall', 6], ['Earthbreaker', 9], ['Moonrise', 12], ['Tempest', 16]] as [string, number][]
}
