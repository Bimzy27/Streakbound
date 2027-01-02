/* The painted look: every hero, monster and item is a painting, cut into pieces (src/assets/pieces) and put together here.
   A hero is a skeleton (rig.js) with the pieces of what he wears hung on it. The poses, the moves and their timing come from figure.js, so
   anyone can wear anything in every move. Monsters are whole paintings, one for each key pose.
   There are hundreds of pieces, so nothing is loaded until it is needed: say what is coming with need(), and what is not there is not drawn. */
import { TAU, GY, mix, clamp, near, BEAST } from './util.js'
import { ART } from './gear.js'
import { REALMS } from './realms.js'
import { Figure, LAIR, REST, RIVALS, SETS } from './figure.js'
import { ITEM } from '../rules/items.ts'
import { build, Rig, ORDER } from './rig.js'
import T from './pieces.json'
import FITS from './hats.json'
const URLS = import.meta.glob('../../assets/pieces/*.webp', { eager: true, query: '?url', import: 'default' })

// ---------------------------------------------------------------- the pieces themselves
const ROOM = 14e6 // bytes of pictures to keep ready in each thread. What was used longest ago goes first.
const got = new Map(), coming = new Map(); let bytes = 0
const size = c => c.width * c.height * 4
export const picture = n => { const c = got.get(n); if (c) { got.delete(n); got.set(n, c) } return c }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
/** A painting that need() has brought, or nothing. */
export const painting = picture
/** The same painting with a colour laid over it, inside its own outline. */
export const wash = (b, how, colour, al = 1) => { const c = canvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: THRIFT.soft }); for (let i = 0; i < 6; i++) g.drawImage(b, 0, 0) /* again and again, or whatever is half clear takes on the colour itself and shines */; g.globalCompositeOperation = how; g.globalAlpha = al; g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(b, 0, 0); return c }
// How much of a realm's colour its monsters take on. Fire is at home in Cinder, so there it keeps its own.
const TINT = { wolf: .42, spider: .5, bat: .45, skeleton: .22, ghost: .4, golem: .34, elemental: .85 }
/* Who lives in Dawnwood was painted in the green of the forest and could not be told from it. Here the green turns into bark, bone and dry moss, and what glows into amber. For each: the hue it turns to, how much of its strength and light is left, and the hue and light from which on it glows. */
const DRY = { stag: [26, .62, 1.12, 100, .78], hornet: [40, .42, 1.12, 80, .6], stump: [34, .85, 1.05, 100, .75], boss0: [38, .5, 1.18, 90, .78] }
const dried = (b, [hue, s1, v1, below, from]) => {
  const c = canvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const D = g.getImageData(0, 0, c.width, c.height), d = D.data
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], G = d[i + 1], l = d[i + 2], v = Math.max(r, G), m = Math.min(r, l), e = v - m; if (d[i + 3] < 8 || G < l || e < 4 || r > G * 1.1) continue; const h = v === r ? 60 * (G - l) / e : 60 * ((l - r) / e + 2), s = e / v, w = Math.min(1, Math.max(0, (h - 54) / 10)) * Math.min(1, Math.max(0, (175 - h) / 10)) * Math.min(1, s / .12); if (!w) continue
    const glow = h < below && s > .7 && v > from * 255, H = (glow ? 44 : hue) / 60, S = glow ? s * .92 : s * s1, V = Math.min(255, v * (glow ? 1.05 : v1)), a = V * (1 - S); d[i] += (V - r) * w; d[i + 1] += (a + (V - a) * H - G) * w; d[i + 2] += (a - l) * w
  }
  g.putImageData(D, 0, 0); return c
}
const FAR = [[/^(human|dwarf|elf)-/, '#ecd6d2'], [/^(thorn|mino|mouse)2?-/, '#dccac6'], [/^hollow2?-/, '#d2cebc'], [/^(orc|goblin)-/, '#ccd6b8'], [/^darkelf-/, '#cfc4e2'], [/./, '#a9a6c4']]
/** The painter keeps the pieces at half their size. They are painted several times larger than the fight shows them, so it looks the same, and four times as many fit.
 * soft: whoever draws here does it without the graphics chip, so pieces that are coloured in must not live on it either. Fetching them back is slow. */
export const THRIFT = { on: false, soft: false }
const fetched = async n => {
  const url = URLS[`../../assets/pieces/${n}.webp`]; if (!url) throw Error('No picture of ' + n)
  const r = await fetch(new URL(url, import.meta.url)); if (!r.ok) throw Error(n + ' ' + r.status); return createImageBitmap(await r.blob())
}
const load = async name => {
  const [n, realm] = name.split('@'); let c = await fetched(n); const dry = DRY[n.split('-')[0]]; if (dry) { const b = c; c = dried(b, dry); b.close() }
  if (realm) { const k = n.split('-')[0], al = k === 'elemental' && realm === '5' ? 0 : TINT[k]; if (al) { const b = c; c = wash(b, 'color', BEAST[REALMS[realm].id][0], al); b.close() } }
  if (THRIFT.on && T[n].w) { const b = c; c = canvas(Math.ceil(b.width / 2), Math.ceil(b.height / 2)); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); b.close() }
  got.set(name, c); bytes += size(c)
}
/** Gets these pictures ready. Whatever was asked for last stays, older ones make room. */
export async function need(names) {
  const list = [...new Set(names)].filter(n => n && T[n.split('@')[0]]), wait = list.filter(n => !picture(n)).map(n => { let p = coming.get(n); if (!p) { p = load(n).finally(() => coming.delete(n)); coming.set(n, p) } return p })
  if (wait.length) await Promise.all(wait); const keep = new Set(list)
  for (const [n, c] of got) { if (bytes <= ROOM) break; if (keep.has(n.replace(/~\w+/, ''))) continue; got.delete(n); bytes -= size(c); if (c.close) c.close(); else c.width = c.height = 0 }
}
export const ready = names => names.every(n => !n || !T[n.split('@')[0]] || got.has(n))
/** The dark inside of a helmet, which lies behind the head: helmets are painted round one head, and past a narrower one the world would show through. Only round the face, or it would fill the space between horns as well. A hat with a brim has a painting of its back instead (-in). */
const lining = (b, t) => {
  const z = Math.min(1, 160 / b.width), w = Math.ceil(b.width * z), h = Math.ceil(b.height * z), c = canvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, w, h); const D = g.getImageData(0, 0, w, h), d = D.data, was = d.slice(), on = (x, y) => was[(y * w + x) * 4 + 3] > 120, above = new Uint8Array(w), low = new Uint16Array(w); for (let i = 0; i < w * h; i++) if (was[i * 4 + 3] > 120) low[i % w] = i / w
  for (let y = 0; y < h; y++) { let l = 0, r = w - 1; while (l < w && !on(l, y)) l++; while (r > l && !on(r, y)) r--; const Y = t.y + y / h * t.h; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, X = t.x + x / w * t.w; if (on(x, y)) above[x] = 1; d[i] = 26; d[i + 1] = 21; d[i + 2] = 32; d[i + 3] = above[x] && x >= l && x <= r && X > -13 && Y > -16 && Y < (X > 4 ? 12 : 15) && (X < 14 || y < low[x]) ? 255 : 0 } }
  // A hole with an edge all round, as where an ear would be, is dark as well: whatever the outside cannot reach.
  const out = new Uint8Array(w * h), go = []; for (let x = 0; x < w; x++) go.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) go.push(y * w, y * w + w - 1)
  while (go.length) { const i = go.pop(), x = i % w; if (out[i] || was[i * 4 + 3] > 120) continue; out[i] = 1; if (x) go.push(i - 1); if (x < w - 1) go.push(i + 1); if (i >= w) go.push(i - w); if (i < w * (h - 1)) go.push(i + w) }
  for (let i = 0; i < w * h; i++) if (!out[i] && was[i * 4 + 3] <= 120) d[i * 4 + 3] = 255
  g.putImageData(D, 0, 0); return c
}
/** The far arm and leg are the same paintings, a little darker. Skin keeps its own colour: a cool shade over it looks like mud. */
const image = n => {
  let c = picture(n); if (c) return c
  if (n === 'string') { c = canvas(8, 24); const g = c.getContext('2d', { willReadFrequently: THRIFT.soft }); g.fillStyle = LINE; g.fillRect(0, 0, 8, 24); g.fillStyle = '#e9edf6'; g.fillRect(0, 7, 8, 10) }
  else if (n.endsWith('~far')) { const b = picture(n.slice(0, -4)); if (!b) return null; c = wash(b, 'multiply', FAR.find(f => f[0].test(n))[1]) } else if (n.endsWith('~in')) { const k = n.slice(0, -3), b = picture(k); if (!b) return null; c = lining(b, T[k]) } else return null
  got.set(n, c); bytes += size(c); return c
}

