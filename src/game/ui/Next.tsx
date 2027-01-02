import { useMemo, useState, type ReactNode } from 'react'
import type { State } from '../../lib/types'
import type { Go } from '../../App'
import { today } from '../../lib/dates'
import { isDone, slipped, wanted } from '../../lib/streaks'
import { HabitIcon, Sheet } from '../../components/ui'
import { makeCamp, nextUp, type Chore, type Next } from '../rules/camp'
import { canCut } from '../rules/chase'
import { timeToGo } from '../rules/chapters'
import { bestFit, retry, view } from '../rules/game'
import { monday } from '../rules/rivals'
import { formOf, themeOf } from '../rules/weekly'
import { TUNING } from '../rules/tuning'
import { TOPIC } from '../rules/workshop'
import type { Game } from '../rules/types'
import { Chest, Count, ItemIcon, PixelButton } from './bits'
import { face } from './Camp'
import { FEATURES } from './Features'
import { openChests } from './link'
import { equip, play, type Today } from './useGame'
import { num, tr } from '../../lib/words'
import './next.css'

interface Made { did: Chore[]; from: number; to: number; work?: string }
/** Under the fight on the front page of the game: the one best thing to do now and its button, and making camp for everything nobody has to think about (rules/camp.ts). */
export function NextCard({ s, g, v, daily, go }: Pick<Today, 'g' | 'v' | 'daily'> & { s: State; go: Go }) {
  const t = today(), [made, setMade] = useState<Made | null>(null), chores = useMemo(() => v.best > TUNING.wave.perBoss && (v.marks.gear || makeCamp(g, t, Date.now(), v.rate, true).did.length > 0), [s.game, t, v.level, v.marks.gear]), open = s.habits.filter(h => !h.archived && wanted(s, h, t) && !isDone(s, h, t) && !slipped(s, h, t)).length
  const n = nextUp(g, v, { daily: daily.length > 0, carve: !!g.grove?.aim && canCut(g, g.grove.aim), camp: chores, open }), f = FEATURES.find(f => f.id === n.page)
  const camp = () => { let made: Made | null = null; play(x => { const r = makeCamp(x, t, Date.now(), v.rate); made = { did: r.did, from: view(x, [], t).power, to: view(r.g, [], t).power, work: r.g.lab && r.g.lab.id !== x.lab?.id ? TOPIC[r.g.lab.id]?.name : undefined }; return r.g }); setMade(made) }
  const see = tr('See it'), to = () => go(n.page as 'gear'), fire = <HabitIcon name="tab-today" size={54} />, many = v.rewards.length
  const SAYS: Record<Next, { art?: ReactNode; says: string; small?: string; act?: string; label?: string; do?: () => void }> = {
    chest: { art: many ? <Chest grade={v.rewards[0].grade} size={58} /> : null, says: tr('{n} chest is waiting|{n} chests are waiting', { n: many }), act: many > 1 ? tr('Open {n} chest|Open {n} chests', { n: many }) : tr('Open chest'), do: openChests },
    retry: { art: <ItemIcon id="runeblade" size={54} />, says: tr('You are strong enough now'), small: v.foe, act: tr('Fight again'), do: () => play(retry) },
    daily: { says: tr('Your daily chest is ready'), act: see }, pets: { says: tr('Something has followed you home'), act: see }, new: { says: tr('New: {what}', { what: f?.name ?? '' }), small: f?.what, act: see },
    gear: { says: tr('You found stronger gear'), act: tr('Wear it'), do: () => equip(x => bestFit(x, t)) },
    rivals: { says: tr('Your duel is waiting'), act: tr('To the duel') }, weekly: { art: <ItemIcon id={`sigil-${formOf(g, themeOf(monday(t)).id)}`} size={54} />, says: tr('Weekly challenge won'), act: see },
    talents: { says: tr('Choose your talents'), act: tr('Choose') }, artifact: { says: tr('Your artifact weapon waits for a choice'), act: tr('Choose') }, oath: { says: tr('Your Oath Weapon waits for you'), act: see },
    feathers: v.ascend && timeToGo(g, v.told) ? { says: tr('You can ascend'), small: tr('Start the waves over and come back stronger'), act: see } : { says: tr('You have feathers to spend'), act: tr('Choose') },
    evolve: { says: tr('A pet can evolve'), act: see }, book: { says: tr('You can carve your item'), act: see },
    dungeons: { says: g.delve?.on ? tr('You are in the middle of a dungeon') : tr('{n} key for the dungeons|{n} keys for the dungeons', { n: v.keys }), act: see }, march: { says: tr('{n} step on the Long March|{n} steps on the Long March', { n: v.steps }), act: see }, keep: { says: tr('You have goods to build with'), act: see },
    camp: { art: fire, says: tr('Time to make camp'), small: tr('Training, goods, pets and more, all at once'), act: tr('Make camp'), do: camp },
    habits: { art: <HabitIcon name="tab-habits" size={54} />, says: tr('{n} habit is still open.|{n} habits are still open.', { n: open }), act: tr("Today's habits"), do: () => go('home') },
    rest: { art: fire, says: tr('Your hero is set until tomorrow') }
  }
  const x = SAYS[n.id]
  return <section className="nextup" aria-label={tr('Next')}>
    <div className="panel"><span className="what">{x.art ?? (f && face(f, v))}</span><div><small className="tag">{tr('Next')}</small><b>{x.says}</b>{x.small && <p>{x.small}</p>}</div>{x.act && <PixelButton main onClick={x.do ?? to}>{x.act}</PixelButton>}</div>
    {chores && n.id !== 'camp' && <PixelButton onClick={camp}><HabitIcon name="tab-today" size={26} />{tr('Make camp')}</PixelButton>}
    {made && <Report made={made} g={g} last={n.id === 'rest'} onClose={() => setMade(null)} />}
  </section>
}

