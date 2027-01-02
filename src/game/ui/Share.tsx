import { useEffect, useState, type ReactNode } from 'react'
import { Sheet, toast } from '../../components/ui'
import { fault } from '../../lib/faults'
import { LAB } from '../../lib/lab'
import { SITE } from '../../lib/links'
import { canShare, savePicture, sharePicture } from '../../lib/share'
import { tr } from '../../lib/words'
import type { Player } from '../rules/standing'
import { PixelButton } from './bits'
import { CARD, heroCard } from './herocard'
import { useArt } from './useGame'

const FILE = 'streakbound-hero.jpg'
/** The picture first, so nobody posts something they have not seen. Then the phone's own list of apps. */
export function Shown({ p, named, realm, line, onClose }: { p: Player; named: boolean; realm: number; line?: [string, string]; onClose: () => void }) {
  // Taken once: the page behind it works everything out again each second, and the picture should not change while somebody looks at it.
  const art = useArt(), [who] = useState({ p, named, realm, line }), [pic, setPic] = useState<{ blob: Blob; url: string } | null>(null), [bad, setBad] = useState(false), [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!art) return; let over = false, url = ''
    heroCard(art, who.p, who).then(cv => new Promise<Blob>((ok, no) => cv.toBlob(b => { cv.width = cv.height = 0; if (b) ok(b); else no(Error('No picture')) }, 'image/jpeg', .92))).then(blob => { if (!over) setPic({ blob, url: url = URL.createObjectURL(blob) }) }, e => { if (!over) { fault('share', e); setBad(true) } })
    return () => { over = true; if (url) URL.revokeObjectURL(url) }
  }, [art, who])
  const share = async (b: Blob) => { setBusy(true); try { await sharePicture(b, FILE, tr('My habits power my hero in Streakbound: {url}', { url: SITE })) } catch (e) { fault('share', e); toast(tr('That did not work. Try again.')) } setBusy(false) }, can = pic && canShare(pic.blob)
  return <Sheet title={tr('Share your hero')} onClose={onClose} foot={LAB ? <p className="note">Sharing is off in the test lab, because this hero is not real.</p> : <div className="prow game">
    {(!pic || can) && <PixelButton main disabled={!pic || busy} onClick={() => share(pic!.blob)}>{tr('Share picture')}</PixelButton>}
    {pic && (!can || matchMedia('(hover: hover)').matches) && <PixelButton main={!can} onClick={() => { savePicture(pic.blob, FILE); toast(tr('Picture saved')) }}>{tr('Save picture')}</PixelButton>}</div>}>
    {bad ? <p className="callout" role="alert">{tr('The picture could not be made. Close this and try again.')}</p> : <div className="herocard" style={{ aspectRatio: `${CARD.w} / ${CARD.h}` }}>{pic ? <img src={pic.url} alt={tr('Your hero, your streak and your nameplate')} /> : <p role="status">{tr('One moment…')}</p>}</div>}
  </Sheet>
}
/** children: what else can be done with the hero, in the same row. */
export function ShareHero({ children, ...o }: { p: Player; named: boolean; realm: number; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  return <><div className="prow share"><PixelButton main onClick={() => setOpen(true)}>{tr('Share your hero')}</PixelButton>{children}</div>{open && <Shown {...o} onClose={() => setOpen(false)} />}</>
}