// ---------------------------------------------------------------- who and what
const LINE = '#0b0810'
/* The peoples. n: the name of their pieces. hat: how the plain head that helmets are painted on is moved and stretched to become this one's skull.
   w: how much wider gear is on them. wrist: where the hand ends. Everyone is bare but for plain underwear: only gear adds clothes. */
const HUMAN = { n: 'human', hat: [0, 0, 1, 1], w: 1, wrist: 8.5, hx: 1, hy: 2.5 }
export const WHO = {
  wanderer: HUMAN, guard: HUMAN, dwarf: { n: 'dwarf', hat: [.05, 0, 1.03, 1], w: 1.12, wrist: 9.6, hx: -.7, hy: -1, skull: .95 }, elf: { n: 'elf', hat: [-.2, 0, .98, 1], w: .97, wrist: 8.2, hx: .8, hy: 2.4, skull: .96 },
  orc: { n: 'orc', hat: [7, -3, 1.36, 1.2], w: 1.1, wrist: 9.3, up: 6, hx: -2.4, hy: 2.2, skull: .87 }, goblin: { n: 'goblin', hat: [-.4, -.3, .95, 1.02], w: .9, wrist: 7.5, up: -5.5, hx: 1.4, hy: 2.2, skull: .98 }, darkelf: { n: 'darkelf', hat: [-.4, .2, .95, .99], w: .93, wrist: 7.8, hips: .74, hx: .9, hy: 5.7, skull: .95 }
}
/* The other one of each people: a head and a chest of their own, and the arms, legs, hands and ears (of) of the first. */
const OTHER = { wanderer: { w: .95, hips: .8, hx: .7, hy: .8, skull: .93 }, dwarf: { w: 1.08, hips: 1, hx: -.4, hy: -.4, skull: .93 }, elf: { w: .93, hips: .75, hx: .6, hy: 2.2, skull: .9 }, orc: { w: 1.05, hips: .78, hx: -3.7, hy: 1.3, skull: .84 }, goblin: { w: .87, hips: .71, hx: .3, hy: .4, skull: .9 }, darkelf: { w: .98, hips: .68, hx: -.3, hy: -.8, skull: .85 } }
for (const k in OTHER) WHO[k + '2'] = { ...WHO[k], ...OTHER[k], n: WHO[k].n + '2', of: WHO[k].n }
/** Whose arms, legs, hands and ears he has. */
const limbs = me => me.of || me.n
/* Built their own way. leg, arm: half the length of one, if it is not everybody's. cw, ch: how wide and high a chest plate gets, w is for all other gear. hx, hy: where the head is carried. over: something of the face lies over any helmet (ear).
   hips: how wide the legs begin, next to how they are painted, so that they come out of the body and not past it.
   Under a helmet they are bald too, with no horns, antlers, tail of hair or ears past it, and with the skull every helmet was painted round: -bald (and -flat with a small ear, for hats) is their face on that skull.
   -ear is what lies over a helmet all the same: a muzzle, a beak, a beard. They have one way to close a hand round a handle. */
