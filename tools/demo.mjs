/* A video of a whole playthrough, to watch before a release candidate: a new player's first day, then the middle and the end of the game, about 2 to 3 minutes with sound.
     npm run demo                      the app as it is here (builds it first)
     npm run demo -- --tag v1.35.90    a version that is already out
     npm run demo -- --only middle     one act, for trying a changed step: first, chapter, middle or end
   Writes out/demo/playthrough-<version>.mp4, and a .md beside it with every step, when it is in the video and whether it worked.
   A step that does not work stays in the video with a red bar, the rest of its act is left out, and the command ends with an error. */
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { arg, browser, serve, stop } from './run.mjs'
import { film, SIZE } from './film.mjs'

// ---- which app
const run = (cmd, args, o = {}) => { const r = spawnSync(cmd, args, { encoding: 'utf8', ...o }); if (r.status) { console.error(`${cmd} ${args.join(' ')}\n${r.stdout}${r.stderr}`); stop(1) } return r.stdout.trim() }
const tag = arg('tag'), CACHE = resolve(`node_modules/.cache/demo-${process.pid}`); mkdirSync(CACHE, { recursive: true }); mkdirSync('out/demo', { recursive: true })
if (tag !== null && !/^v\d+\.\d+\.\d+$/.test(tag)) { console.error('Say which version, such as --tag v1.35.90'); stop(1) }
let src = resolve('.')
if (tag) {
  src = `${CACHE}/app`; run('git', ['fetch', '-q', 'origin', 'tag', tag, '--no-tags']); run('git', ['worktree', 'add', '-q', '--detach', src, tag])
  if (readFileSync(`${src}/package-lock.json`, 'utf8').replace(/"version": "[\d.]+"/, '') === readFileSync('package-lock.json', 'utf8').replace(/"version": "[\d.]+"/, '')) symlinkSync(resolve('node_modules'), `${src}/node_modules`); else run('npm', ['ci'], { cwd: src })
}
const sha = run('git', ['rev-parse', '--short', 'HEAD'], { cwd: src }), version = tag ? tag.slice(1) : `${JSON.parse(readFileSync('package.json', 'utf8')).version}-${sha}`
run('node', ['node_modules/vite/bin/vite.js', 'build', '--outDir', `${CACHE}/dist`, '--emptyOutDir'], { cwd: src, env: { ...process.env, APP_VERSION: version, STORE: '' } })
const url = await serve('preview', `${CACHE}/dist`), b = await browser()

// ---- hands
const page = await b.newPage({ viewport: { width: SIZE.width, height: SIZE.height }, deviceScaleFactor: SIZE.scale, hasTouch: true, isMobile: true, serviceWorkers: 'block', colorScheme: 'light' }), errors = []
page.setDefaultTimeout(12000); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text().slice(0, 300)) })
await page.route(/api\.github\.com|supabase\.co/, r => r.abort())
// The button of the test lab is not part of what players see, and neither is anything that waits behind a flag.
await page.addInitScript(() => localStorage.setItem('streakbound-flags', 'none'))
// What opens by itself on a first visit belongs in the first act, and would stand in the way of the others.
const calm = on => page.evaluate(on => on ? localStorage.setItem('streakbound-calm', '1') : localStorage.removeItem('streakbound-calm'), on)
await page.addInitScript(() => { if (/debug/.test(location.search)) localStorage.setItem('streakbound-calm', '1') })
await page.addInitScript(() => addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: '.lab-dock { opacity: 0 !important; pointer-events: none !important }' }))))
/** How long the film rests on what it shows: less when it runs over 3 minutes. */
const PACE = .7
const reel = await film(page, `${CACHE}/reel`), wait = ms => page.waitForTimeout(ms > 350 ? ms * PACE : ms), button = (name, o) => page.getByRole('button', { name, ...o }).first(), dialog = () => page.getByRole('dialog').last()
/** Goes to something as a person would: scroll there, look, tap. */
const show = async (what, block = 'center') => { await what.waitFor(); if (await what.evaluate((e, block) => { const r = e.getBoundingClientRect(); if (block === 'center' && r.top > 60 && r.bottom < innerHeight - 90) return false; e.scrollIntoView({ block, behavior: 'smooth' }); return true }, block)) await wait(650) }
const tap = async (what, then = 700) => { const l = typeof what === 'string' || what instanceof RegExp ? button(what) : what; await show(l); await wait(250); await l.click(); await wait(then) }
const top = async () => { await page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await wait(500) }, roam = async (y, then = 900) => { await page.evaluate(y => scrollBy({ top: y, behavior: 'smooth' }), y); await wait(then) }
const type = async (box, text) => { await box.click(); await box.pressSequentially(text, { delay: 45 }) }
const close = async () => { await page.keyboard.press('Escape'); await wait(400) }, back = () => tap('Back', 450)
const tab = (name, then = 900) => tap(page.locator('nav').getByRole('button', { name }), then), tile = async (name, then = 1100) => { await tap(page.locator('.gtiles').getByRole('button', { name: new RegExp('^' + name) }), then); await page.locator('.page').waitFor() }, page2 = async (name, then = 1500) => { await tap(page.locator('.tiles').getByRole('button', { name }), then) }
/** A guide that opens by itself on the first visit. */
const guide = async (ms = 1500) => { const g = page.locator('.pop'); await g.waitFor({ timeout: 1500 }).then(async () => { await wait(ms); await page.keyboard.press('Escape'); await g.waitFor({ state: 'detached' }); await wait(300) }, () => {}) }
/** Waits until a chest has shown everything that was in it. */
const unseal = async () => { await tap('Open the chest', 0); await page.locator('.trove.at-done').waitFor({ timeout: 25000 }); await wait(300); await page.locator('.donning').waitFor({ state: 'detached', timeout: 6000 }); await wait(1200) }

