import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { SITE } from '../../lib/links'
import { short, tr } from '../../lib/words'
import { SIDES } from '../rules/races'
import type { Player } from '../rules/standing'
import { held, poses } from '../rules/stances'
import { Bolt, calling, faceOf, file, Flame } from './Nameplate'
import { sealOf } from './Seal'
import type { Art } from './useGame'

/** The shape most feeds show whole. */
export const CARD = { w: 1080, h: 1350 }
// Small enough that the tallest staff stays on the picture, below the name of the game.
const HERO = 1.5
const FEET = 880, INK = '#0a0d1c', TITLE = "'Lilita One', 'Gabarito Variable', sans-serif", TEXT = "'Gabarito Variable', sans-serif"
/** The metal of each side, as on its nameplate (ranks.css). */
const METAL = {
  dawn: { trim: ['#ffe48a', '#d99a1e'], fill: ['#14307e', '#2a5fd0', '#1b44a4'], frame: '#ffcf4a', disc: '#4d80d8' },
  maw: { trim: ['#8f8794', '#3b3542'], fill: ['#3a0f16', '#a32a26', '#64181c'], frame: '#8f8794', disc: '#b5532f' }
}
const picture = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i }
/** A sign of the app as a picture, so the card never has a drawing of its own for the same thing. */
async function sign(el: ReactElement, px: number) {
  await null // React draws nothing at once while it is still busy with the page that asked for the card
  const box = document.createElement('div'), root = createRoot(box); flushSync(() => root.render(el)); const svg = box.querySelector('svg'); let out: HTMLImageElement | null = null
  if (svg) { svg.setAttribute('width', String(px)); svg.setAttribute('height', String(px)); out = await picture('data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))) } root.unmount(); if (!out) throw Error('A sign is missing'); return out
}
type Pen = CanvasRenderingContext2D
/** Writes a line no wider than `max`, with a dark edge if it stands on a picture. Returns its width. */
function write(g: Pen, s: string, x: number, y: number, o: { px: number; max: number; fill: string; edge?: number; font?: string; align?: CanvasTextAlign }) {
  let px = o.px; const set = () => { g.font = `${o.font ? 700 : 400} ${px}px ${o.font ?? TITLE}` }; set(); while (px > 16 && g.measureText(s).width > o.max) { px -= 2; set() }
  g.textAlign = o.align ?? 'left'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; if (o.edge) { g.strokeStyle = INK; g.lineWidth = o.edge * px / o.px; g.strokeText(s, x, y) } g.fillStyle = o.fill; g.fillText(s, x, y); return g.measureText(s).width
}
/** The outline of a nameplate: a pointed banner for the Unbroken, a plate with teeth for the Relentless. */
function plate(side: Player['side'], x: number, y: number, w: number, h: number) {
  const q = new Path2D(), t = 24, a: [number, number][] = side === 'dawn' ? [[t, 0], [w - t, 0], [w, h / 2], [w - t, h], [t, h], [0, h / 2]]
    : [[0, 0], [t, 13], [t * 2, 0], [w - t * 2, 0], [w - t, 13], [w, 0], [w - 9, h * .26], [w, h / 2], [w - 9, h * .74], [w, h], [w - t, h - 13], [w - t * 2, h], [t * 2, h], [t, h - 13], [0, h], [9, h * .74], [0, h / 2], [9, h * .26]]
  a.forEach(([i, j], n) => n ? q.lineTo(x + i, y + j) : q.moveTo(x + i, y + j)); q.closePath(); return q
}
const fade = (g: Pen, c: string[], x0: number, y0: number, x1: number, y1: number) => { const q = g.createLinearGradient(x0, y0, x1, y1); c.forEach((k, i) => q.addColorStop(c.length === 3 ? [0, .62, 1][i] : i, k)); return q }

/**
 * The picture a player shares: the hero in the realm of the moment, between the banners of the side, with the streak and the nameplate.
 * line: what stands in place of the streak for a month of the chronicle, on how many days a habit was done and when. Never which one.
 * It holds what the leaderboard shows anyway and nothing else: no habit, no food, no weight. The hero is drawn by the game itself, so new gear and capes are in it.
 */
export async function heroCard(art: Art, p: Player, { named, realm, line: says }: { named: boolean; realm: number; line?: [string, string] }): Promise<HTMLCanvasElement> {
  const cv = document.createElement('canvas'), { w: W, h: H } = CARD, side = SIDES[p.side], m = METAL[p.side], worn = held(p.worn, poses(p.worn)); cv.width = W; cv.height = H; const g = cv.getContext('2d')!
  const [flag, crest, logo, face, flame, bolt, seal] = await Promise.all([picture(file(`banner-${p.side}`)), picture(file(`crest-${p.side}`)), picture('./logo.png'), faceOf(art, p.race, undefined, p.worn), sign(<Flame />, 200), sign(<Bolt />, 96), p.book ? picture(sealOf(p.book)) : null, art.dress(p.race, worn), document.fonts.load(`40px ${TITLE}`), document.fonts.load(`700 40px ${TEXT}`)])
  g.imageSmoothingQuality = 'high'; await art.backdrop(cv, realm, { s: 3.6, feet: FEET })
  // The scenery steps back a little, so the hero is the brightest thing in it.
  g.fillStyle = 'rgb(8 12 32 / .22)'; g.fillRect(0, 0, W, H)
  const fh = 500, fw = fh * flag.width / flag.height; g.drawImage(flag, 26, 0, fw, fh); g.drawImage(flag, W - 26 - fw, 0, fw, fh)
  const z = art.sizeOf(p.race, worn), own = document.createElement('canvas'); own.width = W; own.height = 1000; const f = art.stand(own, { worn, race: p.race, realm, tier: 1, shot: [HERO / z, 0, -78 * z] }); g.drawImage(own, 0, FEET - 500 - 78 * 1000 * HERO / 320); f.dispose(); own.width = own.height = 0
  g.drawImage(logo, (W - 520) / 2, 22, 520, 520 * logo.height / logo.width)
  // Below him everything stands on one dark plane with a hard, slanted edge.
  g.fillStyle = m.frame; g.beginPath(); g.moveTo(0, 962); g.lineTo(W, 930); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.fillStyle = '#0c1733'; g.beginPath(); g.moveTo(0, 970); g.lineTo(W, 938); g.lineTo(W, H); g.lineTo(0, H); g.fill()
  // The streak, or what the side stands for while there is none.
  const running = !says && p.streak > 1, line = says ? says[0] : running ? tr('{n} day in a row|{n} days in a row', { n: p.streak }) : side.motto, room = running ? 800 : 960; g.font = `400 104px ${TITLE}`; const wide = Math.min(room, g.measureText(line).width), left = (W - wide - (running ? 124 : 0)) / 2
  if (running) g.drawImage(flame, left - 6, 906, 124, 124); write(g, line, running ? left + 124 : left, 1010, { px: 104, max: room, fill: '#ffd45c', edge: 22 })
  if (says) write(g, says[1], W / 2, 1044, { px: 34, max: 900, fill: '#fff', font: TEXT, align: 'center' })
  // The nameplate.
  const x = 40, y = 1056, w = W - 80, h = 166, herald = p.worn.plate === 'herald', rim = herald ? 18 : 7; g.fillStyle = fade(g, herald ? ['#ffe48a', '#d99a1e'] : m.trim, 0, y, 0, y + h); g.fill(plate(p.side, x, y, w, h))
  // The Herald's is held by a chain, gold and teal by turns, as in ranks.css.
  if (herald) { g.save(); g.clip(plate(p.side, x, y, w, h)); for (const e of [y, y + h - 18]) { g.fillStyle = INK; g.fillRect(x, e, w, 18); for (let i = 0; i * 40 < w; i++) for (const [c, dx, dy] of [[i % 2 ? '#18bfae' : '#ffd45c', 2, 2], [i % 2 ? '#0c5f62' : '#a8640f', 12, 7]] as const) { const l = x + i * 40 + dx, t = e + dy, W2 = 40 - dx * 2, H2 = 18 - dy * 2, b = dx === 2 ? 7 : 0; g.fillStyle = c; g.beginPath(); for (const [a, o] of [[0, H2 / 2], [b, 0], [W2 - b, 0], [W2, H2 / 2], [W2 - b, H2], [b, H2]]) g.lineTo(l + a, t + o); g.fill() } } g.restore() }
  g.fillStyle = fade(g, m.fill, x, y, x + w, y + 40); g.fill(plate(p.side, x + (herald ? 10 : 7), y + rim, w - (herald ? 20 : 14), h - rim * 2))
  // The sigil stands before the face, never over it.
  const cx = x + (p.worn.sigil ? 196 : 112), cy = y + h / 2, r = 58; g.save(); g.beginPath(); if (p.side === 'dawn') g.arc(cx, cy, r, 0, Math.PI * 2); else { const c = 16; for (const [i, j] of [[-r + c, -r], [r - c, -r], [r, -r + c], [r, r - c], [r - c, r], [-r + c, r], [-r, r - c], [-r, -r + c]]) g.lineTo(cx + i, cy + j); g.closePath() }
  g.fillStyle = m.disc; g.fill(); g.lineWidth = 12; g.strokeStyle = m.frame; g.stroke(); g.clip(); g.drawImage(face, cx - r, cy - r, r * 2, r * 2); g.restore()
  if (p.worn.sigil) { const c = document.createElement('canvas'); c.width = c.height = 76; await art.drawItem(c, `sigil-${p.worn.sigil}`); g.drawImage(c, cx - r - 90, cy - 38) }
  const tx = cx + r + 28, right = x + w - 178, name = named ? p.name : calling(p), n = write(g, name, tx, y + 74, { px: 62, max: right - tx - (seal ? 70 : 0) - (herald ? 66 : 0), fill: herald ? '#ffe48a' : '#fff', edge: 10 }); if (seal) g.drawImage(seal, tx + n + 14, y + 24, 56, 56)
  if (herald) { const c = document.createElement('canvas'); c.width = c.height = 60; await art.drawItem(c, 'layer-invite'); g.drawImage(c, tx + n + (seal ? 76 : 12), y + 22) }
  const about = named ? calling(p) : side.name, k = write(g, about, tx, y + 126, { px: 36, max: right - tx - 190, fill: '#fff', font: TEXT }); g.drawImage(bolt, tx + k + 24, y + 95, 38, 38); write(g, short(p.power), tx + k + 66, y + 126, { px: 36, max: right - tx - k - 66, fill: '#ffd45c', font: TEXT })
  g.drawImage(crest, x + w - 172, y + 12, 142, 142)
  // Whoever sees the picture elsewhere should know what it is and where to find it.
  write(g, tr('Your habits power your hero'), W / 2, 1277, { px: 40, max: 960, fill: '#fff', align: 'center' }); write(g, SITE.replace(/^https?:\/\/|\/$/g, ''), W / 2, 1323, { px: 34, max: 960, fill: '#4fe0cc', font: TEXT, align: 'center' })
  return cv
}