const own = (n, w, o) => { WHO[n] = { ...HUMAN, over: true, n, w, ...o } }
own('mino', 1.35, { hips: .86, cw: 1.55, ch: 1.2, arm: 14, leg: 11.8, wrist: 9.6, hx: 2.1, hy: -2.9, skull: .93 }); own('mino2', 1.12, { hips: .79, cw: 1.18, ch: 1.06, arm: 12.8, leg: 12, wrist: 8.8, hx: 1.8, hy: -2.3, skull: .92 })
own('stone', 1.42, { hips: .75, cw: 1.66, ch: 1.16, arm: 14.5, leg: 8.3, wrist: 10, hx: .9, hy: -1.4, skull: .96 }); own('stone2', 1.15, { hips: .7, cw: 1.28, ch: 1.08, arm: 13, leg: 9.2, wrist: 9, hx: .5, hy: .5, skull: .92 })
own('thorn', .9, { hips: .7, cw: .94, ch: 1.08, arm: 15.5, leg: 16.2, hx: -.6, hy: -4.9, skull: .9 }); own('thorn2', .88, { hips: .8, cw: .92, ch: 1.06, arm: 15, leg: 16, wrist: 8, hx: .9, hy: -.8, skull: .9 })
own('mouse', .88, { hips: .85, cw: .9, ch: .94, arm: 11, leg: 10.8, hx: 1.2, hy: .5, skull: .96 }); own('mouse2', .84, { hips: .72, cw: .84, ch: .92, arm: 11, leg: 10.8, wrist: 8, hx: 1.3, hy: 2.2, skull: .94 })
own('troll', 1.05, { hips: .85, cw: 1.12, ch: 1.1, arm: 18, leg: 15.8, wrist: 9, pad: 7, hx: -.4, hy: -13, skull: .94 }); own('troll2', .98, { hips: .82, cw: 1.02, ch: 1.06, arm: 17, leg: 15.8, hx: .6, hy: -6.2, skull: .95 })
own('hollow', .9, { cw: .98, ch: 1.08, arm: 12.4, leg: 12.4, hx: .2, hy: -.6, skull: .95 }); own('hollow2', .84, { hips: .6, cw: .88, ch: 1.04, arm: 12.2, leg: 12.4, wrist: 8, hx: -1.3, hy: -1.5, skull: .94 })
/** The head that goes under this helmet, or under none. */
const headOf = (me, hat) => { const flat = me.n + '-flat'; return me.n + (!hat ? '-head' : OPEN.has(hat) && T[flat] ? '-flat' : '-bald') }
const names = (test, cut = 0) => Object.keys(T).filter(k => test.test(k)).map(k => k.slice(cut)), slot = s => Object.keys(ART).filter(k => ART[k].slot === s && T[k])
const HATS = slot('head'), CHESTS = slot('body'), SLEEVE = names(/^sleeve-.*[^0]$/, 7), PACKS = Object.keys(ART).filter(k => ART[k].slot === 'back' && ART[k].pack).concat('banner') // stiff things on his back. Everything else there is a cape.
/* Helmets are painted on one plain turned head, so they all fit it as they come. These leave ears and temples free: under them he keeps his hair, lying flat. Under every other one he shows no hair at all, and long ears are tucked away. */
const OPEN = new Set(['icecrown', 'wizard', 'crown', 'rotcap'])
/* Staves are as long as their hero is tall, foot above the ground, and no thicker than fits his fist: about half of what a blade gets, because they are held near the middle. */
const SCALE = { 'aw-axe-1': .98, 'aw-axe-2': .98, 'aw-axe-3': .98, 'aw-bow-1': 1.02, 'aw-bow-2': 1.06, 'aw-bow-3': 1.08, 'aw-staff-1': .48, 'aw-staff-2': .46, 'aw-staff-3': .46, 'aw-axe-4': .98, 'aw-bow-4': 1.1, 'aw-staff-4': .47, 'oa-staff-1': .52, 'oa-staff-2': .48, 'oa-staff-3': .46, 'oa-bow-1': 1.1, 'oa-bow-2': 1.2, 'oa-bow-3': 1.3, 'st-twig': .6, 'st-oak': .58, 'st-moon': .49, 'st-ember': .44, 'bo-wind': 1, kiln: .84, dragon: .92, maul: .9, anchor: 1, 'ax-doom': .9, black: .95, breaker: .95, bell: .88, 'st-tree': .47, cleaver: .82, meteor: .8, 'da-shiv': .9,
  'st-crook': .5, 'st-lamp': .47, 'st-raven': .48, 'st-hour': .46, 'st-claw': .48, 'st-crown': .47, 'st-amber': .48, 'pi-vein': .86, 'ax-amber': .84, 'sp-wreck': .9, 'bo-wreck': 1.25, 'bo-thunder': 1.25, 'bo-snake': 1.15, 'bo-ice': 1.15, 'bo-blade': 1.1,
  'st-moth': .47, 'st-phoenix': .47, 'st-beacon': .47, 'st-quill': .47, 'st-tides': .46, 'sp-sting': .9, 'ax-tusk': .84, 'ma-shell': .84, 'pi-drill': .86, 'ma-ram': .86, 'ax-trade': .86, 'gl-wing': .92, 'sw-tyrant': .95, 'bo-phoenix': 1.2, 'bo-root': 1.2 }
const art = id => T[id] ? id : '', armed = gear => T['w-' + gear.weapon] ? gear.weapon : 'club', TWO = id => !!ITEM[id]?.two || /^aw-axe/.test(id), STAFF = id => /^(st-|oa-st|aw-st)/.test(id)
/** How far up a weapon the fist closes, from its foot to its tip. */
/** How a weapon is carried between blows: its angle, and where the fist is from the shoulder. Daggers hang low with the point behind him (REAR).
    Everything longer stands upright in front of him (FRONT), beside his face and never over it. LEAN: the widest ones lean a little further away. */
