/* All the walks at once, the one on a pretend phone also in the version for Google Play, and a look whether any monster is cut off. Prints only what went wrong, or one line each.
     npm run smoke:all                 everything on this computer
     npm run smoke:all -- --part 1/4   a quarter of it. The release checks run the four quarters on four computers */
import { spawn } from 'node:child_process'
import { arg } from './run.mjs'
const DRAWN = ['stages', 'laps', 'moments', 'foes', 'realms', 'aligned', 'fills', 'faces']
// Only one dev server can run in a folder, so two of these at once would share it, and the first one done would take it from the other.
let drawing = Promise.resolve()
const run = w => DRAWN.includes(w[0]) ? drawing = drawing.then(() => walkOne(w)) : walkOne(w)
const walkOne = ([walk, ...more]) => new Promise(r => { let out = ''; const t = Date.now(), p = spawn('node', DRAWN.includes(walk) ? ['tools/art.mjs', walk] : ['tools/smoke.mjs', '--walk', walk, ...more]); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', code => { const name = [walk, ...more].join(' '); console.log(code ? `\n${name} failed\n${out}` : `${String(Math.round((Date.now() - t) / 1000)).padStart(4)}s  ${name}`); r(code ? { name, out } : null) }) })
const small = ['--narrow', '--big'], large = ['--big', '200'], SPEED = [['speed'], 40]
// Each with the seconds it takes, the longest first. They only decide who does what, so they need not be exact.
const ALL = [
  // A made-up language shows what is still only said in English, a real one with long words shows what does not fit. The game has so many screens that two share them.
  [['words-game', '--lang', 'xx', '--half', '1'], 70], [['words-game', '--lang', 'xx', '--half', '2'], 70], [['words-game', '--lang', 'de', ...small, '--half', '1'], 70], [['words-game', '--lang', 'de', ...small, '--half', '2'], 70],
  [['feel', '--access'], 75], [['feel', ...small], 70], [['first', '--access'], 90], [['first', ...small], 85], [['first', ...large], 85], [['first', '--still'], 60],
  [['new', '--access'], 80], [['desk', '--wide', '--access'], 85], [['old', '--access'], 88], [['carried', '--access'], 20], [['lab'], 50], [['words', '--lang', 'xx'], 50], [['words', '--lang', 'ru', ...small], 50], [['sound'], 45], [['pets', '--access'], 65], [['pets', ...small], 58], [['chapters', '--access'], 50], [['chapters', ...small], 40], [['stances', '--access'], 58], [['stances', ...small], 50], [['boss', '--access'], 45], [['boss', ...small], 40], [['boss', ...large], 42], [['menus', ...small], 40], [['tips', ...small], 75], [['ranks', '--access'], 38], [['clans', '--access'], 62], [['clans', ...small], 55],
  [['builds', '--access'], 50], [['builds', ...small], 45], [['dungeons', '--access'], 42], [['dungeons', ...small], 35], [['store', '--access'], 28], [['store', ...small], 24], [['packs', '--access'], 35], [['packs', '--lang', 'de', ...small], 30], [['habits', '--access'], 24], [['timer', '--narrow', '--big', '--access'], 45], [['faults'], 15], [['google'], 15], [['iphone', '--access'], 25], [['move', ...small], 40], [['android'], 40], [['android', '--play'], 40], [['android', '--still'], 14], [['swap', ...small, '--access'], 35], [['swap', '--wide'], 32], [['upgrade', ...small, '--access'], 30], [['upgrade', ...large], 30], [['upgrade', '--wide'], 30], [['upgrade', '--play', '--access'], 25], [['foes'], 10], [['stages'], 20], [['moments'], 25], [['aligned'], 10], [['fills'], 20], [['faces'], 15], [['realms'], 5],
  [['foe', ...small, '--access'], 60], [['foe', '--wide'], 52], [['foe', ...large], 55], [['story', ...small, '--access'], 50], [['camp', ...small, '--access'], 20], [['camp', '--wide', '--access'], 20], [['camp', ...large], 20],
  [['back', ...small, '--access'], 70], [['back'], 60], [['back', '--wide'], 60], [['back', ...large], 65],
  [['habit', ...small, '--access'], 50], [['habit', '--wide', '--access'], 50], [['habit', ...large], 50], [['habit', '--light', '--access'], 50],
  [['friends', '--access'], 90], [['friends', '--lang', 'de', ...small], 72], [['friends', '--wide'], 68], [['friends', ...large], 88],
  [['workshop', ...small, '--access'], 30], [['workshop', '--wide'], 25], [['march', ...small, '--access'], 52], [['march', '--wide'], 45], [['oath', ...small, '--access'], 52], [['oath', '--wide'], 45], [['wardrobe', ...small, '--access'], 30], [['wardrobe', '--wide'], 28], [['wardrobe', ...large], 28], [['chase', ...small, '--access'], 50], [['seek', ...small, '--access'], 50], [['chase', '--wide'], 42], [['seek', '--wide'], 42], [['artifact', ...small, '--access'], 65], [['artifact', '--wide'], 60], [['artifact', ...large], 60], [['rivals', ...small, '--access'], 52], [['rivals', '--wide'], 45], [['weekly', ...small, '--access'], 30], [['keep', ...small, '--access'], 40], [['keep', '--wide'], 35], [['chronicle', ...small, '--access'], 40], [['chronicle', '--wide'], 35], [['laps', ...small, '--access'], 50], [['laps', '--wide'], 45], [['hunt', ...small, '--access'], 35], [['hunt', '--wide'], 32], [['hunt', ...large], 32], [['weekly', '--wide'], 25], [['invite', ...small, '--access'], 32], [['invite', '--wide'], 28], [['invite', ...large], 32],
  // The largest text a phone offers, where pages are laid out another way (src/big.css), and the light theme.
  [['new', ...large], 70], [['old', ...large], 70], [['menus', ...large], 45], [['chapters', ...large], 42], [['ranks', ...large], 34], [['clans', ...large], 56], [['pets', ...large], 58], [['menus', '--light', '--access'], 50], [['habits', '--light', '--access'], 24]
]
const [part, parts] = (arg('part') || '1/1').split('/').map(Number); if (!(part >= 1 && part <= parts)) { console.error('Say which part: --part 1/4'); process.exit(1) }
// The first part also measures the speed, and nothing else can run meanwhile, so that counts for each of its places. Then every walk goes to whoever has the least to do.
const AT_ONCE = parts > 1 ? 4 : 8, load = Array.from({ length: parts }, (_, i) => i ? 0 : SPEED[1] * AT_ONCE), left = []
for (const [walk, secs] of ALL) { const i = load.indexOf(Math.min(...load)); load[i] += secs; if (i === part - 1) left.push(walk) }
// Measured on its own, because the others would slow it down.
const failed = []; const keep = async walk => { const bad = await run(walk); if (bad) failed.push([walk, bad]) }
if (part === 1) await keep(SPEED[0])
// Only a few at a time: with all of them at once a small computer is too busy to answer in time, and a walk fails that has nothing wrong.
const next = async () => { while (left.length) await keep(left.shift()) }
await Promise.all(Array.from({ length: AT_ONCE }, next))
// A busy computer can still trip a walk up. So in the release checks each one that failed gets a second go with the computer to itself: a real fault fails again.
// What only failed once is still said out loud, because it can be a fault that comes at random.
let broken = failed.length
if (process.env.CI && failed.length && failed.length <= 3) for (const [walk, { name, out }] of failed) if (!await run(walk)) { broken--; console.log(`::warning title=${name} failed once and then passed::${out.split('Problems:')[1]?.trim().replace(/\s*\n/g, ' ').slice(0, 400) ?? 'See the log'}`) }
process.exit(broken ? 1 : 0)
