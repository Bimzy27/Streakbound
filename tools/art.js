/* The page behind `npm run art`. Draws straight from the source, so a changed drawing can be seen without playing up to it. */
import '@fontsource/lilita-one'
import { Fight } from '/src/game/art/fight.js'
import { auraPieces, speak } from '/src/game/art/artifact.js'
import { FOE, LAIR, WEAK } from '/src/game/art/figure.js'
import { Duel } from '/src/game/art/duel.js'
import { champion } from '/src/game/art/champion.js'
import { rivalsOf } from '/src/game/rules/rivals.ts'
import { Poser } from '/src/game/art/poses.js'
import PIECES from '/src/game/art/pieces.json'
import { duelPieces, grip, heroPieces, lairPieces, LOW, foePieces, need, petPieces, picture, sideOf } from '/src/game/art/painted.js'
import { Rig } from '/src/game/art/rig.js'
import { figure, HEROES } from '/src/game/art/heroes.js'
import { ART as GEAR } from '/src/game/art/gear.js'
import { drawItem } from '/src/game/art/index.js'
import { moves, Pal } from '/src/game/art/pets.js'
import { GY } from '/src/game/art/util.js'
import { sight } from '/src/game/art/scenes.js'
import { REALMS } from '/src/game/art/realms.js'
import { SKILLS, use } from '/src/game/art/skills.js'
import { SIGNATURES } from '/src/game/rules/signature.ts'
import { parried } from '/src/game/art/procs.js'
import { ELEMENTS, SPELLS } from '/src/game/art/spells.js'
import { ICONS } from '/src/game/art/icons.js'
import { TOKENS } from '/src/game/art/tokens.js'
import { Trove } from '/src/game/ui/trove.ts'
import { layers } from '/src/game/ui/chest.ts'
import * as ART from '/src/game/art/index.js'
import { FOCUS } from '/src/game/ui/Items.tsx'
import { faceOf } from '/src/game/ui/Nameplate.tsx'
import { heroCard } from '/src/game/ui/herocard.tsx'
import { HUNTED, ITEMS as CHESTS, STARTER } from '/src/game/rules/items.ts'