export const LOW = new Set(['da-shiv', 'da-viper'])
const REAR = [-2.93, -13, 23], FRONT = [-1.2, 32, 24], LEAN = { anchor: -1.1, 'ax-doom': -1.1 }
/** A staff is stood on, not held out: its foot is on the ground, the far hand rests on it at the height of the hips, with the upper arm hanging and the wrist straight, and the near arm hangs. Its angle, and where that hand is from the shoulder (lower with longer arms). A WAND takes one hand, held up before him. */
const WAND = [-1.2, 23, 6], PLANT = [-1.47, 28], SPIKE = /^st-(crown|hour|lamp|claw|crook|raven)$/ // these are gripped a little above their real foot
/** How far below the shoulder that hand is: where the upper arm hangs and the lower one lies nearly level, so the wrist is straight. Any higher and the arm folds up, with the wrist bent over its end. */
const level = me => { const L = me.arm || 11.6, x = PLANT[1] - 7 * (me.cw || 1) - me.wrist; return 3 + .9 * Math.sqrt(Math.max(0, L * L - (x - L) ** 2)) }
/** How far the near shoulder comes forward with a long reach. More, and the arm leaves the sleeve of what he wears and grows out of his chest. */
const TURN = 3
/** Where a cape is tied, from the nape. */
const CAPE = [0, 1]
export const grip = id => STAFF(id) ? .42 : /^aw-axe/.test(id) ? .3 : TWO(id) ? .15 : .11
/** The skeleton of each people, made once. */
const RIGS = {}, rigOf = me => RIGS[me.n] ||= new Rig(build(T, { who: { ...me, chests: CHESTS, helms: HATS, packs: PACKS, heads: [...['head', 'bald', 'flat'].map(k => me.n + '-' + k), limbs(me) + '-ear'].filter(k => T[k]) }, weapons: Object.fromEntries(names(/^w-/).map(k => { const { ends, bow } = T[k]; if (bow) return [k, { a: bow[0], b: bow[1], at: 0, l: 1 }]; const [a, b] = ends; return [k, { a, b, l: Math.hypot(b[0] - a[0], b[1] - a[1]), at: grip(k.slice(2)) }] })) }), image, me)
/** Every picture this hero can need in this gear, whatever he does. */
export function heroPieces(hero, gear = {}) {
  const me = WHO[hero], { n } = me, l = limbs(me), G = gear, own = id => id?.slice(3), hat = art(G.head), chest = SLEEVE.includes(G.body) ? 'sleeve-' + G.body : l + '-arm'
  return [headOf(me, hat), hat && l + '-ear', hat && hat + '-in', n + '-tail', `${n}-body`, `${l}-leg`, chest, chest + '0', ...(art(G.hands) ? [G.hands, 'hb-' + own(G.hands)] : names(RegExp(`^${l}-(near|far)-`))), hat, G.body, G.shoulder, G.waist, G.neck, G.wrist, G.feet, G.back, 'leg-' + own(G.legs), 'seat-' + own(G.legs), 'w-' + armed(G), G.off, 'w-' + G.off].map(k => T[k + '+' + l] ? k + '+' + l : k).filter(k => T[k])
}
/** The soldiers of the other side: who they are and what they wear in this realm. */
const BODY = ['bark', 'tidemail', 'nomad', 'spore', 'wolf', 'molten', 'starrobe']
export function rivalGear(side, kind, realm) {
  const [who, best] = RIVALS[side][kind], set = SETS[realm], all = Object.fromEntries([['legs', 'le-'], ['feet', 'fe-'], ['waist', 'wa-']].map(([s, k]) => [s, k + set]))
  return [who, { ...all, weapon: best === 'ax-doom' && realm < 3 ? 'ax-wood' : best, body: BODY[realm], ...(kind === 'warrior' ? { shoulder: 'sh-' + set, hands: 'ha-' + set, head: who === 'guard' ? 'visor' : undefined } : {}) }]
}
const beast = (k, boss, realm) => boss ? i => `boss${realm}-${i}` : i => `${k}-${i}@${realm}`, POSES = [0, 1, 2, 3, 4, 5]
/** The pictures of everyone who lives in a realm. Soldiers are put together from pieces, like the hero. */
export const foePieces = (side, k, boss, realm) => boss || !RIVALS[side][k] ? POSES.map(beast(k, boss, realm)) : heroPieces(...rivalGear(side, k, realm))
export const lairPieces = (side, realm, boss) => [...new Set(LAIR[realm].waves.flat())].flatMap(k => k === 'boss' ? boss ? foePieces(side, k, true, realm) : [] : foePieces(side, k, false, realm))

/** The poses only a fight up close has (duel.js): 6 winds up, 7 swings, 8 is through, 9 is hit, 10 is beaten, 11 roars. */
export const duelPieces = realm => [4, 5, 6, 7, 8, 9, 10, 11].map(i => `boss${realm}-${i}`)

/** The six paintings of a pet: 0 to 3 are its steps, 4 is at rest, 5 strikes. */
export const petPieces = id => id ? POSES.map(i => `pet-${id}-${i}`) : []
/** These two are in the air. */
export const WINGED = new Set(['raven', 'raven2', 'raven3', 'phoenix', 'phoenix2', 'phoenix3'])
/** Which pet a painting is of: its greater forms have a number behind the name. */
export const kindOf = id => id.replace(/\d$/, ''), formOf = id => +(id.match(/\d$/) ?? [1])[0] - 1

export const sideOf = hero => new Figure({ hero }).side

