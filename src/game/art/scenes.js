import { TAU, H, GY, HZ, ZOOM, hash } from './util.js'
import { ST, begin, form, poly, stroke, dry } from './brush.js'
import { under } from './realms.js'
/* Scenery. The sky and four depths of every realm are paintings (src/assets/scenery), laid out as strips that repeat and slide past at
   different speeds, and faded towards the sky the further away they are. The ground, its small growth and the sun are drawn here. No outlines,
   so the characters in front always stand out. Nothing is loaded until sight() asks for it; until then there is a plain sky. */
const URLS = import.meta.glob('../../assets/scenery/*.webp', { eager: true, query: '?url', import: 'default' }), SEEN = new Map()
/** The rows of a sheet that hold something, in its own pixels: where they begin and how many. Read from a small copy. */
const filled = c => {
  const t = document.createElement('canvas'), g = t.getContext('2d', { willReadFrequently: true }), n = 80, w = 240; t.width = w; t.height = n; g.drawImage(c, 0, 0, w, n); const d = g.getImageData(0, 0, w, n).data; let a = 0, b = n; const bare = y => { for (let i = y * w * 4 + 3; i < (y + 1) * w * 4; i += 4) if (d[i] > 0) return false; return true }
  while (a < n - 1 && bare(a)) a++; while (b > a + 1 && bare(b - 1)) b--; const y = Math.max(0, Math.floor((a - 1) / n * c.height)); t.width = t.height = 0; return [y, Math.min(c.height, Math.ceil((b + 1) / n * c.height)) - y]
}
const fetched = async n => { const r = await fetch(new URL(URLS[`../../assets/scenery/${n}.webp`], import.meta.url)); if (!r.ok) throw Error(n + ' ' + r.status); return createImageBitmap(await r.blob()) }
/** Gets the paintings of a realm. Two realms are kept: the one he is in and the one he goes to. */
const sight = (i, veil) => {
  const R = under(i, veil), id = R.key ?? R.id, was = SEEN.get(id); if (was) { SEEN.delete(id); SEEN.set(id, was); return was.done }
  const o = {}; SEEN.set(id, o); o.done = Promise.all(['sky', 'bits', 0, 1, 2, 3].map(n => fetched(`${i}-${n}`))).then(async ([day, bits, ...sheets]) => {
    const sky = R.veil ? await hung(day, R.veil, true) : day; if (R.veil) for (const [n, c] of sheets.entries()) sheets[n] = await hung(c, R.veil)
    // The far strips are a third empty sky. Cut off, they take less memory and less work in every picture.
    const layers = await Promise.all(sheets.map(async (c, n) => { const [y, h] = filled(c), m = misty(c, n, y, h, R), o = await createImageBitmap(m), k = (HZ + 6) / c.height; o.y = y * k; o.h = h * k; c.close(); m.width = m.height = 0; return o })); Object.assign(o, { sky, bits, layers }); for (const [k, v] of SEEN) { if (SEEN.size <= 2) break; if (!v.sky) continue; SEEN.delete(k); for (const c of [v.sky, v.bits, ...v.layers]) c.close(); for (const [n, S] of SCENES) if (S.id === k) { drop(S); SCENES.delete(n) } }
  }).catch(e => { SEEN.delete(id); throw e }); return o.done
}
/* Low over the ground hangs a pale mist, thickest in the middle distance: it takes the detail and the colour out of what stands right behind the fighters. Painted into the strips once, so it costs nothing later. MIST: how much of it lies over each strip, far to near, where it meets the ground. */
/** A painting under the sky of a later lap: dyed in its colour, and darker. Done once, like the mist. */
const hung = async (c, V, sky) => { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const g = o.getContext('2d'), all = f => { g.fillStyle = f; g.fillRect(0, 0, o.width, o.height) }; g.drawImage(c, 0, 0); g.globalCompositeOperation = 'color'; g.globalAlpha = .62; all(V.wash); g.globalCompositeOperation = 'source-over'; g.globalAlpha = sky ? V.dim + .14 : V.dim; all(V.deep); g.globalAlpha = 1; if (!sky) { g.globalCompositeOperation = 'destination-in'; g.drawImage(c, 0, 0) } const b = await createImageBitmap(o); c.close(); o.width = o.height = 0; return b }
const MIST = [.62, .66, .6, .34], LIGHT = [.46, .4] // and how much of it the two strips of ground behind him take on
const misty = (c, i, y, h, R) => { const o = document.createElement('canvas'); o.width = c.width; o.height = h; const g = o.getContext('2d'), k = c.height / (HZ + 6), q = g.createLinearGradient(0, 70 * k - y, 0, (HZ - 4) * k - y); g.drawImage(c, 0, -y); q.addColorStop(0, R.mist + '00'); q.addColorStop(.62, R.mist + hexa(MIST[i] * .7)); q.addColorStop(1, R.mist + hexa(MIST[i])); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(0, 0, o.width, h); return o }
const hexa = a => Math.round(a * 255).toString(16).padStart(2, '0')
const TW = 960, SCENES = new Map()
/* How fast each part goes by, for every fighter unit he walks. Depth comes from the differences: far things barely move, the ground speeds up
   towards the viewer. The second strip of floor is the one he stands on, so it has to keep pace with him (ZOOM). */