document.body.style.cssText = 'margin:0;background:#8fa3b8;display:flex;flex-wrap:wrap;gap:6px'
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; document.body.append(c); return c }
const PAINTED = Object.keys(import.meta.glob('/src/assets/items/*.webp')).map(f => f.replace(/.*\/|\.webp/g, '')), some = r => PAINTED.filter(k => r.test(k))
const ARM = i => ['weapon', 'ranged', 'magic'].includes(i.slot) // whatever the stance, a figure holds it as its weapon
const ITEMS = [...CHESTS, ...HUNTED], CHASED_BODIES = HUNTED.filter(i => i.slot === 'body')
/** The smallest and the biggest, for what would take too long with everyone. */
const PAIR = new URLSearchParams(location.search).has('new') ? ['whisker', 'minotaur'] : ['goblin', 'orc']
const RACES = new URLSearchParams(location.search).has('new') ? ['stoneborn', 'whisker', 'thornwood', 'minotaur', 'troll', 'hollow'] : ['human', 'dwarf', 'elf', 'orc', 'goblin', 'ogre'], SET = n => Object.fromEntries(ITEMS.filter(i => i.realm === n).map(i => [i.slot === 'ring' ? 'ring1' : i.slot === 'trinket' ? 'trinket1' : ARM(i) ? 'weapon' : i.slot, i.id])), FIRST = [{ weapon: 'runeblade' }, { weapon: 'knight', off: 'of-kite' }, { weapon: 'bo-long' }, { weapon: 'st-moon' }]
const has = id => ITEMS.some(i => i.id === id), arms = [FIRST[0], FIRST[1], ...['Bow', 'Staff', 'Dagger'].map(t => ({ weapon: ITEMS.find(i => i.type === t && ARM(i) && i.realm === undefined)?.id }))].filter(x => has(x.weapon))
const hero = (race, gear) => { const f = figure(race, gear); return new URLSearchParams(location.search).has('other') && !f.endsWith('2') ? f + '2' : f }
async function stand(race, gear, realm = 0, size = 330) {
  const c = mk(size, size); await need(heroPieces(hero(race, gear), gear)); const f = new Fight(c, { tier: 1, realm, fixed: 1, app: true, race, gear }), w = f.way; f.E = []; f.P = []; f.word = null; f.shot = [1.45, -6, -66]; f.c = { ...f.c, sw: w === 'bow' ? .1 : f.holdAt, re: w === 'bow' ? 17 : w === 'staff' ? 15 : 9 }
  for (let i = 0; i < 90; i++) f.idle(1 / 60); f.blink = 1; f.draw()
}
async function battle(race, gear, realm, boss, steps = 70) {
  const c = mk(500, 420), side = sideOf(hero(race)); await sight(realm); await need([...heroPieces(hero(race), gear), ...lairPieces(side, realm, true)]); const f = new Fight(c, { fixed: 1, app: true, tier: 1, realm, gear, race, might: 200, moves: ['Woodcutter', 'Whirlwind', 'Skyfall'] }); f.sheet = { miss: .05, dodge: .12, parry: .1, block: .15, health: 480, absorb: .2, dps: 34 }
  f.stage = { wave: 1, part: .4, boss }; f.E = []; f.wave = realm; f.spawn(f.hx + 170); for (let i = 0; i < steps; i++) f.step(1 / 60); f.word = null; f.card = 0; f.draw()
}
/** Does the fist close round the painted handle, or beside it? Gives back how thick the handle is there. */
async function grasp(id) {
  const { ends } = PIECES['w-' + id]; if (!ends) return; const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), i = await createImageBitmap(await (await fetch(`/src/assets/pieces/w-${id}.webp`)).blob()); c.width = c.height = 512; g.drawImage(i, 0, 0, 512, 512); const px = g.getImageData(0, 0, 512, 512).data
  const [a, b] = ends, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[0] - a[0]) / l, v = (b[1] - a[1]) / l, x = a[0] + (b[0] - a[0]) * grip(id), y = a[1] + (b[1] - a[1]) * grip(id), reach = s => { let n = 0; while (n < 200 && px[(Math.round(y + u * n * s) * 512 + Math.round(x - v * n * s)) * 4 + 3] > 90) n++; return n }, off = (reach(1) - reach(-1)) / 2
  if (Math.abs(off) > 8 || !reach(1)) throw Error(`The grip of ${id} is ${off} beside the middle of its handle`)
  return reach(1) + reach(-1)
}
/** The Oath Weapons, which are a look and no items. */
const OATHS = ['blade', 'bow', 'staff'].flatMap(k => [1, 2, 3].map(n => ({ id: `oa-${k}-${n}` }))), ARTIFACTS = ['axe', 'bow', 'staff'].flatMap(k => [1, 2, 3, 4].map(n => ({ id: `aw-${k}-${n}` })))
const SHOWS = {
  /** How big each weapon is beside its hero, large enough to compare outlines and handles: at rest and at the hit, on the smallest and on a human. */
  sizes: async () => { for (const { id } of [...ITEMS.filter(i => i.slot === 'weapon'), ...OATHS.filter(o => /blade/.test(o.id))]) for (const [r, j] of [['goblin', { pose: 'breath', u: .2 }], ['human', { pose: 'breath', u: .2 }]]) { const c = mk(250, 270), side = hero(r), gear = { ...STARTER, weapon: id }; await need(heroPieces(side, gear)); const f = new Poser(), g = f.g = c.getContext('2d'); Object.assign(f, { hero: side, gear, buff: { swift: 0, fuel: 0 }, tier: 1 }); f[j.pose](j); const p = f.pose(); g.setTransform(1.4, 0, 0, 1.4, 80, 255); g.translate(-p.x, -262); f.man(p); g.setTransform(1, 0, 0, 1, 0, 0); g.fillText(id, 4, 12) } },
  /** The picture a player shares: every people, from rags to legend, with and without a name, a streak, a seal and a place in every realm. */
  cards: async () => {
    document.head.append(Object.assign(document.createElement('base'), { href: '/' })) // the logo lies beside the app's own page
    await document.fonts.load("20px 'Lilita One'"); const p = { level: 1, power: 104, wave: 3, streak: 0, best: 0, renown: 100, place: null, joined: '', me: true, book: 0 }, set = n => { const { weapon, ...w } = SET(n); return w }
    for (const [race, side, realm, o] of [['human', 'dawn', 0, { name: 'Hero', worn: STARTER }], ['orc', 'maw', 5, { name: 'Bimzy', level: 48, power: 1284000, streak: 128, book: 50, worn: { ...set(5), weapon: 'runeblade', sigil: 'wolf-2', plate: 'herald' } }], ['elf', 'dawn', 4, { name: 'WWWWWWWWWWWWWWWW', level: 60, power: 98765432, streak: 1000, book: 100, worn: { ...set(4), ranged: 'bo-long', sigil: 'comet', plate: 'herald' } }], ['ogre', 'maw', 6, { name: 'Morwen_x', level: 31, power: 45210, streak: 7, book: 10, worn: { ...set(6), magic: 'st-moon' } }], ['dwarf', 'dawn', 1, { name: 'Dunna', level: 22, power: 9120, streak: 21, worn: { ...set(1), weapon: 'knight', off: 'of-kite' } }], ['goblin', 'maw', 3, { name: '', level: 9, power: 910, streak: 2, worn: { ...set(3) } }]]) { const c = await heroCard(ART, { ...p, race, side, ...o }, { named: !!o.name && o.name !== 'Hero', realm }); c.style.width = '640px'; document.body.append(c) }
  },
  /** The face on a nameplate, large and as small as it is there: every people bare, in rags and in each realm's set, then every helmet. Fails when something worn cannot be seen. */
  faces: async () => {
    const all = ['human', 'dwarf', 'elf', 'orc', 'goblin', 'ogre', 'stoneborn', 'whisker', 'thornwood', 'minotaur', 'troll', 'hollow'], read = c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    const show = async (race, worn, show = true) => { const p = await faceOf(ART, race, undefined, worn); if (show) { const c = mk(132, 132), g = c.getContext('2d'); g.fillStyle = '#4d80d8'; g.beginPath(); g.arc(66, 66, 66, 0, 7); g.fill(); g.clip(); g.drawImage(p, 0, 0) } return read(p) }
    for (const as of ['m', 'f']) for (const r of all) for (const w of [{}, STARTER, ...[0, 1, 2, 3, 4, 5, 6].map(SET)]) await show(r, { ...w, as })
    // How much of the round frame a piece changes, in percent.
    const gone = [], differs = (a, b) => { let n = 0, of = 0; for (let y = 0; y < 132; y++) for (let x = 0; x < 132; x++) if (Math.hypot(x - 66, y - 66) < 66) { const i = (y * 132 + x) * 4; of++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 40) n++ } return n / of * 100 }
    for (const r of PAIR) { const bare = await show(r, {}, false); for (const [slot, least] of [['head', 6], ['body', 4], ['shoulder', 2]]) for (const h of ITEMS.filter(i => i.slot === slot)) { const much = differs(bare, await show(r, { [slot]: h.id }, slot === 'head')); if (much < least) gone.push(`${h.id} on ${r} (${much.toFixed(1)}%)`) } }
    if (gone.length) throw Error('Hardly to be seen on the nameplate: ' + gone.join(', '))
  },
  /** Every race, bare and in a full set. */
  heroes: async () => { for (const r of RACES) await stand(r, {}); for (const [i, r] of RACES.entries()) await stand(r, SET(i)) },
  /** Man and woman of every people side by side: bare, in an open helmet, in a closed one, and in two sets. */
  kin: async () => { for (const gear of [{}, { head: 'icecrown', body: 'squire' }, SET(1), SET(5), { ...SET(3), weapon: 'bo-long', off: undefined }]) for (const r of RACES) for (const as of ['m', 'f']) await stand(r, { ...gear, as }, 0, 330) },
  /** Does everything lie where it belongs? All 24 figures, large, in what the address says: &of=helms, chests, pads, ... and &at=0,12 for a few at a time. */
  fit: async () => {
    const q = new URLSearchParams(location.search), of = q.get('of') || 'bare', [from, to] = (q.get('at') || '0,99').split(',').map(Number), zoom = +(q.get('zoom') || 2), [top, low] = { head: [0, 64], legs: [62, 111], body: [44, 96] }[q.get('part')] || (/arms|artifacts|oaths/.test(of) ? [-44, 116] : [0, 112]), W = top < 0 ? 160 : 96, only = q.get('who')?.split(','), items = q.get('item')?.split(','), jobs = { stand: { pose: 'breath', u: .2 }, run: { pose: 'steps', u: .15 }, run2: { pose: 'steps', u: .65 }, hit: { pose: 'move', n: 'chop', t: .45 }, up: { pose: 'move', n: 'rise', t: .5 }, ...Object.fromEntries(['cast', 'barrage', 'nova', 'comet'].flatMap(n => [.05, .1, .15, .2, .3, .45, .5, .6, .8, .9, .95, 1].map(t => [n + t, { pose: 'move', n, t }]))), ...Object.fromEntries([0, .03, .06, .1, .15, .2, .3].map(secs => ['after' + secs, { pose: 'after', secs, from: { sw: -.38, re: 16, lean: .05, ox: 4, cr: 0, jy: 0, sy: 1, fl: 1, rot: 0, pl: 0 } }])) }, poses = (q.get('pose') || 'stand').split(',')
    const SLOTS = { helms: 'head', chests: 'body', pads: 'shoulder', capes: 'back', gloves: 'hands', belts: 'waist', legs: 'legs', boots: 'feet', necks: 'neck', wrists: 'wrist', offs: 'off' }, known = Object.entries(GEAR).filter(([id, a]) => W > 96 ? PIECES['w-' + id] && !a.held && (of === 'arms' ? !/^(aw|oa)-/.test(id) : id.startsWith(of === 'oaths' ? 'oa-' : 'aw-')) : a.slot === SLOTS[of]).map(([id]) => id).filter(id => !items || items.includes(id))
    // `greaves`: leg armor and boots of each set together, with the chest and the belt that go with them.
    const GREAVES = Object.keys(GEAR).filter(id => id.startsWith('le-')).map(legs => { const n = legs.slice(3), has = (pre, slot) => GEAR[pre + n] ? { [slot]: pre + n } : {}; return { legs, feet: { wool: 'fe-shoes', lion: 'fe-road' }[n] || 'fe-' + n, body: { wood: 'bark', tide: 'tidemail', dust: 'nomad', gloam: 'spore', frost: 'wolf', cinder: 'molten', eclipse: 'starrobe', rags: 'rags', hide: 'scales', rune: 'shadow' }[n] || (GEAR['bd-' + n] ? 'bd-' + n : 'squire'), ...has('wa-', 'waist') } })
    const outfits = of === 'bare' ? [{}] : of === 'rags' ? [STARTER] : of === 'sets' ? [...new Set(CHESTS.map(i => i.realm).filter(r => r !== undefined))].slice(from, to).map(SET) : of === 'greaves' ? GREAVES.slice(from, to) : known.slice(from, to).map(id => ({ [W > 96 ? 'weapon' : SLOTS[of]]: id }))
    const more = Object.fromEntries((q.get('with') || '').split(',').filter(Boolean).map(w => w.split(':')))
    for (const bare of outfits) for (const who of Object.keys(HEROES).filter(h => h !== 'guard' && (!only || only.includes(h)))) for (const at of poses) {
      const gear = { ...bare, ...more }, hide = q.get('hide')?.split(',') || []; if (hide.length && !Rig.prototype.all) { const w = Rig.prototype.all = Rig.prototype.wear; Rig.prototype.wear = function (l, n) { w.call(this, l, hide.some(h => l.startsWith(h)) ? '' : n) } }
      const c = mk(W * zoom, (low - top) * zoom), g = c.getContext('2d'), f = new Poser(), j = jobs[at]; await need(heroPieces(who, gear)); f.g = g; Object.assign(f, { hero: who, gear, buff: { swift: 0, fuel: 0 }, tier: 1 }); f[j.pose](j); const p = f.pose(); g.fillStyle = '#8fa3b8'; g.fillRect(0, 0, c.width, c.height); g.setTransform(zoom, 0, 0, zoom, 42 * zoom, (108 - top) * zoom); g.translate(-p.x, -262); f.man(p); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillText(`${who} ${Object.values(gear)[0] || ''}`, 3, 10)
    }
  },
  /** Fails when a head is not where its helmet or its neck is: every painting of a head has its eyes in one place, and covers the top of every neck, standing and in motion. */
  aligned: async () => {
    const S = 2, face = [-8, -3, 20, 16], names = Object.keys(PIECES), wrong = [], poses = [['breath', { u: .2 }], ['steps', { u: .15 }], ['steps', { u: .65 }], ['move', { n: 'chop', t: .45 }]]; await need(names.filter(n => /-(head|bald|flat)$/.test(n)))
    const look = (n, dx, dy, [x, y, w, h], show) => { const c = show ? mk(w * 6, h * 6) : new OffscreenCanvas(w * S, h * S), g = c.getContext('2d', { willReadFrequently: true }), k = show ? 6 : S, t = PIECES[n]; g.fillStyle = '#888'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, -(x + dx) * k, -(y + dy) * k); g.drawImage(picture(n), t.x, t.y, t.w, t.h); return show ? c : g.getImageData(0, 0, c.width, c.height).data }
    for (const n of names.filter(n => /-(head|flat)$/.test(n))) { const as = n.replace(/-\w+$/, '-bald'); if (!PIECES[as]) continue; const want = look(as, 0, 0, face); let best = [1e12]; for (let x = -7; x <= 7; x += .5) for (let y = -7; y <= 7; y += .5) { const is = look(n, x, y, face); let d = 0; for (let i = 0; i < is.length; i++) d += Math.min(60, Math.abs(is[i] - want[i])); if (d < best[0]) best = [d, x, y] } const off = Math.hypot(best[1], best[2]); if (off > 1.3) wrong.push(`${n} lies ${best[1]}, ${best[2]} beside ${as}`); look(n, 0, 0, face, true); look(as, 0, 0, face, true) }
    const all = Rig.prototype.wear; let only = ''; Rig.prototype.wear = function (l, n) { all.call(this, l, l === only ? n : '') }
    for (const who of Object.keys(HEROES).filter(h => h !== 'guard')) for (const [pose, job] of poses) { await need(heroPieces(who, {})); const part = l => { only = l; const c = new OffscreenCanvas(400, 400), g = c.getContext('2d', { willReadFrequently: true }), f = new Poser(); Object.assign(f, { g, hero: who, gear: {}, buff: { swift: 0, fuel: 0 }, tier: 1 }); f[pose](job); const p = f.pose(); g.setTransform(2, 0, 0, 2, 200 - p.x * 2, 340 - 262 * 2); f.man(p); const d = g.getImageData(0, 0, 400, 400).data; return (x, y) => d[(y * 400 + x) * 4 + 3] > 128 }
      const body = part('body'), head = part('head'); let y = 0, on = []; while (y < 399 && !on.length) { y++; on = [...Array(400).keys()].filter(x => body(x, y)) } on = [...Array(400).keys()].filter(x => body(x, y + 3)); const under = on.filter(x => head(x, y + 3)).length / on.length; if (!on.length || under < .6) wrong.push(`${who} (${pose} ${Object.values(job)[0]}): only ${Math.round(under * 100)}% of the neck is under the head`) }
    Rig.prototype.wear = all; if (wrong.length) throw Error(wrong.join('\n'))
  },
  /** How well each head is joined to its body: every moment of running and of every move, bare. Lists how many units of air are between head and body, or how narrow the place is where they touch. */
  necks: async () => {
    const all = Rig.prototype.wear, out = []; let only = null; Rig.prototype.wear = function (l, n) { all.call(this, l, !only || only.some(o => l.startsWith(o)) ? n : '') }
    const jobs = [...[0, .25, .5, .75].map(u => ['breath', { u }]), ...[0, .15, .3, .45, .6, .8].map(u => ['steps', { u }]), ...['chop', 'rise', 'sweep', 'back', 'spin', 'thrust', 'slam', 'launch', 'flip', 'dash', 'drag', 'toss', 'bash', 'wave'].flatMap(n => [.15, .3, .45, .6, .8].map(t => ['move', { n, t }]))], GEARS = [{}, STARTER, SET(0), SET(3), SET(5)]
    for (const who of Object.keys(HEROES).filter(h => h !== 'guard')) for (const [gi, set] of GEARS.entries()) { const gear = { ...set, head: undefined, back: undefined, shoulder: undefined, neck: undefined }; await need(heroPieces(who, gear)); let gap = 0, thin = 0, worst = ['', 99], list = []
      for (const [pose, job] of jobs) { const f = new Poser(); Object.assign(f, { hero: who, gear, buff: { swift: 0, fuel: 0 }, tier: 1 }); const shot = o => { only = o; const c = new OffscreenCanvas(360, 360), g = f.g = c.getContext('2d', { willReadFrequently: true }); f[pose](job); const p = f.pose(); g.setTransform(2, 0, 0, 2, 180 - p.hd[0] * 2, 180 - p.hd[1] * 2); f.man(p); return g.getImageData(0, 0, 360, 360).data }
        const h = shot(['head']), b = shot(['body', 'chest']); let wide = 0, air = 99; for (let x = 0; x < 360; x++) { let lo = -1; for (let y = 359; y >= 0; y--) if (h[(y * 360 + x) * 4 + 3] > 128) { lo = y; break } if (lo < 0) continue; let hi = -1; for (let y = 0; y < 360; y++) if (b[(y * 360 + x) * 4 + 3] > 128) { hi = y; break } if (hi < 0) continue; const d = (hi - lo) / 2; air = Math.min(air, d); if (d <= -1) wide += .5 }
        if (air > 0) gap++; else if (wide < 9) thin++; const score = air > 0 ? -air : wide; if (score < worst[1]) worst = [`${job.n ?? pose} ${job.t ?? job.u}`, score]; list.push(wide) }
      list.sort((a, b) => a - b); out.push(`${who.padEnd(10)} gear ${gi}: apart ${gap}, hanging by a corner ${thin} of ${jobs.length}; usual width ${list[list.length >> 1]}, worst ${worst[1].toFixed(1)} in ${worst[0]}`) }
    Rig.prototype.wear = all; console.log(out.join('\n'))
  },
  /** Everybody as the page Gear shows him, then the parts an item is shown on. Fails when somebody small looks small there, or a weapon is cut off. */
  fills: async () => {
    const wrong = [], far = new Set(), body = ({ weapon, off, ...w }) => w, KITS = { rags: STARTER, sword: SET(5), bow: { ...body(SET(1)), weapon: 'bo-long' }, staff: { ...body(SET(3)), weapon: 'aw-staff-4' }, axe: { ...body(SET(2)), weapon: 'aw-axe-4' } }
    for (const race of ['human', 'dwarf', 'elf', 'orc', 'goblin', 'ogre', 'stoneborn', 'whisker', 'thornwood', 'minotaur', 'troll', 'hollow']) for (const as of ['m', 'f']) {
      for (const [name, kit] of Object.entries(KITS)) {
        const worn = { ...kit, as }, c = mk(324, 330); await ART.dress(race, worn); const f = ART.stand(c, { race, worn }), high = 105 * ART.sizeOf(race, worn) * f.shot[0] / 320; f.P = []; f.glory = f.shadow = () => {}; f.draw()
        const d = c.getContext('2d').getImageData(0, 0, 324, 330).data, at = (x, y) => d[(y * 324 + x) * 4 + 3] > 60; let cut = false; for (let x = 0; x < 324; x++) cut ||= at(x, 0) || at(x, 329); for (let y = 0; y < 330; y++) cut ||= at(0, y) || at(323, y)
        if (high < .5) wrong.push(`${race} ${as} with ${name} is only ${Math.round(high * 100)}% as high as the picture`); if (cut) wrong.push(`${race} ${as} with ${name} is cut off at the edge`)
      }
      for (const [w, h] of [[336, 196], [170, 190]]) for (const name of ['rags', 'sword']) { const worn = { ...KITS[name], as }, c = mk(w, h); await ART.dress(race, worn); far.add(`${h}: ${ART.stand(c, { race, worn, beside: true }).shot[0].toFixed(2)}`) }
      for (const k of ['head', 'body', 'hands', 'feet']) { const worn = { ...SET(1), as }; const c = mk(180, 130); c.style.alignSelf = 'start'; ART.stand(c, { race, worn, part: FOCUS[k] }) }
    }
    if (far.size !== 2) wrong.push(`peoples next to each other are not shown from equally far away: ${[...far].join(', ')}`)
    if (wrong.length) throw Error(wrong.join('\n'))
  },
  /** From the first day to the last: rags, one outfit for each quality, then the last realms. */
  progress: async () => {
    const SLOT = ['weapon', 'head', 'shoulder', 'body', 'back', 'wrist', 'hands', 'waist', 'legs', 'feet'], of = q => Object.fromEntries(SLOT.map(s => [s, (ITEMS.find(i => i.slot === s && i.rarity === q && i.realm === undefined) || ITEMS.find(i => i.slot === s && i.rarity === q))?.id]).filter(x => x[1]))
    for (const r of ['human', 'orc', 'elf']) { await stand(r, STARTER); for (const q of ['common', 'uncommon', 'rare', 'epic', 'legendary']) await stand(r, of(q)) }
    await battle('human', STARTER, 0, false); await battle('human', of('uncommon'), 1, false); await battle('human', of('epic'), 4, false); await battle('human', SET(6), 6, false)
  },
  /** Every way to fight. */
  /** The items that are chased: each full set on every people, with its own weapons. */
  chased: async () => {
    const one = l => Object.fromEntries(l.map(i => [i.slot, i.id])), tail = i => i.id.split('-')[1], sets = [...new Set(CHASED_BODIES.map(tail))], arms = HUNTED.filter(i => ['weapon', 'ranged', 'magic'].includes(i.slot)), of = s => HUNTED.filter(i => i.slot === s && !sets.includes(tail(i))), heads = of('head'), backs = of('back'), necks = of('neck'), offs = HUNTED.filter(i => i.slot === 'off'); let n = 0
    const draw = async (r, armor) => { const arm = arms[n % arms.length], gear = { ...armor, weapon: arm.id, ...(!arm.two && { off: offs[n % offs.length].id }), neck: necks[n % necks.length].id }; n++; const c = mk(330, 330); await need(heroPieces(hero(r), gear)); const f = new Fight(c, { tier: 1, realm: 1, fixed: 1, app: true, race: r, gear }), w = f.way; f.E = []; f.P = []; f.word = null; f.shot = [2.2, -4, -76]; f.c.sw = w === 'bow' ? .35 : f.holdAt; f.c.re = w === 'bow' ? 16 : w === 'staff' ? 15 : 9; f.t = 2; f.sc = null; for (let i = 0; i < 40; i++) f.idle(1 / 60); f.draw() }
    for (const t of sets) for (const r of RACES) await draw(r, one(HUNTED.filter(i => tail(i) === t && !['off', 'weapon', 'ranged', 'magic', 'neck'].includes(i.slot))))
    for (const [i, h] of heads.entries()) await draw(RACES[i % RACES.length], { ...one(HUNTED.filter(x => tail(x) === sets[i])), head: h.id, back: backs[i % backs.length].id })
  },
  /** Every item on every people. */
  worn: async () => {
    const close = async (race, gear) => { const c = mk(118, 150), side = hero(race); await need(heroPieces(side, gear)); const f = new Poser(), g = c.getContext('2d'); Object.assign(f, { hero: side, gear, buff: { swift: 0, fuel: 0 }, tier: 0 }); f.breath({ u: .2 }); f.g = g; g.setTransform(1.35, 0, 0, 1.35, 62, 142); g.translate(-f.pose().x, -262); f.man(f.pose()) }
    const of = s => ITEMS.filter(i => i.slot === s).map(i => i.id), dagger = { weapon: 'da-shiv' }
    for (const s of ['head', 'off', 'back', 'body', 'shoulder', 'hands', 'legs', 'feet', 'waist', 'neck', 'wrist']) for (const h of of(s)) for (const r of RACES) await close(r, { ...dagger, [s]: h })
  },
  /** Everything that is worn, on the smallest and the biggest, running and striking: where boots, gloves, plates and capes would come loose from the limb under them. Fails when a cape does not stream out behind. */
  moving: async () => {
    const CAPES = ['traveller', 'royal', 'leaf', 'manta', 'icicle', 'flame', 'ba-vein', 'ba-amber', 'ba-wreck'], with0 = { weapon: 'knight', body: 'squire', legs: 'le-wool', feet: 'fe-shoes' }, draw = async (race, gear, job, c) => { const g = c.getContext('2d', { willReadFrequently: true }), f = new Poser(); await need(heroPieces(hero(race), gear)); Object.assign(f, { hero: hero(race), gear, buff: { swift: 0, fuel: 0 }, tier: 1 }); f.g = g; f[job.pose](job); const p = f.pose(); g.setTransform(1.35, 0, 0, 1.35, 78, 150); g.translate(-p.x, -262); f.man(p); return g.getImageData(0, 0, c.width, c.height).data }
    for (const s of ['back', 'feet', 'hands', 'legs', 'shoulder', 'wrist', 'body', 'waist', 'head', 'off']) for (const { id } of ITEMS.filter(i => i.slot === s)) for (const r of PAIR) for (const j of [{ pose: 'breath', u: .2 }, { pose: 'steps', u: .1 }, { pose: 'steps', u: .4 }, { pose: 'move', n: 'chop', t: .3 }, { pose: 'move', n: 'chop', t: .44 }]) {
      const gear = { ...with0, ...(s === 'off' && { weapon: 'da-shiv' }), [s]: id }, on = await draw(r, gear, j, mk(160, 165)); if (!CAPES.includes(id)) continue
      const off = await draw(r, with0, j, Object.assign(document.createElement('canvas'), { width: 160, height: 165 })); let back = 0, front = 0; for (let i = 0; i < on.length; i += 4) if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) + Math.abs(on[i + 3] - off[i + 3]) > 60) i / 4 % 160 < 78 ? back++ : front++
      if (back < (r === 'whisker' ? 550 : 900) || front > back * .12) throw Error(`${id} does not stream out behind the ${r}: ${back} of it behind, ${front} in front`)
    }
  },
  /** Every weapon in the hand: at rest, wound up and at the hit, on the smallest and the biggest. Then every people in a whole outfit through a round of steps and some moves. Fails when a fist would close beside a handle, when a handle is too thick for the fist, when a staff is longer than its hero is tall, when anything longer than a dagger is not held upright in front of him, or when a wrist bends further than it can. */
  held: async () => {
    const pose = async (race, gear, job, z = .8) => { const c = mk(160, 170), side = hero(race); await need(heroPieces(side, gear)); const f = new Poser(), g = f.g = c.getContext('2d'); Object.assign(f, { hero: side, gear, buff: { swift: 0, fuel: 0 }, tier: 1 }); f[job.pose](job); const p = f.pose(); if (job.pose !== 'move' && !LOW.has(gear.weapon) && !/^((oa|aw)-)?bo/.test(gear.weapon) && (p.dy > -.8 || p.dx < .1 || p.hand[0] < p.hd[0] || !p.guard)) throw Error(gear.weapon + ' is not held upright in front of him, clear of his face'); if (f.fore < 1) { const h = f.look(p), long = h.L * f.fore / (1 - grip(gear.weapon)); if (long > 115 || job.pose !== 'move' && h.hand[1] - p.dy * long * grip(gear.weapon) > 266) throw Error(gear.weapon + ' is longer than its hero is tall, or stands in the ground') } g.setTransform(z, 0, 0, z, 80, 160); g.translate(-p.x, -262); f.man(p); for (const [k, v] of Object.entries(f.bends)) { const d = Math.abs(v); if (d > (job.pose === 'move' ? 1 : .62)) throw Error(`The ${k} wrist of ${side} is bent by ${Math.round(d * 57.3)} degrees with ${gear.weapon} (${job.n ?? job.pose} ${job.t ?? job.u})`) } }
    const at = (n, t) => ({ pose: 'move', n, t }), rest = { pose: 'breath', u: .2 }, all = [...ITEMS.filter(ARM), ...OATHS, ...ARTIFACTS]
    // Small icons blown up to a weapon have handles thicker than an arm and lines twice as heavy as the hero's.
    for (const { id } of all) { const wide = await grasp(id); if (!wide) continue; const f = new Poser(); await need(heroPieces(hero('human'), { weapon: id })); Object.assign(f, { hero: hero('human'), gear: { weapon: id }, buff: { swift: 0, fuel: 0 }, tier: 1 }); f.breath({ u: .2 }); const thick = wide * Math.abs(f.arms(f.pose()).sy); if (thick > 20) throw Error(`The handle of ${id} is ${thick.toFixed(1)} thick, more than a fist holds: paint it longer and slimmer`) }
    for (const { id } of all) { const moves = /^((oa|aw)-)?bo/.test(id) ? [at('shot', .4), at('sky', .42)] : /^((oa|aw)-)?(st|wd)/.test(id) ? [at('cast', .42), at('cast', .56)] : [at('chop', .3), at('chop', .44)]; for (const r of PAIR) for (const j of [rest, ...moves]) await pose(r, { weapon: id }, j) }
    for (const gear of [SET, () => ({ weapon: 'runeblade' })]) for (const [i, r] of RACES.entries()) for (const j of [rest, ...[0, .25, .5, .75].map(u => ({ pose: 'steps', u })), at('chop', .3), at('chop', .44), at('rise', .44), at('spin', .5), at('sweep', .3), at('thrust', .44), at('dash', .4)]) await pose(r, { ...gear(i), off: undefined }, j, 1.2)
  },
  /** The artifact weapons in the fight: each form standing, then the last one running and striking, and its big move in two moments. Fails when there is nothing around the last form. */
  artifacts: async () => {
    const race = { axe: 'orc', bow: 'elf', staff: 'goblin' }, W = 330, H = 360
    // The last one of each kind is there twice, the second time with another look over it (rules/wardrobe.ts).
    for (const [id, over] of ARTIFACTS.flatMap(({ id }) => [[id], ...(id.endsWith('4') ? [[id, { axe: 'dragon', bow: 'bo-star', staff: 'st-tree' }[id.split('-')[1]]]] : [])])) {
      const k = id.split('-')[1], realm = { axe: 4, bow: 5, staff: 0 }[k], gear = { ...SET({ axe: 5, bow: 4, staff: 1 }[k]), weapon: over ?? id, ...(over && { aura: id }), off: undefined }, side = hero(race[k]); await sight(realm); await need([...heroPieces(side, gear), ...auraPieces(gear), ...lairPieces(sideOf(side), realm, true)])
      const c = document.createElement('canvas'); c.width = 1100; c.height = 860; const f = new Fight(c, { fixed: 1, app: true, tier: 1, realm, gear, race: race[k], might: 900 }), go = secs => { for (let i = 0; i < secs * 60; i++) { f.word = null; f.step(1 / 60) } }, spawn = f.spawn
      const shoot = () => { f.draw(); const o = mk(W, H); o.getContext('2d').drawImage(c, 0, 100, 696, 760, 0, 0, W, H); return o }
      f.E = []; f.spawn = () => {}; go(1.2); f.pace = 0; go(.4); shoot(); if (!id.endsWith('4')) continue
      const ring = f.P.length; if (!ring) throw Error(id + ' has nothing around it' + (over ? ' under another look' : '')); f.pace = 1; f.spawn = spawn; f.E = []; f.spawn(f.hx + 420); go(.5); shoot(); f.E = []; f.spawn(f.hx + 110); go(.8); shoot(); speak(f); go(.55); shoot(); go(.4); shoot()
    }
  },
  /** The Oath Weapons in the hand of every people, resting and striking. */
  oaths: async () => {
    for (const { id } of OATHS) for (const r of ['human', 'orc', 'goblin', 'elf']) { const c = mk(230, 230), side = hero(r), gear = { ...SET(6), weapon: id, off: undefined }; await need(heroPieces(side, gear)); const f = new Poser(), g = f.g = c.getContext('2d'); Object.assign(f, { hero: side, gear, buff: { swift: 0, fuel: 0 }, tier: 1 }); const j = r === 'human' || r === 'orc' ? { pose: 'breath', u: .2 } : { pose: 'move', n: /bow/.test(id) ? 'shot' : /staff/.test(id) ? 'cast' : 'chop', t: .44 }; f[j.pose](j); const p = f.pose(); g.setTransform(1.2, 0, 0, 1.2, 110, 215); g.translate(-p.x, -262); f.man(p) }
  },
  styles: async () => { for (const a of arms) for (const r of ['elf', 'orc', undefined]) await stand(r, a) },
  /** Every item as its icon. */
  items: async () => { for (const i of ITEMS) await drawItem(mk(104, 104), i.id) },
  /** Relics, progression systems, and what is in the store. */
  icons: async () => { for (const k of [...some(/^(relic|layer|skill|pack|seal)-|^(ascension|patron|gem|key|pause|shield|coin)$/), ...Object.keys(ICONS).filter(k => !PAINTED.includes(k))]) await drawItem(mk(120, 120), k) },
  /** The sigils of the weekly challenge: each of the four steps large, and as small as on a nameplate. */
  sigils: async () => { const l = some(/^sigil-(?!ring)/); for (const n of [150, 34]) for (const s of ['', '-2', '-3', '-4']) for (const k of l) await drawItem(mk(n, n), k + s) },
  /** The pictures of the talents. What they do in the fight is in `talents`. */
  'talent-icons': async () => { for (const k of some(/^tal-/)) await drawItem(mk(120, 120), k) },
  /** Goods, tools, buildings, dishes and keepsakes of the professions. */
  trades: async () => { for (const k of some(/^(tool|mat|hall|dish|find|stone|totem|jewel|tree|fish)-|^(geode|way|draft|heartwood|bait|soil|float)$/)) await drawItem(mk(120, 120), k) },
  /** The pictures for habits and tabs. `npm run art -- tokens --save tab-hero` writes that one to src/assets/icons. */
  tokens: () => { for (const k in TOKENS) ICONS['t-' + k] = TOKENS[k]; const f = new Fight(document.createElement('canvas'), { fixed: 1, app: true }); f.t = 1; for (const k in TOKENS) { const c = mk(144, 144); c.id = k; f.icon(c, 't-' + k, .965) } },
  /** Who is met in each realm, in its own scenery: for each weakness the two packs led by its own monsters, then the old guard. */
  lairs: async () => {
    for (let r = 0; r < 7; r++) { const arm = { melee: { weapon: 'runeblade' }, ranged: { weapon: 'bo-long' }, magic: { weapon: 'st-moon' } }; await sight(r); for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8]) { const race = RACES[r % 6], w = LAIR[r].waves[i], gear = arm[WEAK[w[0]]]; await need([...heroPieces(hero(race), gear), ...lairPieces(sideOf(hero(race)), r)]); const f = new Fight(mk(440, 420), { fixed: 1, app: true, tier: 1, realm: r, gear, race }); f.E = []; f.wave = i - 1; f.weak = WEAK[w[0]]; f.stage = { wave: 1, part: .4, boss: false }; f.spawn(f.hx + 100, false); if (f.wave !== i) throw Error(`Pack ${w} of realm ${r} did not come`); for (const e of f.E) { e.age = i % 2 ? .4 : 1.06; e.z = FOE[e.k].fly || 0 } f.P = []; f.card = 0; f.draw() } }
  },
  /** Every monster of every realm on guard and striking, the soldiers of both sides, and the bosses in all their poses. Fails when a picture is missing. */
  foes: async () => {
    const show = async (race, k, boss, realm, w, h, ages) => {
      const side = sideOf(hero(race)); await need(foePieces(side, k, boss, realm)); const f = new Fight(document.createElement('canvas'), { fixed: 1, app: true, race, realm })
      for (const [near, age] of ages) { const c = mk(w, h), g = f.g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(1.5, 0, 0, 1.5, w * .5, h - 16); if (k === 'boss' || !['scout', 'warrior', 'caster'].includes(k)) { g.translate(0, -262); f.creature({ k, boss, age, id: 0 }, 0, boss ? 1.3 : 1, near) } else f.rival({ k }, age, near); if (!g.getImageData(0, 0, w, h).data.some((v, i) => i % 4 === 3 && v > 200)) throw Error(`${k} of realm ${realm} is not there`) }
    }
    for (const [r, l] of LAIR.entries()) for (const k of l.own) await show(undefined, k, false, r, 200, 170, [[false, 0], [false, .15], [false, .29], [false, .44], [true, .4], [true, 1.06]])
    for (const k of ['wolf', 'spider', 'skeleton', 'elemental', 'bat', 'ghost', 'golem']) for (let r = 0; r < 7; r++) await show(undefined, k, false, r, 175, 150, [[r % 2, r % 2 ? 1.06 : r * .15]])
    for (const race of [undefined, 'orc']) for (const k of ['scout', 'warrior', 'caster']) for (let r = 0; r < 7; r++) await show(race, k, false, r, 175, 190, [[true, r * .16]])
    for (let r = 0; r < 7; r++) await show(undefined, 'boss', true, r, 330, 260, [[false, .1], [false, .5], [true, .4], [true, 1.06]])
  },
  /** How an enemy falls by its rank in the bestiary: a row for none and for each of the five, moment by moment. */
  falls: async () => {
    await sight(0); await need(['spoil-0', ...heroPieces(hero(), {}), ...foePieces('dawn', 'stag', false, 0)])
    for (let rank = 0; rank < 6; rank++) for (const at of [.04, .1, .2, .34, .52, .75]) { const f = new Fight(mk(300, 300), { fixed: 1, app: true, tier: 1, realm: 0 }); f.ranks = { stag: rank }; f.pot = { take: () => ({ coins: 100 * (1 + rank * .3), n: 6 }) }; f.stage = { wave: 1, part: .4, boss: false }; f.P = []; f.E = []; f.card = 0; f.bring([{ k: 'stag', id: 'spoil-0', n: 1 + (rank > 3), name: 'Heartbark' }]); f.kill({ k: 'stag', id: 0, x: f.hx + 90, z: 0, vz: 0, vx: 0, age: .4, s: 1, hp: 0, max: 9, hit: 0, sq: 0 }, 262 - 40, FOE.stag); for (let i = 0; i < at * 60; i++) f.drift(1 / 60); f.draw() }
  },
  /** A chest opening, moment by moment: a plain one, a rare one from a streak, a legend from a boss, and gems from a full day. */
  chests: async () => {
    document.body.style.background = '#0d1330'; const C = ['#e8ebf2', '#52e05c', '#5fa8ff', '#c98aff', '#ff9a3c']
    for (const [grade, rank] of [['chest', 0], ['streak', 2], ['boss', 4], ['daily', 2]]) {
      await layers(grade); const { requestAnimationFrame: raf } = window; window.requestAnimationFrame = () => 0; const cv = document.createElement('canvas'), t = new Trove(cv, false); window.requestAnimationFrame = raf
      t.place(245, 520, 122, 440, 180); t.drop(grade); await layers(grade); let at = 0; const to = s => { for (; at < s; at += 1 / 60) t.move(1 / 60); t.draw(); const c = mk(245, 520); c.getContext('2d').drawImage(cv, 0, 0, 245, 520) }
      to(.3); to(.7); t.charge(C.slice(0, rank + 1)); const full = (rank + 1) * .34; to(.7 + full * .5); to(.7 + full); t.burst(C[rank], rank); for (const s of [.1, .25, .5, 2.5]) to(.7 + full + s); t.stop()
    }
  },
  /** Every pet on its page: a line at rest, with a blink at the end, then a line for each thing it does. pets-2 and pets-3 are their greater forms. */
  pets: async form => {
    document.body.style.background = '#1d3557'; const c = document.createElement('canvas'); c.width = c.height = 328
    for (const kind of ['raven', 'boar', 'tortoise', 'mimic', 'mole', 'phoenix']) for (const [name, s] of [['', 2], ...moves(kind)]) {
      const id = kind + (form || ''), f = new Pal(id); await f.ready(); await need(petPieces(id)); f.t = 0; f.blink = name ? 99 : 1.68; f.wait = 99; if (name) f.start(name); let at = 0
      for (const u of [.12, .28, .42, .58, .72, .86]) { for (; at < s * u; at += 1 / 60) f.step(1 / 60); f.draw(c); mk(328, 328).getContext('2d').drawImage(c, 0, 0) } f.dispose()
    }
  },
  /** The empty realms. `npm run art -- realms --save all` makes the stills in src/assets/realms, shown until the fight has started. */
  realms: async () => { for (let r = 0; r < 7; r++) { await sight(r); const c = mk(570, 480), f = new Fight(c, { fixed: 1, app: true, realm: r, lite: true }); f.sharp = 1.6; f.g = c.getContext('2d'); f.g.setTransform(f.u, 0, 0, f.u, 0, 0); f.scenery(); f.tile(f.set.front, 0); c.id = r; if (f.set.front.y < 262) throw Error(`What passes in front in realm ${r} reaches up to ${f.set.front.y}, over the feet of the fighters at 262`) } },
  /** The attacks of the skill tree, each a few moments after it began. */
  skills: async () => { for (const [i, id] of Object.keys(SKILLS).entries()) for (const at of [6, 11, 18, 27]) { const race = RACES[i], side = sideOf(hero(race)), gear = SET(i), c = mk(490, 420); await sight(i); await need([...heroPieces(hero(race), gear), ...lairPieces(side, i, true)]); const f = new Fight(c, { fixed: 1, app: true, tier: 1, realm: i, gear, race, might: 200, moves: ['Woodcutter'] }); f.stage = { wave: 1, part: .4, boss: i % 2 === 1 }; f.E = []; f.wave = i; f.spawn(f.hx + 150); for (let k = 0; k < 30; k++) f.step(1 / 60); f.word = null; f.card = 0; f.dues = []; use(f, { id, name: id }, f.E[0]); for (let k = 0; k < at; k++) f.step(1 / 60); f.draw() } },
  /** The spells that weapons teach, each a few moments after it began, without a star and with all five. Also spells-melee, spells-ranged and spells-magic. */
  /** The nine signature moves, four moments of each, the ones for bosses against a boss. */
  signatures: async () => { for (const [i, { id, name, stance, goal }] of SIGNATURES.entries()) for (const at of [8, 15, 24, 34]) { const race = RACES[i % 6], side = sideOf(hero(race)), gear = { ...SET(i % 6), weapon: ITEMS.find(x => x.slot === { melee: 'weapon', ranged: 'ranged', magic: 'magic' }[stance] && x.realm === i % 6)?.id ?? SET(i % 6).weapon }, c = mk(490, 420); await sight(i % 6); await need([...heroPieces(hero(race), gear), ...lairPieces(side, i % 6, true)]); const f = new Fight(c, { fixed: 1, app: true, tier: 1, realm: i % 6, gear, race, might: 200, moves: ['Woodcutter'] }); f.stage = { wave: 1, part: .4, boss: goal === 'giant' }; f.E = []; f.wave = i % 6; f.spawn(f.hx + 130); for (let k = 0; k < 30; k++) f.step(1 / 60); f.word = null; f.card = 0; f.dues = []; f.sign = { id, name }; f.signed(); for (let k = 0; k < at; k++) f.step(1 / 60); f.draw() } },
  spells: async of => {
    const L = { melee: 'runeblade', ranged: 'bo-long', magic: 'st-moon' }
    for (const [i, id] of Object.keys(SPELLS).entries()) { const stance = Object.keys(L)[Math.floor(i / 6)]; if (of && of !== stance) continue; for (const [stars, at] of [[0, .12], [0, .3], [0, .5], [5, .3], [5, .55]]) { const r = i % 7, race = RACES[i % 6], gear = { ...SET(r), weapon: L[stance], off: undefined }, c = mk(360, 300); await sight(r); await need([...heroPieces(hero(race), gear), ...lairPieces(sideOf(hero(race)), r, true)]); const f = new Fight(c, { fixed: 1, app: true, tier: 1, realm: r, gear, race, might: 200, moves: ['Woodcutter'] })
      f.weak = stance; f.E = []; f.spawn(f.hx + 110); for (let k = 0; k < 20; k++) f.step(1 / 60); f.E.forEach(e => e.hp = 99); use(f, { id, name: '', stars }, f.E[0]); const foe = f.E[0].x; f.P.filter(p => p.k === 'skill').forEach(p => { p.x = p.x > f.hx + 60 ? foe : p.x }); for (let k = 0; k < at * 60; k++) f.step(1 / 60); f.word = null; f.card = 0; f.draw() } }
  },
  /** The elements a spell can carry (rules/runes.ts): each on one spell of every stance, at two moments, the last with all five stars. */
  elements: async () => {
    const L = { melee: ['runeblade', 'quake'], ranged: ['bo-long', 'split'], magic: ['st-moon', 'ember'] }
    for (const [i, el] of Object.keys(ELEMENTS).entries()) for (const [j, stance] of Object.keys(L).entries()) for (const [stars, after] of [[2, .12], [2, .45], [5, .3]]) { const r = (i + j * 2) % 7, race = RACES[(i + j) % 6], [weapon, id] = L[stance], gear = { ...SET(r), weapon, off: undefined }, c = mk(400, 330); await sight(r); await need([...heroPieces(hero(race), gear), ...lairPieces(sideOf(hero(race)), r, true)]); const f = new Fight(c, { fixed: 1, app: true, tier: 1, realm: r, gear, race, might: 200, moves: ['Woodcutter'] })
      f.weak = stance; f.E = []; f.spawn(f.hx + 110); for (let k = 0; k < 20; k++) f.step(1 / 60); f.E.forEach(e => e.hp = 99); use(f, { id, name: '', stars, el }, f.E[0]); for (let k = 0; k < (SPELLS[id].at + after) * 60; k++) f.step(1 / 60); f.word = null; f.card = 0; f.draw() }
  },
  /** What each talent sets loose in the fight, three moments of each. */
  talents: async () => {
    const L = { melee: ['runeblade', 'over mega riposte bleed cleave quake thirst exec frenzy titan'], ranged: ['bo-long', 'bounce venom double mark step gold rain first blast pierce'], magic: ['st-moon', 'bolt chain god burn frost star siphon void'] }
    for (const [i, stance] of Object.keys(L).entries()) for (const k of L[stance][1].split(' ')) for (const at of [.08, .24, .45]) { const r = 2 * i + 1, race = RACES[r], gear = { ...SET(r), weapon: L[stance][0], off: undefined }, c = mk(390, 320); await sight(r); await need([...heroPieces(hero(race), gear), ...lairPieces(sideOf(hero(race)), r, true)])
      const f = new Fight(c, { fixed: 1, app: true, tier: 1, realm: r, gear, race, might: 200, moves: ['Woodcutter'] }); f.weak = stance; f.E = []; f.spawn(f.hx + 100); f.spawn(f.hx + 165); f.spawn(f.hx + 215); for (let n = 0; n < 6; n++) f.step(1 / 60); f.E.forEach(e => e.hp = e.max = 99); f.procs = { [k]: 1, ...(k === 'mega' && { over: 1 }), ...((k === 'chain' || k === 'god') && { bolt: 1 }), ...(k === 'god' && { chain: 1 }) }
      if (k === 'riposte' || k === 'step') parried(f, f.E[0], true); else { if (k === 'exec') f.E[0].hp = .5; if (k === 'frenzy') f.heat = 1; f.hurt(f.E[0], ['over', 'mega', 'bleed', 'mark', 'gold', 'rain', 'void', 'thirst'].includes(k) ? 2 : 1, {}) } f.procs = k === 'frenzy' ? f.procs : null
      for (let n = 0; n < at * 60; n++) f.step(1 / 60); f.word = null; f.card = 0; f.draw(); const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(k, 6, 16) }
  },
  /** The fight at the end of a dungeon, moment by moment. `duel` is the whole of it, `duel-<act>` one act (clash, rise, leap, lock, spin, dash, arrows, comet, finale), `duel-bosses` each boss in the same few moments. */
  duel: async act => {
    const film = async (i, act, at, w, h) => {
      const race = RACES[i % 6], base = SET(i), by = t => ({ ...base, weapon: t, off: undefined }), kits = { melee: { gear: base }, ranged: { gear: by('bo-long') }, magic: { gear: by('st-moon') } }; await sight(i); await need([...Object.values(kits).flatMap(k => heroPieces(hero(race), k.gear)), ...duelPieces(i)])
      const cv = document.createElement('canvas'), f = new Duel(cv, { calm: true, realm: i, race, tier: 2, might: 200, kits, room: { w, h, d: 1 } }), text = '12,480', seen = []; f.onsay = s => seen.push(s); if (act) { f.going = true; f.list = []; f.follow = () => {}; f[act]({ i: 0, text, top: act === 'lock' }) } else f.begin(Array.from({ length: 6 }, (_, i) => ({ text, top: i === 3 })))
      let n = 0; for (const s of at) { for (; n < s * 60; n++) { f.step(1 / 60); if (f.atk || f.since < .4 || n % 4 === 0) f.draw() } f.draw(); const c = mk(w, h), g = c.getContext('2d'); g.drawImage(cv, 0, 0, w, h); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(s.toFixed(2), 5, 13) } console.log(act, seen.join(', ')); f.dispose()
    }
    const row = (from, to, n) => Array.from({ length: n }, (_, i) => from + (to - from) * i / (n - 1))
    if (act === 'bosses') for (let i = 0; i < 7; i++) await film(i, 'clash', [.2, .3, .38, .44, .6], 390, 330); else if (act) await film(+new URLSearchParams(location.search).get('n') || 4, act, row(.05, { finale: 3.4, comet: 1.3, spin: 1.2, arrows: 1.3, lock: 1.2 }[act] || .95, act === 'finale' ? 40 : 25), 390, 330); else await film(4, null, row(.1, 9, 60), 390, 330)
  },
  /** The rivals: all twelve in their eight poses, then a few moments of a duel with three of them. */
  rivals: async () => {
    for (const r of [...rivalsOf('human'), ...rivalsOf('orc')]) { await need(heroPieces(hero(r.race), r.worn)); const all = champion({ race: r.race, gear: r.worn }, 1.1); for (const n in all) { const c = mk(236, 230), g = c.getContext('2d'), o = all[n]; g.drawImage(o.c, 130 + o.x * 1.1, 210 + o.y * 1.1); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(`${r.name} ${n}`, 5, 13) } }
    for (const [who, i, acts] of [['orc', 3, ['clash', 'leap']], ['human', 0, ['clash', 'dash']], ['elf', 5, ['clash', 'finale']]]) {
      const r = rivalsOf(who)[i], kits = { melee: { gear: SET(i) }, ranged: { gear: { ...SET(i), weapon: 'bo-long', off: undefined } }, magic: { gear: { ...SET(i), weapon: 'st-moon', off: undefined } } }; await sight(i); await need([...heroPieces(hero(r.race), r.worn), ...Object.values(kits).flatMap(k => heroPieces(hero(who), k.gear))])
      for (const act of acts) { const cv = document.createElement('canvas'), f = new Duel(cv, { calm: true, realm: i, race: who, tier: 2, might: 200, kits, champ: { race: r.race, gear: r.worn }, room: { w: 390, h: 330, d: 1 } }); f.draw(); f.going = true; f.list = []; f.follow = () => {}; f[act]({ i: 0, text: '12,480', top: false }); let n = 0; for (const s of act === 'finale' ? [.6, 1.1, 1.4, 1.8, 3.4] : [.1, .28, .4, .5, .75]) { for (; n < s * 60; n++) { f.step(1 / 60); if (f.atk || n % 4 === 0) f.draw() } f.draw(); mk(390, 330).getContext('2d').drawImage(cv, 0, 0, 390, 330) } f.dispose() }
    }
  },
  /** The blows that sound heaviest, moment by moment: an ordinary hit, a critical one, a slam, a great slam, a boss that steps in, the gust in a new realm and a boss that falls. Also says how much of a minute the picture shakes and flashes. */
  blows: async () => {
    const kit = { ...SET(2), weapon: 'runeblade', off: undefined }, race = 'human', sheet = { miss: 0, dodge: .12, parry: .1, block: .15, health: 480, absorb: .2, dps: 34, crit: .2, spellCrit: .2 }, run = (f, s) => { for (let i = Math.round(s * 60); i > 0; i--) f.step(1 / 60) }
    for (const r of [0, 4, 5]) { await sight(r); await need([...heroPieces(hero(race), kit), ...lairPieces('dawn', r, true)]) }
    const scene = (r, boss, w = 390, h = 330) => { const f = new Fight(mk(w, h), { fixed: 1, app: true, tier: 1, realm: r, gear: kit, race, might: 200, moves: ['Woodcutter'] }); f.sheet = sheet; f.stage = { wave: 1, part: .4, boss }; f.E = []; f.P = []; f.card = 0; f.guard = 99; if (!boss) { f.wave = -1; f.spawn(f.hx + 92, false) } f.E.forEach(e => { e.hp = e.max = 99; e.near = true }); return f }, shown = f => { f.word = null; f.card = 0; f.draw() }
    const luck = Math.random, crit = (f, n) => { Math.random = () => n; f.hurt(f.E[0], 1, { proc: 0 }); Math.random = luck; f.stop = .05 }
    for (const n of [.5, .01]) for (const at of [.02, .05, .09, .15, .25]) { const f = scene(0, false); run(f, .1); f.atk = null; crit(f, n); run(f, at); shown(f) }
    for (const big of [0, 1]) for (const at of [.03, .1, .2, .35, .6]) { const f = scene(4, false); run(f, .1); f.big = big; f.event({ n: 'slam', m: {} }, [0, 'quake']); run(f, at); shown(f) }
    for (const at of [.1, .3, .55, .9, 1.4]) { const f = scene(5, true); f.begun = true; f.spawn(undefined, true); run(f, at); shown(f) }
    for (const r of [0, 4, 5]) for (const at of r ? [.3, .7] : [.3]) { const f = scene(r, false); f.pace = 1; f.enter(r); run(f, at); shown(f) }
    for (const at of [.1, .4, .8, 1.1, 1.2, 1.35, 1.5, 1.75, 2, 2.5]) { const f = scene(5, true); f.spawn(f.hx + 190, true); run(f, 1.2); f.P = []; const e = f.E[0]; e.hp = 0; f.kill(e, 262 - FOE[e.k].h * e.s, FOE[e.k]); run(f, at); shown(f) }
    { const c = document.createElement('canvas'); c.width = 390; c.height = 330; const procs = { over: 1, quake: 1, bleed: 1, cleave: 1 }, n = { shake: 0, strong: 0, flash: 0, flashes: 0 }; let was = 0; for (const p of [null, procs]) { const f = new Fight(c, { app: true, tier: 1, realm: 0, gear: kit, race, might: 200, lite: false }); f.sheet = sheet; f.procs = p; f.on(1, .4, false); for (const k in n) n[k] = 0; for (let i = 0; i < 3600; i++) { f.step(1 / 60); n.shake += (f.shake > 1.5) / 36; n.strong += (f.shake > 5) / 36; n.flash += (f.flash > .05) / 36; if (f.flash > was + .03) n.flashes++; was = f.flash } console.log(`a minute ${p ? 'with' : 'without'} talents: ` + Object.entries(n).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')) } }
  },
  /** Every realm in the middle of a fight, then its boss. */
  /** The stage as large as on a phone, then on a computer: a pack, a boss that bars the way and the one that falls for good, in every realm. Fails when a boss does not loom over the hero, hides him, or when it is too dark or too bright behind the fighters. */
  stages: async () => {
    const wrong = [], light = (g, x, y, w, h) => { const d = g.getImageData(x, y, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; return n / d.length * 4 / 2.55 }, said = []
    for (let r = 0; r < 7; r++) for (const [w, h, wave, race, top] of [[361, 281, 5, RACES[(r + 4) % 6], 98], [361, 281, 10, RACES[r % 6], 98], [361, 281, 50, RACES[(r + 3) % 6], 98], [700, 440, 50, RACES[(r + 1) % 6], 98]]) {
      const c = mk(w * 1.5, h * 1.5), gear = r ? SET(r) : STARTER, side = sideOf(hero(race)), boss = wave % 10 === 0; await sight(r); await need([...heroPieces(hero(race), gear), ...lairPieces(side, r, true)]); const f = new Fight(c, { app: true, tier: 1, realm: r, gear, race, might: 200, room: { w, h, d: 1.5, top } }); f.P = []; f.g = c.getContext('2d', { willReadFrequently: true })
      if (wave === 5) { f.g.setTransform(f.u, 0, 0, f.u, 0, 0); f.scenery(); const y = Math.round(GY * f.u), n = light(f.g, 0, y - 62 * f.u, c.width, 78 * f.u); said.push(`${r}: ${n.toFixed(0)}`); if (n < 42 || n > 66) wrong.push(`It is ${n.toFixed(0)} light behind the fighters of realm ${r}, it should be about 50 to 60`) }
      f.sheet = { miss: .05, dodge: .12, parry: .1, block: .15, health: 480, absorb: .2, dps: 34 }; f.on(wave, .4, boss, false); f.E = []; f.wave = r; f.spawn(f.hx + 190); for (let i = 0; i < 100; i++) f.step(1 / 60); f.atk = null; f.queue = []; f.c = { ...f.c, sw: f.holdAt, rot: 0, ox: 0, jy: 0 }; f.since = 9; f.card = 0; f.P = []; f.arcs = []; f.trail = []; f.E.forEach(e => { e.age = 1 }); f.draw()
      if (boss) { const e = f.E[0], much = 96 * e.big / (f.shot0?.h ? 88 : 88), need0 = wave % 50 ? [1.7, 2.1] : [2.3, 2.8], from = e.x - 50 * e.big, to = e.x + 50 * e.big; if (much < need0[0] || much > need0[1]) wrong.push(`The boss of realm ${r} is ${much.toFixed(1)} times the hero`); if (from < f.hx + 8) wrong.push(`The boss of realm ${r} stands on the hero`); if (to > f.W) wrong.push(`The boss of realm ${r} is cut off`) }
    } console.log('light behind the fighters, of 100: ' + said.join(', ')); if (wrong.length) throw Error(wrong.join('\n'))
  },
  /** The seven realms under the sky of each later lap (rules/laps.ts), with the blow bosses only have there. Fails when it is too dark or too bright behind the fighters. */
  laps: async () => {
    const wrong = [], w = 361, h = 281
    for (const veil of [1, 2, 3]) for (let r = 0; r < 7; r++) {
      const c = mk(w, h), race = RACES[(r + veil) % 6], gear = SET(r), wave = 1050 * veil + r * 150 + 50, g = c.getContext('2d', { willReadFrequently: true }); await sight(r, veil); await need([...heroPieces(hero(race), gear), ...lairPieces(sideOf(hero(race)), r, true), ...[6, 7, 8].map(n => `boss${r}-${n}`)])
      const f = new Fight(c, { app: true, tier: 1, realm: r, veil, gear, race, might: 200, room: { w, h, d: 1, top: 98 } }); f.g = g; f.g.setTransform(f.u, 0, 0, f.u, 0, 0); f.scenery(); const d = g.getImageData(0, Math.round((GY - 62) * f.u), w, Math.round(78 * f.u)).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114; n = n / d.length * 4 / 2.55; if (n < 36 || n > 66) wrong.push(`It is ${n.toFixed(0)} light behind the fighters of realm ${r} under sky ${veil}`)
      f.sheet = { miss: 0, dodge: .12, parry: .1, block: .15, health: 480, absorb: .2, dps: 34 }; f.on(wave, .4, veil !== 1 || r % 2 > 0, false); f.E = []; f.wave = r; f.spawn(f.hx + 190); for (let i = 0; i < 100; i++) f.step(1 / 60); f.atk = null; f.queue = []; f.c = { ...f.c, sw: f.holdAt, rot: 0, ox: 0, jy: 0 }; f.since = 9; f.card = 0; f.P = []; f.arcs = []; f.trail = []; f.E.forEach(e => { e.id = 0; e.age = (.7 + veil * .07) / .38 / 2.1 }); f.draw()
    } if (wrong.length) throw Error(wrong.join('\n'))
  },
  /** The boss of each realm as a shadow, for one that is still to come (drawShadow). */
  shadows: async () => { for (let r = 0; r < 7; r++) { const c = mk(240, 250); c.style.background = ['#123', '#1c2547'][r % 2]; await ART.drawShadow(c, r) } },
  /** The moments in which the camera comes close (art/moments.js), each from its beginning to its end: a habit, the first one of the day, its blow on a boss that stands there, on one that steps in for it, the last piece, a boss that comes and the one that falls, something new to wear, a level, and a rush through waves. Fails when he does not get close, when the camera does not go back, or when somebody waits for ever. */
  moments: async () => {
    const wrong = [], A = [{ weapon: 'runeblade' }, { weapon: 'bo-long' }, { weapon: 'st-ember' }], w = 361, h = 281
    const list = [['cast', 1, 3, ['gym', 'Gym +40 XP']], ['first', 5, 4, ['move', 'Run +40 XP', { first: true }]], ['blow', 10, 2, ['gym', 'Gym +40 XP', { wound: { of: 4, left: 2, text: '-25%', name: 'Bonepicker' } }]], ['guest', 14, 4, ['read', 'Read +30 XP', { first: true, wound: { of: 3, left: 2, text: '-33%', name: 'The Long Winter' } }]], ['last', 14, 0, ['gym', 'Gym +40 XP', { wound: { of: 5, left: 0, last: true, text: '-20%', name: 'Old Mossback' } }]], ['comes', 9, 1], ['falls', 50, 5], ['worn', 3, 6], ['level', 3, 2], ['surge', 3, 0]]
    for (const [k, [name, wave, r, cast]] of list.entries()) {
      const race = RACES[(k + 1) % 6], side = sideOf(hero(race)), gear = { ...SET(k % 7), ...A[k % 3], off: undefined }; await sight(r); await need([...heroPieces(hero(race), gear), ...lairPieces(side, r, true)]); const run = document.createElement('canvas'); run.width = w * 1.5; run.height = h * 1.5
      const f = new Fight(run, { app: true, tier: 1, realm: r, gear, race, might: 200, room: { w, h, d: 1.5, top: 98 } }); f.sheet = { miss: 0, dodge: .1, parry: .1, block: .1, health: 480, absorb: .2, dps: 34 }; f.begun = true; f.on(wave, .9, wave % 10 === 0, false, null, REALMS[r].boss); for (let i = 0; i < 90; i++) f.step(1 / 60); let near = 0, t = 0
      if (cast) f.cast(...cast); else if (name === 'comes') f.on(10, 0, true, false, null, REALMS[r].boss); else if (name === 'falls') f.on(51, 0, false, false); else if (name === 'worn') f.worn(); else if (name === 'level') f.levelup('Level 9', '+1 talent point'); else f.surge(6)
      for (const at of [.25, .6, .95, 1.25, 1.6, 2.1, 2.8]) { for (; t < at; t += 1 / 60) { f.step(1 / 60); if (f.lens) near = Math.max(near, 56 * (1 + (f.lens.Z - 1) * f.lens.p) / f.V) } f.draw(); const c = mk(w * .78, h * .78); c.getContext('2d').drawImage(run, 0, 0, c.width, c.height) }
      for (; t < 7; t += 1 / 60) f.step(1 / 60); if (f.lens || f.bound || f.final || f.guest || f.halt > 0) wrong.push(`${name}: the camera or a blow never comes to its end`)
      if (['first', 'worn', 'level'].includes(name) && Math.abs(near - .28) > .03) wrong.push(`${name}: he takes up ${(near * 100).toFixed(0)}% of the width, it should be 28%`); if (['cast', 'surge'].includes(name) && near) wrong.push(name + ': the camera comes close without a reason'); if (['blow', 'guest', 'last', 'comes', 'falls'].includes(name) && !near) wrong.push(name + ': the camera does not come close')
    } if (wrong.length) throw Error(wrong.join('\n'))
  },
  fights: async () => { for (let r = 0; r < 7; r++) { await battle(RACES[r % 6], { ...SET(r), ...arms[r % arms.length] }, r, false); await battle(RACES[(r + 3) % 6], arms[(r + 2) % arms.length], r, true) } }
}
await document.fonts.load('20px "Lilita One"')
for (const s of ['bosses', 'clash', 'rise', 'leap', 'lock', 'spin', 'dash', 'arrows', 'comet', 'finale']) SHOWS['duel-' + s] = () => SHOWS.duel(s)
for (const s of ['2', '3']) SHOWS['pets-' + s] = () => SHOWS.pets(s)
for (const s of ['melee', 'ranged', 'magic']) SHOWS['spells-' + s] = () => SHOWS.spells(s)
try { await SHOWS[new URLSearchParams(location.search).get('show') || 'heroes']() } finally { document.title = 'ready' }