export class Painted extends Figure {
  /** The angle he comes back to after a move. */
  /** How large a weapon is in the hand. A staff is as long as its hero is tall, so the smallest people have shorter ones. */
  inHand(id) { return (SCALE[id] || 1) * (STAFF(id) && /^mouse/.test(this.hero) ? .93 : 1) }
  get fore() { const id = armed(this.gear); return STAFF(id) ? this.inHand(id) : 1 }
  get holdAt() { const w = this.way; return w === 'bow' ? .5 : LOW.has(armed(this.gear)) ? -2.45 : LEAN[armed(this.gear)] || (STAFF(armed(this.gear)) ? PLANT : w === 'staff' ? WAND : FRONT)[0] }
  /** Both hands on it in a fight, one while he rests: nobody leans on a staff with a shield or a lamp in the other hand. */
  get planted() { return STAFF(armed(this.gear)) && !ART[this.gear.off]?.held }
  pose(...a) {
    const w = this.way, at = this.atk, low0 = LOW.has(armed(this.gear)), pole = STAFF(armed(this.gear)), [rest0, hx, hy] = low0 ? REAR : pole ? [PLANT[0], PLANT[1], level(WHO[this.hero])] : w === 'staff' ? WAND : [this.holdAt, FRONT[1], FRONT[2]], from0 = this.holdAt; let c = a[0] || this.c, under = 0
    // From the carry into a move that starts in front or below, the blade comes round under him, close past the ground. Over the top it would sweep through his face.
    if (at && low0) { const k = at.m.k[0], u = clamp(at.t / k[0]); if (u < 1 && k[1].sw > -1 && Math.abs((at.from?.sw ?? -2.45) + 2.45) < .6) { under = 1 - u * u * (3 - 2 * u); c = { ...c, sw: mix(k[1].sw - TAU, rest0, under) }; if (c.sw < -Math.PI) c.sw += TAU } }
    const p = super.pose(c, ...a.slice(1))
    // Short legs: he crouches half as deep as the drawn hero did, or they fold up under him. The head sits close on the neck.
    { const down = Math.max(0, c.cr * 1.5) * .55; for (const q of [p.hip, p.sh, p.hd, p.hand, p.neck]) q[1] -= down; p.hd[0] -= 2.5; p.hd[1] += 3 }
    // Taking off, the feet are drawn up over a few frames and not in one.
    const jy = c.jy; if (jy < -6) { const r = 1 - clamp((-jy - 6) / 18); p.f1[0] -= 5 * r; p.f1[1] = Math.min(GY - 4, p.f1[1] + 15 * r); p.f1[2] -= .55 * r; p.f2[0] += 5 * r; p.f2[1] = Math.min(GY - 4, p.f2[1] + 6 * r); p.f2[2] -= .55 * r }
    // Standing, each foot is under its own hip: near leg behind, far leg in front. The other way round the thighs cross.
    const k0 = 21 * (1 - this.pace) * (at && !at.m.air ? 1.35 : 1); p.f1[0] -= k0; p.f2[0] += k0
    // Low down it is a lunge: the back foot slides away with its heel up, instead of the leg folding under him.
    const low = at && !at.m.air ? clamp((p.hip[1] - GY + this.Z.rig.hip - 1) / 9) * clamp(1 + jy / 6) : 0; p.f1[0] -= 8 * low; p.f1[2] += .35 * low; p.f1[1] -= 1.5 * low; p.f2[0] += 5 * low
    // Between blows a weapon goes back to where it is carried (FRONT, or REAR for a dagger).
    const step = Math.sin(this.run * TAU) * this.pace, rest = w === 'bow' ? 0 : (at ? Math.max(1 - at.t / (pole ? .3 : .2), (at.t - .86) / .14) : 1), ca = clamp(rest) * clamp(1.6 - Math.abs(near(c.sw, from0) - c.sw) * (pole ? 1.4 : 2)), carry = p.carry = under || ca * ca * (3 - 2 * ca)
    if (carry) { let q = Math.atan2(p.dy, p.dx); if (!low0) q = near(rest0, q); else if (q > 0) q -= TAU; if (!under) q = mix(q, rest0 + step * .07, carry); const l = mix(Math.hypot(p.dx, p.dy), 1, carry); p.dx = Math.cos(q) * l; p.dy = Math.sin(q) * l; p.hand = [mix(p.hand[0], p.sh[0] + hx - step * 5, carry), mix(p.hand[1], p.sh[1] + hy - Math.abs(step) * 1.5, carry)] }
    if (w === 'staff') p.hand[0] += 5 * (1 - carry)
    p.plant = this.planted ? carry : 0
    // Held up in front of him, a weapon stands behind his face: whatever its size, it never covers it.
    p.guard = !low0 && (carry > .5 || w === 'staff' && !at)
    const free = 1 - carry, up = clamp(-p.dy), z = 1 + .2 * free; p.hand = [p.sh[0] + (p.hand[0] - p.sh[0]) * z + 3 * free, p.sh[1] + (p.hand[1] - p.sh[1]) * z + 3 * (1 - up) * free]
    // Winding up, the fist goes behind the head and not in front of it. Whatever is still too near the face is moved out of the way.
    if (at && w !== 'bow') { const k = clamp(-p.dx * 1.6) * clamp(-p.dy * 2.2) * free; p.hand = [mix(p.hand[0], p.sh[0] - 25, k), mix(p.hand[1], p.sh[1] - 17, k)] }
    // Raised, the arm goes up behind the head, with the fist clear of the hair.
    p.high = p.hand[1] < p.hd[1] + 6 && p.hand[0] > p.hd[0] - 6 && w !== 'bow'; if (p.high) { const x = Math.max(9, p.hand[0] - p.hd[0]), y = p.hand[1] - p.hd[1], d = Math.hypot(x, y) || 1, R = 33; if (d < R) p.hand = [p.hd[0] + x / d * R, p.hd[1] + y / d * R] }
    else if (carry < 1 && p.dx < 0 && p.dy < 0) { const o = [p.hd[0] + 5, p.hd[1] + 6], x = p.hand[0] - o[0], y = p.hand[1] - o[1], d = Math.hypot(x, y) || 1; if (d < 31 && x < 0) p.hand = [o[0] + x / d * 31, o[1] + y / d * 31] }
    else if (!carry) { const o = [p.hd[0] + 2, p.hd[1] + 2], x = p.hand[0] - o[0], y = p.hand[1] - o[1], d = Math.hypot(x, y) || 1, R = 28; if (d < R && p.hand[0] > p.hd[0] - 8) p.hand = [o[0] + x / d * R, o[1] + y / d * R] } this.reachOut(p)
    // The hand closes wherever on the shaft it is when the foot of the staff is on the ground. Running, he lifts it clear.
    if (pole && carry) { const long = this.look(p).L * this.fore / (1 - grip(armed(this.gear))), foot = GY - 2 - 9 * this.pace, at = clamp((foot - p.hand[1]) / (-p.dy * long || 1) - (SPIKE.test(armed(this.gear)) ? .06 : 0), .2, .72); p.slide = (at - grip(armed(this.gear))) * long * carry }
    return p
  }
  /** Where the weapon is: along its shaft from the hand, when that is not where he grips it in a fight. */
  look(p) { const s = super.look(p), k = p.slide; if (!k || s.loose) return s; const on = ([x, y]) => [x - p.dx * k, y - p.dy * k]; return { ...s, hand: on(s.hand), tip: on(s.tip) } }
  /** Where the shoulders are, and how far he can reach. A long reach turns the chest into it: the near shoulder comes forward and the far one goes back. Only then the arm gets a little longer, never much. */
  reachOut(p) {
    const go = f => clamp((f[0] - p.hip[0]) / 16, -1, 1) * this.pace * (this.atk ? 0 : 1); p.t1 = go(p.f1); p.t2 = go(p.f2); const n = Math.sin(p.lean), q = Math.cos(p.lean), S = (u, v) => [p.sh[0] + q * u - n * v, p.sh[1] + n * u + q * v], from = S(-7, 3), x = p.hand[0] - from[0], y = p.hand[1] - from[1], far = clamp((Math.hypot(x, y) - 22) / 20), one = p.plant || 0, k = far * far * (3 - 2 * far) * clamp(x / 20) * (1 - one)
    const me = WHO[this.hero], wide = me.cw || 1, long = (me.arm || 11.6) / 11.6; p.sn = [-7 * wide - p.t1 * 2 + TURN * k, 3 - 2 * k * clamp(-y / 30)]; p.sf = [7 * wide - p.t2 * 2 - 4 * k, 3]; const o = S(...p.sn.map((v, i) => mix(v, p.sf[i], one))), X = p.hand[0] - o[0], Y = p.hand[1] - o[1], d = Math.hypot(X, Y) || 1, m = clamp(d, 13, (p.high ? 48 : 37) * long); p.hand = [o[0] + X / d * m, o[1] + Y / d * m]; return p
  }
  /** A cape streams out behind him, always: less when he stands, more when he runs. It is painted blowing to the left, and cut into strips that follow the cloth. */
  cape(p) {
    const n = this.gear.back, t = T[n], i = t && !PACKS.includes(n) && picture(n); if (!i || this.sil || this.emit) return; const g = this.g, C = this.cloak, N = 14, z = this.Z.rig.z || 1, wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), far = C[C.length - 1], mid = C[C.length >> 1]
    // How far the cloth has swung back from hanging down, at the neck and at the hem. It never hangs all the way down, or it would vanish behind him.
    const q0 = clamp(wrap(Math.atan2(mid.y - C[0].y, mid.x - C[0].x) - Math.PI / 2), .62, 1.5), q1 = q0 + clamp(wrap(Math.atan2(far.y - mid.y, far.x - mid.x) - Math.PI / 2 - q0), -.3, .4), wave = this.run * TAU + (1 - this.pace) * this.t * 2.1
    // One smooth bend from the neck to the hem, with a ripple that grows toward the hem: following every point of the cloth would fold the picture over itself.
    const top = this.spot(p, p.neck), all = -t.x, w = all / N, px = i.width / t.w, end = t.w - all; g.save(); g.translate(top[0] + CAPE[0] * z, top[1] + CAPE[1] * z); g.scale(z, z); let x = 0, y = 0
    for (let j = 0; j < N; j++) { const u = j / N, q = mix(q0, q1, u) - Math.PI / 2 + .3 + Math.sin(u * 5 - wave) * .13 * u, from = j ? 0 : end, to = Math.min(w * 1.5, all - j * w); g.save(); g.translate(x, y); g.rotate(q); if (this.mark) this.reach({ cx: 0, cy: 0, w: t.w, h: t.w }, 0); g.drawImage(i, (all - j * w - to) * px, 0, (to + from) * px, i.height, -to, t.y, to + from, t.h); g.restore(); x -= Math.cos(q) * w; y -= Math.sin(q) * w } g.restore()
  }
  /** Where the weapon's bone goes: its grip in the fist, its length along the pose. */
  arms(p) {
    const s = this.look(p), id = armed(this.gear), len = Math.hypot(...s.d) || 1, { ends, bow } = T['w-' + id], w = this.way, k = bow ? s.L * this.inHand(id) * (bow[2] ? .51 / Math.hypot(bow[2][0] - bow[3][0], bow[2][1] - bow[3][1]) : .62 / 440) : s.L * this.inHand(id) / (Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]) * (1 - grip(id))); return { s, x: s.hand[0], y: s.hand[1], a: Math.atan2(s.d[1], s.d[0]), sx: w === 'bow' ? k : k * len, sy: k * mix(.6, 1, p.fl) * (T['w-' + id].edge || 1) }
  }
  /** Only a thrown weapon is drawn by itself. */
  blade(p) { if (this.emit || this.sil) return; const w = this.arms(p), R = rigOf(WHO[this.hero]), n = 'w-' + armed(this.gear); for (const l of ORDER) R.wear(l, ''); R.wear('weapon', n); R.set('weapon', w.x, w.y, w.a, w.sx, w.sy); const b = R.draw(this.g, ORDER); if (this.mark) this.reach(b, 0) }
  /** An empty hand hangs almost as low as the arm is long, or the elbow stands out behind a narrow back. */
  dangle(from, x, y, me) { const u = x - from[0], v = y - from[1], d = Math.hypot(u, v) || 1, z = Math.max(1, 1.97 * (me.arm || 11.6) / d); return [from[0] + u * z, from[1] + v * z] }
  man(p, bare) {
    if (this.sil || this.emit) return
    const g = this.g, G = this.gear, me = WHO[this.hero], way = this.way, bow = way === 'bow', staff = way === 'staff', R = rigOf(me), n = Math.sin(p.lean), q = Math.cos(p.lean), S = (u, v) => [p.sh[0] + q * u - n * v, p.sh[1] + n * u + q * v]
    g.save(); this.sway = Math.sin(this.run * TAU * 2 - .7) * .07 * this.pace + Math.sin(this.t * 2.4) * .02; const turn = this.turner(p); if (!bare) this.cape(p); turn()
    const { t1, t2, sn, sf } = p, W = this.arms(p), loose = W.s.loose, id = armed(G), two = way === 'blade' && TWO(id), off = T['w-' + G.off] || T[G.off] ? G.off : '', held = off && this.worn('off')?.held, shield = held === 'shield', knife = held === 'blade', wrap = v => Math.atan2(Math.sin(v), Math.cos(v)), aim = Math.atan2(p.dy, p.dx), order = [...ORDER]
    // ---- body and legs
    const tilt = p.lean * .9; R.set('hip', p.hip[0], p.hip[1]); R.set('torso', 0, 0, tilt); const sp = this.Z.rig.sp, c = Math.cos(-tilt), s = Math.sin(-tilt), into = ([x, y]) => { x -= p.hip[0]; y -= p.hip[1]; return [c * x - s * y, s * x + c * y] }
    for (const [side, f, o, t] of [['near', p.f1, -1, t1], ['far', p.f2, 1, t2]]) { const L = T[limbs(me) + '-leg'], h = L.y + L.h - L.ankle - 3, wide = mix(4.6, 3, this.pace) * (me.cw || 1) * (me.hips || 1); R.set('hipjoint-' + side, o * wide + t * 1.6, (o > 0 ? -.4 : 0) + t * .6); R.set('ankle-' + side, f[0] - 2 + Math.sin(f[2]) * h, f[1] - Math.cos(f[2]) * h, f[2]); const b = art(G.feet); const lg = G.legs && art('leg-' + G.legs.slice(3)); R.wear('leg-' + side, lg && b ? '' : limbs(me) + '-leg' + (b ? '-shin' : lg ? '-foot' : '')); R.wear('boot-' + side, b); R.wear('greave-' + side, lg && b ? lg + '-shin' : lg) }
    // ---- arms: a hand turns with what it holds, and the lower arm follows it.
    const tilted = {}, hold = (side, x, y, handle, sh, open) => { const key = side === 'near' ? 'near' : 'far', arm = a => Rig.arm(sh, [x - Math.cos(a) * me.wrist, y - Math.sin(a) * me.wrist], me.arm); let a = Math.atan2(y - sh[1], x - sh[0]), flip = 1, grip = 'fist'
      // An empty fist carries on where the lower arm points. Round a handle there are four ways to close it, two across the arm and two along it: the one that bends the wrist least.
      if (handle === null) for (let i = 0; i < 6; i++) a += wrap(arm(a)[1] - a) * .5
      else { let best = 9, a0; for (const [t, f, k, c] of [[Math.PI / 2, 1, 'hammer', 0], [-Math.PI / 2, -1, 'hammer', 0], [0, 1, 'thrust', .2], [Math.PI, 1, 'thrust', .4]]) { const q = handle + t, off = Math.abs(wrap(q - arm(q)[1])) + c; if (off < best) { best = off; a = a0 = q; flip = f; grip = k } }
        // A wrist gives only so much. What is over half a radian the fist takes back by sitting a little askew on the handle.
        let least = 9; for (let d = -.9; d < .95; d += .1) { const q = a0 + d, cost = Math.max(0, Math.abs(wrap(arm(q)[1] - q)) - .5) + Math.abs(d) * .15 + Math.max(0, Math.abs(d) - .5) * .6; if (cost < least - 1e-6) { least = cost; a = q } } }
      tilted[key] = arm(a)[0]; (this.bends ||= {})[key] = wrap(arm(a)[1] - a)
      const b = into(sh); R.set('shoulder-' + key, b[0], b[1]); R.set('wrist-' + key, -me.wrist, 0); R.set('hand-' + key, x, y, a, 1, flip); const glove = art(G.hands), back = glove && 'hb-' + glove.slice(3); R.wear('hand-' + key, key === 'near' ? (back || grip) : glove || grip); R.wear('arm-' + key, (SLEEVE.includes(G.body) ? 'sleeve-' + G.body : limbs(me) + '-arm') + ((open || y < sh[1] - 4) && (!G.body || G.body === 'rags' || SLEEVE.includes(G.body)) ? '' : '0')); R.wear('cuff-' + key, art(G.wrist)) }
    const N = S(...sn), F = S(...sf), pull = 10 + p.pl * 16, rest = p.plant || 0, swing = Math.sin(this.run * TAU) * this.pace, idle = rest ? this.dangle(N, p.sh[0] - 12 - swing * 7, p.sh[1] + 21 - Math.abs(swing) * 3, me) : N; idle[1] = Math.min(idle[1], GY - 19); const h1 = loose ? [p.sh[0] + 24, p.sh[1] + 6] : bow ? [p.hand[0] - p.dx * pull, Math.max(p.hand[1] - p.dy * pull, Math.min(p.hand[1] + 26, p.hd[1] + 22))] : [mix(p.hand[0], idle[0], rest), mix(p.hand[1], idle[1], rest)]
    hold('near', h1[0], h1[1], loose || rest > .5 ? null : bow ? aim - Math.PI / 2 : aim, N)
    const free = this.dangle(F, p.sh[0] + 14 + swing * 7, p.sh[1] + 21 - Math.abs(swing) * 3, me), on = staff ? mix(13, -11, clamp((Math.hypot(p.hand[0] - F[0], p.hand[1] - F[1]) - 18) / 16)) * (1 - rest) : -9.5, k = loose ? 0 : two ? 1 : staff ? STAFF(id) ? 1 : 1 - p.carry : 0, grab = [p.hand[0] + p.dx * on, p.hand[1] + p.dy * on], both = k > .5
    const h2 = held ? S(shield ? 19 : 21, shield ? 16 : 13) : bow ? p.hand : [mix(free[0], grab[0], k), mix(free[1], grab[1], k)]; const point = T['w-' + off]?.aim ?? (p.dx < 0 ? .25 : -.35); hold('far', h2[0], h2[1], bow ? aim - Math.PI / 2 : both ? aim : knife ? point : null, F, both)
    // ---- what he wears
    const hat = art(G.head), pads = art(G.shoulder), seat = G.legs && art('seat-' + G.legs.slice(3)); R.wear('body', me.n + '-body'); R.wear('seat', seat); R.wear('chest', art(G.body)); R.wear('belt', art(G.waist)); { const top = art(G.body), [x, w] = T[top || me.n + '-body'].waist, z = top ? .82 * (me.cw || me.w) : 1, wide = (w * z + 2.5) / (26.8 * (me.cw || me.w)); R.set('girdle', x * z, 0, 0, wide, .45 + .55 * Math.min(1.05, wide)) }/* A belt reaches from side to side of what it goes round: the hips, or the chest piece over them. */ R.wear('neck', art(G.neck)); R.wear('head', headOf(me, hat)); R.wear('tail', me.n + '-tail'); R.wear('ear', hat && me.over ? me.n + '-ear' : hat && OPEN.has(hat) ? limbs(me) + '-ear' : ''); R.wear('helm', hat); R.wear('lining', hat); R.wear('shield', knife ? 'w-' + off : off); R.wear('back', bare || !PACKS.includes(G.back) ? '' : G.back); R.wear('pad-near', pads); R.wear('pad-far', shield ? '' : pads)
    const turned = p.lean * .45 - .04 + this.sway * .4; R.set('head', p.hd[0] + 1 + (me.hx || 0), p.hd[1] - (me.up || 0) + (me.hy || 0), turned, me.skull || 1, me.skull || 1); { const [x, y, w, h] = FITS[me.n]?.[hat] || me.hat; R.set('helm', x, y, 0, w, h) } { const [x, y] = into(S(0, -1)); R.set('collar', x, y) } // Shoulder plates sit on top of the upper arm and lean with it.
    for (const [k, [u, v], o] of [['near', sn, -1.5], ['far', sf, 1.5]]) { const q = tilted[k], [x, y] = into(S(u + o, v - 2)), d = q - tilt, up = k === 'near' ? clamp(-Math.sin(q) * 1.4) : 0; R.set('plate-' + k, x + Math.cos(d) * 3.4 - 3.5 * up - (me.pad || 0) * .5, y + Math.sin(d) * 3.4 + 8 * up + (me.pad || 0), -tilt * .3 - Math.cos(q) * .55 - .3 * up) } // Under a raised arm the plate slides down the back of the shoulder, clear of his face.
    if (knife) { const k = this.Q.L * (off === 'of-claw' ? .32 : .4) / 500; R.set('shield', h2[0], h2[1], point, k, k * (T['w-' + off].edge || 1)) } else R.set('shield', h2[0], h2[1] - (shield ? 0 : 2), held === 'light' || shield ? 0 : -.08)
    // ---- the weapon
    R.wear('weapon', loose ? '' : 'w-' + id); R.set('weapon', W.x, W.y, W.a, W.sx, W.sy); for (const k of ['a', 'b']) R.wear('string-' + k, bow && T['w-' + id].bow[2] ? 'string' : '')
    const tips = T['w-' + id].bow; if (bow && tips[2]) { const [o, to, ...ends] = tips, c = Math.cos(W.a), s = Math.sin(W.a), r = -Math.atan2(to[1] - o[1], to[0] - o[0]), pt = ([x, y]) => { x = (x - o[0]) * W.sx; y = (y - o[1]) * W.sx; const X = Math.cos(r) * x - Math.sin(r) * y, Y = Math.sin(r) * x + Math.cos(r) * y; return [W.x + c * X - s * Y, W.y + s * X + c * Y] }, [u, v] = ends.map(pt), m = p.pl > .05 ? h1 : [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; for (const [k, a] of [['a', u], ['b', v]]) R.set('string-' + k, a[0], a[1], Math.atan2(m[1] - a[1], m[0] - a[0]), Math.hypot(m[0] - a[0], m[1] - a[1]), 1) }
    // ---- which layer is in front, for this pose
    const move = (names, next) => { for (const n of names) order.splice(order.indexOf(n), 1); order.splice(order.indexOf(next), 0, ...names) }
    if (knife) move(['shield'], 'hand-near'), move(['arm-far', 'cuff-far'], 'arm-near'), move(['hand-far'], 'hand-near') // the fingers close over the handle
    if (bow) { move(['weapon'], 'arm-far'); move(['string-a', 'string-b'], 'leg-near') }
    // The far arm reaches across his chest, with its shoulder plate on top of it.
    else if (rest > .5) move(['weapon', 'hand-far'], 'arm-near')
    else if (both) { move(['arm-far', 'cuff-far', 'pad-far'], 'arm-near'); move(['hand-far'], 'hand-near') } else if (staff) move(['weapon'], 'arm-near')
    const face = (a, b) => { const f = [p.hd[0] + 7, p.hd[1] + 6], x = b[0] - a[0], y = b[1] - a[1], u = clamp(((f[0] - a[0]) * x + (f[1] - a[1]) * y) / (x * x + y * y || 1)); return Math.hypot(a[0] + x * u - f[0], a[1] + y * u - f[1]) < 15 }
    // Raised, or swung flat round the far side of him, the arm goes behind the head and the weapon with it. So does anything that would cross his face.
    const rx = p.hd[0] - 2 - W.x, ry = p.hd[1] - 3 - W.y, ux = Math.cos(W.a), uy = Math.sin(W.a), across = !loose && (staff && p.dx < .15 || rx * ux + ry * uy > 14) && Math.abs(rx * uy - ry * ux) < 24
    const butt = both && !staff && Math.hypot(W.x - ux * 16 - p.hd[0], W.y - uy * 16 - p.hd[1]) < 34 && p.dy > -.1
    const behind = !bow && !loose && (p.high || p.fl < .6 && p.dy < -.06 || face(N, h1)); if (behind) { move(['weapon'], 'head'); move(both ? ['hand-far', 'hand-near'] : ['hand-near'], 'head') }
    else { if ((across || butt || p.guard) && !bow) move(['weapon'], 'head'); if (rest > .5) move(['hand-far'], 'head'); else if (both && face(F, h2)) move(['hand-far'], across ? 'weapon' : 'head')
      // With the fist beside the head, the whole arm is in front of it.
      if (h1[1] < p.hd[1] + 17) move(['arm-near', 'cuff-near', 'pad-near'], bow ? 'hand-near' : 'weapon' && order.indexOf('weapon') > order.indexOf('head') ? 'weapon' : 'hand-near') }
    for (const s of ['near', 'far']) { order.splice(order.indexOf('cuff-' + s), 1); order.splice(order.indexOf('hand-' + s) + 1, 0, 'cuff-' + s) }
    const box = R.draw(g, order); if (this.mark) this.reach(box, 0); g.restore()
  }
  /** A soldier of the other side. He is drawn by the same hand as the hero, turned round and dressed for the realm. */
  rival(e, t, near) {
    if (this.emit) return; const [who, gear] = rivalGear(this.side, e.k, this.realm), { weapon } = gear, keep = {}, g = this.g, names = ['hero', 'gear', 'c', 'run', 'pace', 'atk', 'fierce', 'cloak', 'hx', 'low', 't', 'blink', 'tier', 'dim', 'size0']; for (const n of names) keep[n] = this[n]
    const bow = /^(bo-|oa-bo)/.test(weapon), staff = STAFF(weapon), a = near || bow || staff ? Math.sin(t * 5) : 0, wind = Math.max(0, a), hit = Math.max(0, -a)
    this.hero = who; this.tier = 0; this.gear = gear; this.atk = null; this.fierce = 1; this.hx = 0; this.t = t; this.blink = 1; this.low = 0; this.pace = near ? 0 : .8; this.run = t * 1.1
    this.c = { ...REST, sw: bow ? .05 : staff ? -1.3 + hit * .8 : this.holdAt - wind * 1.8 + hit * 1.6, re: bow ? 17 : 11 + hit * 9, lean: hit * .3 - wind * .12, ox: hit * 9 - wind * 4, cr: hit * 5, pl: bow ? wind : 0 }
    g.save(); g.scale(-1, 1); g.translate(0, -GY); const p = this.pose(), n = this.spot(p, p.neck), chain = k => Array.from({ length: 10 }, (_, i) => ({ x: n[0] - i * k * .82, y: n[1] + i * k * .3 + Math.sin(t * 5 - i * .8) * i * .5 })); this.cloak = chain(6); this.man(p); g.restore(); Object.assign(this, keep)
  }
  /** The pet beside him. at: its steps so far, still: whether they stand, bite: 0 to 1 through a strike. */
  companion(id, { x, z, at, still, bite, s }) {
    if (this.emit || this.sil) return; const g = this.g, up = WINGED.has(id), n = bite > .25 && bite < .8 ? 5 : still && !up ? 4 : Math.floor(at) % 4, c = picture(`pet-${id}-${n}`); if (!c) return
    const t = T[`pet-${id}-${n}`], q = still && !up && n === 4 ? Math.sin(this.t * 3) * .015 : 0; g.save(); g.translate(x, GY + 2 - z); g.scale(s * (1 + q), s * (1 - q)); g.drawImage(c, t.x, t.y, t.w, t.h); g.restore()
  }
  /** A monster in one of its six paintings: 0 to 3 are its steps, 4 is on guard, 5 strikes. x is where it stands. Bosses tower over him. */
  creature(e, x, s, near, lit = 0) {
    if (this.emit || this.sil) return; const g = this.g, w = (e.age * 2.1 + (e.id || 0)) * .38 % 1, far = Math.floor(e.age * (e.boss ? 5 : 7) % 4), of = beast(e.k, e.boss, e.realm ?? this.realm); let n = near ? w > .78 ? 5 : 4 : far
    // On later laps a boss has a blow of its own, in three paintings: it winds up, swings and follows through.
    if (near && e.boss && this.veil && w > .62) { const m = w < .78 ? 6 : w < .88 ? 7 : 8; if (picture(of(m))) n = m }
    const name = of(n), c = picture(name); if (!c) return
    // On guard it breathes and draws back a little before it strikes. Then it lunges.
    const t = T[name.split('@')[0]], b = n === 5 || n > 6 ? Math.sin((w - .78) / .22 * Math.PI) : 0, q = (e.sq || 0) * .13 + (n === 4 ? Math.sin(e.age * 6) * .015 - clamp((w - .64) / .14) * .07 : 0); g.save(); g.translate(x - b * (e.boss ? 20 : 12), GY - (e.z || 0) + 3 - b * 4); g.scale(s * (1 + q), s * (1 - q)); g.drawImage(c, t.x, t.y, t.w, t.h)
    if (lit) { g.globalCompositeOperation = 'lighter'; g.globalAlpha *= lit; g.drawImage(c, t.x, t.y, t.w, t.h) } g.restore()
  }
}
