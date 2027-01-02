import { whole, type Share } from '../rules/share'
import { pct, short, tr } from '../../lib/words'
import './dayboss.css'

/** His Power as one bar in two parts: gold stays, teal is what the habits of today brought. */
export function PowerBar({ share: { power, kept } }: { share: Share }) {
  const by = power / Math.max(1, kept) - 1
  return <span className="twofold" role="img" aria-label={by >= .005 ? tr("Power {n}, {p} of it from today's habits", { n: short(power), p: pct(whole(1 - kept / power)) }) : tr('Power {n}', { n: short(power) })}><i style={{ flexGrow: kept }} />{by >= .005 && <i className="teal" style={{ flexGrow: power - kept }} />}</span>
}