// ---- the test lab, always off camera
const lab = page.getByRole('dialog', { name: 'Test lab' }), tools = async (t, f) => { await page.locator('.lab-dock').dispatchEvent('click'); await lab.getByRole('radio', { name: t }).click(); await wait(200); await f(n => lab.getByRole('button', { name: n }).first().click()); await wait(200); await page.keyboard.press('Escape'); await lab.waitFor({ state: 'detached' }); await wait(300) }
const load = async (profile, people = 'human') => {
  await page.goto(`${url}?debug`); await page.locator('.lab-dock').waitFor({ state: 'attached' }); if (!await lab.count()) await page.locator('.lab-dock').dispatchEvent('click'); await lab.waitFor(); await lab.getByRole('radio', { name: 'Profiles' }).click(); await page.getByLabel('People').selectOption(people)
  await Promise.all([page.waitForEvent('load', { timeout: 60000 }), lab.getByRole('button', { name: `Load ${profile}` }).click()]); await page.locator('nav').waitFor(); await wait(2500)
}

// ---- the story. Each act starts from a state of its own, so one that breaks does not take the next with it. Say what is seen in a few words: they stand above the picture.
/** A habit of one's own, on a timer. */
const own = async () => { await type(page.getByLabel('Make your own'), 'Read'); await page.keyboard.press('Enter'); await wait(500); await tap(dialog().getByRole('button', { name: /^How much/ }), 400); await tap(dialog().getByRole('radio', { name: 'Time it' }), 900); await tap('Add habit', 500) }
const ACTS = [
  { id: 'first', name: 'Day one', says: 'A new player, from the first start', ready: async () => { await page.goto(url); await calm(false); await page.locator('.welcome').waitFor(); await wait(800) }, steps: [
    ['First start', async () => { await wait(1600) }],
    ['Create a hero', async () => { await tap('Create your hero', 700); await page.getByRole('heading', { name: 'Create your hero' }).waitFor(); await wait(900); await tap(page.getByRole('radio', { name: /Relentless/ }), 900); await tap(page.getByRole('radio', { name: 'Orc' }), 1000); await tap(/^Create an? /, 600); await tap(/^Fight as an? /, 0); await page.locator('.picking').waitFor(); await wait(300) }],
    ['Choose habits', async () => {
      const idea = async (area, name) => { await tap(page.getByRole('radio', { name: area, exact: true }), 350); await tap(page.locator('.from').getByRole('button', { name, exact: true }), 600); await tap('Add habit', 450) }
      await idea('Move', 'Stretch'); if (await dialog().getByText('When will you do it?').count()) { await wait(1200); await tap('Right now', 500) }
      await idea('Move', 'Gym'); await idea('Eat and drink', 'Log my food'); await own()
      await tap('Continue', 700)
    }],
    ['Calorie target', async () => { await top(); await type(page.locator('.welcome input').first(), '80'); await roam(260, 700); await tap(page.getByRole('button', { name: /^(Use this target|Skip for now)$/ }).last(), 300) }],
    ['Today, with the fight', async () => { await page.locator('.app').waitFor(); await wait(2200) }],
    ['The hero’s chest', async () => { if (await button('Open chest').count()) { await tap('Open chest', 500); await unseal(); if (await button('Wear it').count()) await tap('Wear it', 2200); await tap('Done', 900) } }],
    ['Finish the first habit', async () => { await tap(page.getByRole('checkbox', { name: 'Stretch' }), 500); await top(); await page.locator('.hurry').waitFor({ state: 'detached', timeout: 30000 }); await wait(700); await calm(true) }],
    ['Time a habit', async () => { await tap('Start the timer, Read', 1800); await tap('Pause the timer, Read', 700) }],
    ['Open the first chests', async () => { await tap(/Open \d+ chests?/, 500); await unseal(); if (await button('Open the next').count()) { await tap('Open the next', 300); await page.locator('.trove.at-done').waitFor({ timeout: 25000 }); await wait(1000) } await page.keyboard.press('Escape'); await wait(500) }],
    ['Log a meal', async () => { await tap('Log food', 900); await tap('Type', 500); await type(dialog().locator('textarea'), 'Two eggs on toast'); await tap('Work out calories', 1000); await tap(/^Save .* kcal/, 1300) }],
    ['The game side', async () => { await tab('Game', 2200); await roam(420, 1000) }],
    ['The settings, from the game', async () => { await top(); await tap('Settings', 1100); await back(); await page.locator('.camp').waitFor() }],
    ['Put on what was found', async () => { await tile('Gear'); await tap(/^Wear strongest/, 1300); await back() }]
  ] },
  { id: 'chapter', name: 'The first evening', says: 'Bosses, and Ascension', ready: async () => { await load('Third boss', 'orc'); await tools('Hero', p => p('Next boss')); await tab('Game', 1500) }, steps: [
    ['A boss fight', async () => { await page.locator('.duel').waitFor(); await wait(2800) }],
    ['Losing to a boss, and going back', async () => { await page.locator('.odds').waitFor({ timeout: 15000 }); await wait(1300); await tap('Fight again', 1800) }, async () => { await tools('Hero', async p => { for (let i = 0; i < 6; i++) await p('Next boss') }); await page.locator('.duel').waitFor(); await wait(1500); await tools('Hero', p => p('Lose to this boss')) }],
    ['Ascend for feathers', async () => { await tile('Ascension', 600); await guide(1500); await tap('Ascend', 900); await tap(dialog().locator('footer').getByRole('button', { name: 'Ascend' }), 0); await page.getByRole('tab', { name: 'Skill tree', selected: true }).waitFor(); await wait(900) }, () => tools('Hero', p => p(/^Ascension \d/))],
    ['Learn the first skill', async () => { await tap(page.locator('[data-node=fury-s]'), 700); await tap(/^Learn/, 1500); await back(); await wait(1800) }]
  ] },
  { id: 'middle', name: 'Two weeks in', says: 'The middle of the game', ready: async () => { await load('All three professions', 'elf'); await tools('Hero', async p => { await p('20 keys'); await p('20 strikes and bait, grown trees'); await p('20 treats'); await p(/^Fishing \d/) }) }, steps: [
    ['A day with every habit done', async () => { for (const c of await page.getByRole('checkbox', { checked: false }).all().then(l => l.slice(0, 5).reverse())) await tap(c, 200); await top(); await wait(1300) }],
    ['The daily chest', async () => { await tap(/Open the daily chest/, 500); await unseal(); await close() }],
    ['Calendar and trends', async () => { await page2(/^Calendar/, 1200); await back(); await page2(/^Trends/, 800); await roam(500, 700); await back() }],
    ['Mining', async () => { await tab('Game', 700); await tile('Professions', 500); await guide(1300); for (let i = 0; i < 3; i++) await tap(page.locator('.rockface .block').nth(3 + i * 2), 300) }],
    ['Woodcutting', async () => { await top(); await tap(page.getByRole('tab', { name: /^Woodcutting/ }), 500); await guide(800); for (let i = 0; i < 3; i++) await tap(page.locator('.plot.ripe').first(), 250); await wait(700) }],
    ['Fishing', async () => { await top(); await tap(page.getByRole('tab', { name: /^Fishing/ }), 500); await guide(800); await tap(/^Cast/, 0); await button('Pull!').waitFor(); await wait(700); await button('Pull!').click({ force: true, timeout: 500 }).catch(() => { /* too late: the fish comes in by itself, only smaller */ }); await page.locator('.waterside .catch').waitFor(); await wait(1500); await back() }],
    ['A dungeon run', async () => { await tile('Dungeons', 900); await tap(/^Enter /, 700); const r = page.locator('.delve'); for (let i = 1; i <= 3; i++) { await r.getByText(`Room ${i} of 3`).waitFor(); await wait(200); await tap(r.locator('.offer').first(), 200) } await r.locator('.outcome').waitFor({ timeout: 20000 }); await wait(1000); await tap('Done', 300); await back() }],
    ['Pets', async () => { await tile('Pets', 900); const met = page.getByRole('dialog', { name: 'A new pet' }); await wait(400); while (await met.count()) await tap(met.getByRole('button', { name: 'Walk with me' }), 700); await tap(/^Feed to level/, 1000); await back(); await top(); await wait(900) }],
    ['Workshop', async () => { await tile('Training', 700); await tap(page.getByRole('tab', { name: 'Workshop' }), 1500); await back() }]
  ] },
  { id: 'end', name: 'The end of the game', says: 'Level 60, with everything open', ready: async () => { await load('Everything maxed', 'ogre'); await tab('Game', 2500) }, steps: [
    ['The fight, fully geared', async () => { await wait(2500) }],
    ['Legendary gear', async () => { await tile('Gear', 1800); await tap(/^Melee: /, 1300); await close(); await back() }],
    ['Weapon spells', async () => { await tile('Spells', 1500); await back() }],
    ['The whole skill tree', async () => { await tile('Ascension', 700); await tap(page.getByRole('tab', { name: 'Skill tree' }), 1000); await tap('Further away', 500); await tap('Further away', 1300); await back() }],
    ['The Book of Deeds', async () => { await tile('Book of Deeds', 1400); await roam(450, 900); await back() }],
    ['The journey', async () => { await tile('Journey', 1500); await back() }],
    ['Back after eight hours away', async () => { await page.getByRole('dialog', { name: 'While you were away' }).waitFor(); await wait(2000); await tap('Carry on', 500) }, async () => { await page.locator('.lab-dock').dispatchEvent('click'); await lab.getByRole('radio', { name: 'Time' }).click(); await lab.getByRole('button', { name: '8 hours' }).click(); await page.getByRole('dialog', { name: 'While you were away' }).waitFor(); await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) if (d.querySelector('.lab-tools')) d.style.opacity = 0 }) }],
    ['The last boss', async () => { await top(); await page.locator('.duel').waitFor(); await wait(3500) }, async () => { if (await lab.count()) { await page.keyboard.press('Escape'); await wait(400) } await tools('Hero', p => p('Next boss')); }]
  ] }
]