const SPEED = { layers: [.015, .045, .1, .21], floor: [.36, ZOOM, .92], front: 1.3 }
const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), tint = (a, b, t) => { const x = hx(a), y = hx(b); return '#' + x.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (y[i] - v) * t))).toString(16).padStart(2, '0')).join('') }
// Most of a layer is empty sky, and empty pixels cost as much to move as painted ones. Cuts a sheet down to the rows that hold something.
const trim = (c, s, soft) => {
  const [y, h] = filled(c), o = document.createElement('canvas'); o.width = c.width; o.height = h; o.getContext('2d', soft).drawImage(c, 0, -y); o.y = y / s; o.h = h / s; c.width = c.height = 0; return o
}
const drop = S => { for (const c of [S.sun, S.glow, S.front, ...S.floor, ...S.own]) if (c) c.width = c.height = 0 }
// soft: for whoever draws without the graphics chip. Anything that lives there has to be fetched back, which waits for the live fight each time.
// Such a set is not kept, and is given back with drop(): the fight may be on this same page (less motion), still showing the one that is kept.
const paintScene = (R, s, soft) => {
  const P = SEEN.get(R.key ?? R.id), ready = !!P?.sky, key = (R.key ?? R.id) + '@' + s.toFixed(3) + ready; if (!soft && SCENES.has(key)) return SCENES.get(key); while (!soft && SCENES.size) { const k = SCENES.keys().next().value; drop(SCENES.get(k)); SCENES.delete(k) }
  let z = R.id.length * 977 + R.id.charCodeAt(1) * 31; const rnd = (a = 1, b) => { z = (z * 16807 + 11) % 2147483647; const u = z / 2147483647; return b === undefined ? u * a : a + u * (b - a) }, keep = ST.boil; ST.boil = 0; begin(z % 3000)
  const sheet = (w = TW) => { const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(H * s); const g = c.getContext('2d', soft); g.scale(s, s); g.px = s; g.lineJoin = 'round'; return g }, id = R.id, W0 = '#fff3d6', DK = tint(R.body, '#05030a', .4)
  const round = (g, x, fn) => { const k = ST.seed, q = z; for (const d of [-TW, 0, TW]) if (x + d > -260 && x + d < TW + 260) { ST.seed = k; z = q; g.save(); g.translate(x + d, 0); fn(g); g.restore() } }
  // ---- the sky, plain until the painting is there
  let sky = P?.sky; const own = []; if (!ready) { const g = sheet(), q = g.createLinearGradient(0, 0, 0, HZ); R.sky.forEach((c, i) => q.addColorStop(i / 3, c)); g.fillStyle = q; g.fillRect(0, 0, TW, H); own.push(sky = g.canvas) }
  // ---- sun or moon, on its own small sheet
  let sun = null; if (R.sun) {
    const r = R.sun[2], D = r * 6, c = document.createElement('canvas'), g = c.getContext('2d', soft), disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill() }; c.width = c.height = Math.round(D * s); g.scale(s, s); g.translate(D / 2, D / 2)
    if (id === 'eclipse') { const p = [], n = 44; for (let i = 0; i < n; i++) { const a = i / n * TAU, d = r * (i % 2 ? 1.07 : 1.16 + hash(i) * .14); p.push([Math.cos(a) * d, Math.sin(a) * d]) } g.fillStyle = '#ffb347'; g.fill(poly(p, 1)); disc(r * 1.07, '#ffe9a8'); disc(r, R.sun[3]) }
    else { disc(r, R.sun[3]); if (id === 'tide') for (const [x, y, k] of [[-.35, -.3, .2], [.3, .35, .15], [.1, -.5, .1], [-.2, .4, .1], [.5, -.1, .08]]) { g.fillStyle = tint(R.sun[3], '#58c4c8', .3); g.beginPath(); g.arc(x * r, y * r, k * r, 0, TAU); g.fill() } }
    sun = c
  }
  // ---- ground: strips from far to near that slide past each other, then a few dark shapes right in front of the viewer
  // tall: how large the third drawing is, the one that stands upright (a pillar, a mushroom, a crystal), beside the two low ones.
  const bit = (g, tall) => {
    const h = rnd(), n = Math.floor(rnd(3)), w = (26 + h * 14) * (n === 2 ? tall : 1), c = id === 'cinder' ? ['#ff6a1a', '#ffd070'] : id === 'eclipse' ? ['#c8922e', '#ffe9a8'] : null
    if (c && h > .45) { const p = [[0, GY + 4 + h * 4], [13, GY + 13], [22, GY + 11 + h * 9], [40, GY + 26]]; g.fillStyle = c[0]; g.fill(stroke(p, 3.6)); g.fillStyle = c[1]; g.fill(stroke(p, 1.5)) }
    else if (ready) g.drawImage(P.bits, n * 128, 0, 128, 128, -w / 2, GY + 2 - w, w, w)
  }
  // Something small standing at height y, k times its size.
  const place = (g, n, y0, y1, k0, k1, tall = 1) => { for (let i = 0; i < n; i++) { const y = rnd(y0, y1), k = rnd(k0, k1); round(g, (i + rnd()) * TW / n, g => { g.translate(0, y); g.scale(k, k); g.translate(0, -GY); bit(g, tall) }) } }
  const wave = (y, amp, a) => Array.from({ length: TW / 20 + 3 }, (_, i) => { const x = i * 20 - 20, u = x / TW * TAU; return [x, y + (Math.sin(u * 3 + a) + Math.sin(u * 7 + a * 2.3) * .5) * amp, 0] })
  const near = '#000000', soil = [tint(tint(tint(R.ground, R.turf, .85), R.sky[2], .16), R.mist, LIGHT[0]), tint(tint(R.ground, R.turf, .5), R.mist, LIGHT[1]), tint(R.ground, near, .1)], few = id === 'wood' ? 2 : 1
  const strip = (i, y, end, amp) => {
    const g = sheet(), top = wave(y, amp, i * 1.9), p = form([...top, [TW + 20, end, 1], [-20, end, 1]]), c = soil[i]; g.fillStyle = c; g.fill(p); g.save(); g.clip(p); const h = end - y
    for (let n = 0; n < 60; n++) { const v = rnd(); dry(g, rnd(TW), y + v * h, rnd(30, 90) * (1 + i * .5), (3 + v * 4) * (.6 + i * .5), 0, tint(c, rnd() < .5 ? R.turf : near, .4), .5) } g.restore()
    g.fillStyle = tint(c, R.turf, .7); g.fill(stroke(top.filter((_, n) => n % 2 === 0), 1.4 + i * .5, 1, 1)); return g
  }
  const floor = [strip(0, HZ, HZ + 24, 1), strip(1, HZ + 14, GY + 28, 1.6), strip(2, GY + 21, H + 4, 2.4)], front = sheet()
  { const g = floor[1], c = tint(soil[1], W0, .07), up = wave(GY - 7, 1.2, 4), dn = wave(GY + 11, 1.4, 1).reverse(); g.fillStyle = c; g.fill(form([...up, ...dn])) } // the trodden path under their feet
  place(floor[0], 16 * few, HZ + 3, HZ + 10, .35, .5); place(floor[1], 9 * few, HZ + 18, HZ + 23, .6, .8); place(floor[2], 5 * few, GY + 28, GY + 34, 1, 1.3)
  // What passes in front stays below the feet (GY), so it never hides a fighter or a blow, and is as sparse in every realm.
  place(front, 5, H + 2, H + 8, 2.2, 3, id === 'eclipse' ? 1 : .5); front.globalCompositeOperation = 'source-atop'; front.fillStyle = tint(DK, R.ground, .3); front.globalAlpha = .6; front.fillRect(0, 0, TW, H)
  let glow = null; if (R.sun) { glow = document.createElement('canvas'); glow.width = glow.height = 256; const g = glow.getContext('2d', soft), q = g.createRadialGradient(128, 128, 15, 128, 128, 128); q.addColorStop(0, `rgba(${R.sun[4]},.75)`); q.addColorStop(.3, `rgba(${R.sun[4]},.26)`); q.addColorStop(1, `rgba(${R.sun[4]},0)`); g.fillStyle = q; g.fillRect(0, 0, 256, 256) }
  ST.boil = keep; const S = { id: R.key ?? id, s, own, sky, sun, glow, D: R.sun ? R.sun[2] * 6 : 0, layers: ready ? P.layers : [], floor: floor.map(g => trim(g.canvas, s, soft)), front: trim(front.canvas, s, soft) }; if (!soft) SCENES.set(key, S); return S
}
export { TW, SPEED, paintScene, drop, sight }