/** What making camp did, in the words of the pages it did it on. */
function Report({ made: { did, from, to, work }, g, last, onClose }: { made: Made; g: Game; last: boolean; onClose: () => void }) {
  const ROW: Record<Chore['id'], [string, (n: number) => string, string]> = {
    wear: ['layer-gear', n => tr('{n} item put on|{n} items put on', { n }), tr('Gear')], gear: ['layer-gear', n => tr('{n} upgrade|{n} upgrades', { n }), tr('Gear')], train: ['layer-train', n => tr('{n} lesson|{n} lessons', { n }), tr('Trainer')], study: ['layer-study', () => work ?? tr('Work has begun'), tr('Workshop')],
    mine: ['tool-mine', n => tr('{n} strike|{n} strikes', { n }), tr('Mining')], wood: ['tool-wood', n => tr('{n} tree|{n} trees', { n }), tr('Woodcutting')], fish: ['tool-fish', n => tr('{n} cast|{n} casts', { n }), tr('Fishing')], trades: ['layer-trades', n => tr('{n} upgrade|{n} upgrades', { n }), tr('Professions')],
    pets: ['layer-pets', n => tr('{n} treat|{n} treats', { n }), tr('Pets')], spells: ['scroll', n => tr('{n} level|{n} levels', { n }), tr('Spells')], talents: ['tal-star', n => tr('{n} point|{n} points', { n }), tr('Talents')], artifact: [`aw-${g.artifact?.kind ?? 'axe'}-1`, n => tr('{n} point|{n} points', { n }), tr('Artifact weapon')]
  }
  return <Sheet title={tr('Your camp is made')} onClose={onClose} foot={<div className="game prow"><PixelButton main onClick={onClose}>{tr('Carry on')}</PixelButton></div>}>
    <div className="game itemview camped"><ul className="rows">{to > from && <li><span className="art"><ItemIcon id="runeblade" size={34} /></span><b className="wide">{tr('Power')}</b><em><s>{num(from)}</s><Count from={from} to={to} /></em></li>}
      {did.map(d => <li key={d.id}><span className="art"><ItemIcon id={ROW[d.id][0]} size={34} /></span><b className="wide">{ROW[d.id][2]}</b><em>{ROW[d.id][1](d.n)}</em></li>)}</ul>{last && <p>{tr('Your hero is set until tomorrow')}</p>}</div></Sheet>
}