// ---- filming
const only = arg('only'), acts = ACTS.filter(a => !only || a.id === only), all = acts.flatMap(a => a.steps).length, done = [], chapters = [], html = s => s.replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`)
if (!acts.length) { console.error('There is no such act: ' + ACTS.map(a => a.id).join(', ')); stop(1) }
const bar = (a, n, title, bad) => `<div style="height:${SIZE.bar}px;padding:0 16px;display:flex;align-items:center;gap:14px;background:${bad ? '#a3202c' : '#0c1733'}"><b style="font-size:32px;color:#ffd45c;min-width:42px">${n}</b><div style="flex:1"><b style="font-size:21px;line-height:1.15;display:block">${html(title)}</b><small style="font-size:13px;color:${bad ? '#fff' : '#b9c3f0'}">${bad ? 'This step did not work' : html(a.name)}</small></div><small style="color:#93a0e0;font-size:12px">${html(version)}</small></div>`
const card = (h, sub, more = '') => `<div style="height:100%;padding:0 28px;display:flex;flex-direction:column;justify-content:center;gap:12px"><h1 style="font-size:42px;line-height:1.1;color:#ffd45c">${html(h)}</h1><p style="font-size:19px">${html(sub)}</p>${more}</div>`
let n = 0
for (const a of acts) {
  chapters.push({ name: a.name, take: reel.takes.length }); reel.card(card(a.name, a.says, a === acts[0] ? `<p style="color:#93a0e0">Streakbound ${html(version)}</p>` : ''), 1.3)
  let broken = null; try { await a.ready() } catch (e) { broken = e }
  for (const [title, f, before] of a.steps) {
    const step = { n: ++n, act: a.name, title, ok: false }; done.push(step); if (broken) { if (!a.told) { a.told = true; step.why = String(broken.message ?? broken).split('\n')[0]; step.take = reel.takes.length; await reel.take(bar(a, n, title, true), () => wait(2500)) } else step.why = 'left out, because an earlier step did not work'; console.log(`✕ ${n} ${title}: ${step.why}`); continue }
    const was = errors.length
    try { await before?.(); step.take = reel.takes.length; await reel.take(bar(a, n, title), f); step.ok = errors.length === was; if (!step.ok) step.why = 'script error: ' + errors[was] } catch (e) {
      broken = e; a.told = true; step.why = String(e.message ?? e).split('\n').slice(0, 4).join(' ').replace(/\x1b\[\d+m/g, '').slice(0, 300); step.take = reel.takes.length; await page.screenshot({ path: `out/demo/failed-${n}.png` }).catch(() => {}); await reel.take(bar(a, n, title, true), () => wait(2500)) }
    console.log(`${step.ok ? '✓' : '✕'} ${n} ${title}${step.why ? ': ' + step.why : ''}`)
  }
}
const bad = done.filter(d => !d.ok); reel.card(card(bad.length ? `${done.length - bad.length} of ${done.length} steps worked` : `All ${done.length} steps worked`, bad.length ? 'These did not:' : 'No script errors along the way', `<p style="font-size:17px">${bad.slice(0, 12).map(d => html(`${d.n} ${d.title}`)).join('<br>')}</p>`), 2.5)
const to = `out/demo/playthrough-${version}${only ? '-' + only : ''}.mp4`, r = await reel.cut(b, to, chapters), clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, fps = [...r.fps].sort((x, y) => x - y)
writeFileSync(to.replace('.mp4', '.md'), `# Playthrough of Streakbound ${version}\n\n${bad.length ? `**${bad.length} of ${done.length} steps did not work.**` : `All ${done.length} steps worked, without script errors.`} ${clock(r.secs)} long, from commit ${sha}.\n${acts.map(a => `\n## ${a.name}\n\n${done.filter(d => d.act === a.name).map(d => `- ${d.ok ? '✓' : '✕'} ${d.take === undefined ? '' : `${clock(r.starts[d.take])} `}${d.n}. ${d.title}${d.why ? ` (${d.why})` : ''}`).join('\n')}\n`).join('')}`)
console.log(`\n${to}  ${clock(r.secs)}, ${done.length - bad.length} of ${all} steps worked, ${fps[0].toFixed(0)} to ${fps.at(-1).toFixed(0)} pictures a second, loudest ${r.heard.toFixed(2)}`)
const off = []; if (!only && (r.secs < 110 || r.secs > 190)) off.push(`It should be 2 to 3 minutes long, it is ${clock(r.secs)}`); if (r.heard < .02) off.push('It has no sound'); for (const o of off) console.error(o)
await b.close(); if (tag) spawnSync('git', ['worktree', 'remove', '--force', src]); rmSync(CACHE, { recursive: true, force: true }); stop(bad.length || off.length ? 1 : 0)
