import { useEffect, useRef, useState } from 'react'
import { App as Native } from '@capacitor/app'
import { SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core'
import { setSaveErrorHandler, useStore } from './lib/store'
import { isAndroid, isPhone } from './lib/native'
import { syncAll } from './lib/sync'
import { scheduleReminders } from './lib/reminders'
import { today } from './lib/dates'
import { Token } from './components/tokens'
import { TimeKeeper } from './components/Timer'
import { Side } from './components/Side'
import { Upgrade } from './components/Upgrade'
import { freeKeys, isDesk, tickNth, useDesk } from './lib/desk'
import { closeTopSheet, lying, toast, Toasts } from './components/ui'
import { Home } from './screens/Home'
import { Calendar, Trends } from './screens/Trends'
import { Chronicle, Scribe } from './screens/Chronicle'
import { Habits } from './screens/Habits'
import { HabitPage } from './screens/Habit'
import { Friends, FriendsKeeper } from './screens/Friends'
import { Food } from './screens/Food'
import { Body } from './screens/Body'
import { Settings } from './screens/Settings'
import { Leave, LEAVING } from './screens/Leave'
import { Welcome } from './screens/Welcome'
import { CreateHero, SwapNews } from './game/ui/Allegiance'
import { Camp, GameDot } from './game/ui/Camp'
import { FeaturePage } from './game/ui/Features'
import { Herald } from './game/ui/Ranks'
import { Envoy } from './game/ui/Invite'
import { ClanCall } from './game/ui/Clans'
import { RaidRunner } from './game/ui/Dungeons'
import { WarRunner } from './game/ui/War'
import { cloudReady } from './lib/cloud'
import { useFrom } from './lib/from'
import { useOpens } from './lib/opens'
import { useSteps } from './lib/steps'
import { LAB } from './lib/lab'
import { Safe } from './game/ui/bits'
import { raceOf } from './game/rules/races'
import { Unlock } from './game/ui/Unlock'
import { Story } from './game/ui/Story'
import { Return } from './game/ui/Return'
import { PackNews } from './game/ui/Patron'
import { useGlints } from './components/juice'
import { Keeper } from './game/ui/useGame'
import { Milestones } from './game/ui/Milestone'
import { Secure } from './screens/Secure'
import { isCalm } from './lib/extras'
import { AccountPrompts } from './screens/Account'
import { HomeWidget, type Wish } from './widget/HomeWidget'
import { tr } from './lib/words'
import { shown } from './lib/flags'
import { scene, setSound } from './lib/sound'
import { setTouch } from './lib/touch'
import { coming, scrollBack, Trail, way } from './lib/trail'
import { toTitle } from './lib/access'
import { Music } from './game/ui/Music'
import './desk.css'

/** Habits is real life, Game is what it feeds, and the Store is the game's shop, hidden for now (lib/flags.ts). Whatever comes next is a tile on one of the two sides. */
const HABITS = ['home', 'habits', 'habit', 'food', 'body', 'calendar', 'trends', 'chronicle', 'friends', 'settings'] as const, GAME = ['hero', 'gear', 'wardrobe', 'talents', 'spells', 'train', 'trades', 'study', 'feathers', 'dungeons', 'keep', 'march', 'oath', 'artifact', 'rivals', 'weekly', 'pets', 'hunt', 'daily', 'invite', 'store', 'journey', 'relics', 'book', 'ranks', 'clans', 'stats'] as const
const STORE = shown('store')
export type Tab = (typeof HABITS)[number] | (typeof GAME)[number]
const inGame = (t: Tab) => (GAME as readonly string[]).includes(t)
/** given: a photo already taken or words already spoken, from the home screen widget. */
export type Given = { photo?: string; text?: string }
export type Go = (t: Tab, start?: string, given?: Given) => void

/** In a browser its own back and forward go through the pages (lib/trail.ts). On a desktop loading again stays where one was. The address stays the same, because signing in reads it. */
const kept = (): Tab => { const t = history.state?.tab; return !isPhone && isDesk() && [...HABITS, ...GAME].includes(t) && (t !== 'store' || STORE) ? t : 'home' }
/** Which habit the page of one was open for, when a desktop loads it again. */
const which = (): string | undefined => kept() === 'habit' ? history.state?.start : undefined
const trail = new Trail({ open: lying.count, close: closeTopSheet }); lying.opened = () => trail.opened()

export function App() {
  useGlints()
  const desk = useDesk(), s = useStore(), [at, setAt] = useState<{ tab: Tab; start?: string; given?: Given; n: number }>(() => ({ tab: kept(), start: which(), n: 0 })), [day, setDay] = useState(today()), [skip, setSkip] = useState(false), [making, setMaking] = useState(false), create = (s.onboarded || making) && !s.game.race && !skip, game = create || (s.onboarded && inGame(at.tab))
  const given = useRef<Given>(undefined), go: Go = (tab, start, g) => { given.current = g; trail.go(tab, start) }, back = () => { trail.back(game && at.tab !== 'hero' ? 'hero' : 'home') }
  way.go = (tab, start) => go(tab as Tab, start); way.back = back
  useEffect(() => trail.begin({ tab: kept(), start: which(), y: 0 }, (to, returns) => {
    coming(returns); const g = given.current; given.current = undefined
    setAt(a => ({ tab: to.tab === 'store' && !STORE ? 'home' : to.tab as Tab, start: returns && to.tab !== 'habit' ? undefined : to.start, given: g, n: a.n + 1 }))
    if (returns) scrollBack(to.y); else requestAnimationFrame(() => { scrollTo(0, 0); if (to.start === 'ai') document.getElementById('ai')?.scrollIntoView() })
  }), [])
  const wish = (w: Wish) => { if (w.what === 'photo') go('food', 'photo', { photo: w.with || undefined }); else if (w.what === 'voice') go('food', 'voice', { text: w.with || undefined }); else if (w.what === 'workout') go('body', 'workout'); else go(w.what === 'food' ? 'food' : 'home') }
  useEffect(() => {
    setSaveErrorHandler(() => toast(tr('This device would not save your last change. Free up some space and try again.')))
    const wake = () => { if (document.hidden) return; setDay(today()); if (!LAB) syncAll() }
    wake(); document.addEventListener('visibilitychange', wake)
    const tick = setInterval(() => setDay(today()), 60_000)
    return () => { document.removeEventListener('visibilitychange', wake); clearInterval(tick) }
  }, [])
  useEffect(() => {
    if (!isAndroid) return
    const l = Native.addListener('backButton', () => { if (!closeTopSheet() && !trail.back('home')) Native.exitApp() })
    return () => { l.then(x => x.remove()) }
  }, [])
  useEffect(() => { if (s.game.race) setMaking(false) }, [s.game.race]) // or starting over would begin in the middle
  const came = useRef(at); useEffect(() => { if (came.current !== at) { came.current = at; toTitle() } }, [at])
  // Keys, on a desktop: both sides, and a number for each habit of today.
  const live = s.onboarded && !create
  useEffect(() => {
    if (!desk || !live) return
    const key = (e: KeyboardEvent) => { if (!freeKeys(e)) return; const k = e.key.toLowerCase(); if (k === 'h') go('home'); else if (k === 'g') go('hero'); else if (at.tab === 'home' && /^[1-9]$/.test(k)) tickNth(+k - 1); else return; e.preventDefault() }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [desk, live, at.tab])
  useFrom(s.game.race ?? '', day); useOpens(s.game.race ?? '', s.game.start, day); useSteps(s, day)
  useEffect(() => { if (LAB) return; const h = setTimeout(() => scheduleReminders(s).catch(() => {}), 1500); return () => clearTimeout(h) }, [s, day])
  useEffect(() => { const r = document.documentElement, light = s.settings.theme === 'light' && !game; r.dataset.theme = s.settings.theme === 'light' ? 'light' : 'dark'
    // Both sides are dark, habits in pine and the game in navy. Light is a choice, and only for the habits.
    r.dataset.side = game ? 'game' : 'habits'
    // Straps and buckles everywhere wear the colour of the hero's side.
    if (s.game.race) r.dataset.oath = raceOf(s.game.race).side; else delete r.dataset.oath
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(r).getPropertyValue('--page').trim())
    if (isPhone) {
      const style = light ? SystemBarsStyle.Light : SystemBarsStyle.Dark
      // The belt at the bottom is dark in either theme, so the phone's own buttons on it are always light.
      SystemBars.setStyle({ style, bar: SystemBarType.StatusBar }).catch(() => {}); SystemBars.setStyle({ style: s.onboarded ? SystemBarsStyle.Dark : style, bar: SystemBarType.NavigationBar }).catch(() => {})
    } }, [s.settings.theme, s.onboarded, s.game.race, game])

  useEffect(() => { setSound(s.settings.sound) }, [s.settings.sound]); useEffect(() => { setTouch(s.settings.touch) }, [s.settings.touch])
  // The game brings its own music. On the side of the habits it is quiet.
  useEffect(() => { if (!game) scene('habits', null); else if (create) scene('game', 'wood') }, [game, create])

  if (LEAVING) return <><Leave /><Toasts /></>
  // Everyone creates their hero once, a new player before choosing any habits. A fault in there must never keep anyone from their habits.
  if (create) return <><Safe quiet onBad={() => setSkip(true)}><CreateHero s={s} onBack={s.onboarded ? undefined : () => setMaking(false)} /></Safe><AccountPrompts /><Toasts /></>
  if (!s.onboarded) return <><Welcome s={s} onHero={s.game.race || skip ? undefined : () => setMaking(true)} /><AccountPrompts /><Toasts /></>
  const k = `${at.tab}${at.n}`, calm = isCalm(s) && !game
  return <div className="app" key={day}>
    {desk ? <Side s={s} at={at.tab} game={game} go={go} /> : <nav className={STORE ? 'three' : undefined} aria-label={tr('Main')}><img className="brand" src="./logo.png" alt="Streakbound" />
      <button className="side" aria-current={!game && at.tab !== 'settings' ? 'page' : undefined} onClick={() => go('home')}><Token name="tab-habits" />{tr('Habits')}</button>
      <button className="side" aria-current={game && at.tab !== 'store' ? 'page' : undefined} onClick={() => go('hero')}><Token name="tab-hero" />{tr('Game')}<Safe quiet><GameDot s={s} /></Safe></button>
      {STORE && <button className="side" aria-current={at.tab === 'store' ? 'page' : undefined} onClick={() => go('store')}><Token name="tab-store" />{tr('Store@shop')}</button>}
      <button className="side only-wide" aria-current={at.tab === 'settings' ? 'page' : undefined} onClick={() => go('settings')}><Token name="tab-settings" />{tr('Settings')}</button></nav>}
    <main>
      <Safe quiet><Upgrade quiet={!!at.given || !!at.start} /></Safe>
      {at.tab === 'home' && <Home s={s} go={go} />}
      {at.tab === 'habits' && <Habits key={k} s={s} go={go} start={at.start} />}
      {at.tab === 'habit' && <HabitPage key={k} s={s} id={at.start} />}
      {at.tab === 'calendar' && <Calendar s={s} go={go} />}
      {at.tab === 'trends' && <Trends s={s} go={go} />}
      {at.tab === 'chronicle' && <Safe><Chronicle key={k} s={s} start={at.start} /></Safe>}
      {at.tab === 'friends' && <Safe><Friends s={s} go={go} /></Safe>}
      {at.tab === 'hero' && <Safe><Camp s={s} go={go} /></Safe>}
      {game && at.tab !== 'hero' && <Safe><FeaturePage key={k} s={s} id={at.tab} onBack={back} go={go} /></Safe>}
      {at.tab === 'food' && <Food key={k} s={s} go={go} start={at.start} given={at.given} />}
      {at.tab === 'body' && <Body key={k} s={s} go={go} start={at.start} />}
      {at.tab === 'settings' && <Settings s={s} onBack={back} />}
    </main>
    <TimeKeeper s={s} />
    <Safe><Keeper s={s} /></Safe><Safe quiet><Scribe s={s} /></Safe>
    {game && <Safe quiet><Music s={s} craft={at.tab === 'trades'} /></Safe>}
    <Safe quiet><Return s={s} go={go} quiet={!!at.given || !!at.start || calm} /></Safe>
    <Safe quiet><Unlock s={s} at={at.start ? 'settings' : at.tab} go={go} /></Safe>
    <Safe quiet><Story s={s} at={at.start ? 'settings' : at.tab} /></Safe>
    {!calm && <Safe quiet><SwapNews s={s} /></Safe>}
    <Safe quiet><Milestones s={s} /><Secure s={s} /></Safe>
    {game && <Safe quiet><PackNews s={s} go={go} /></Safe>}
    {cloudReady && <Safe><Herald s={s} /><Envoy s={s} /><RaidRunner s={s} /><WarRunner s={s} /></Safe>}
    {cloudReady && <Safe quiet><ClanCall s={s} go={go} /></Safe>}
    {cloudReady && <Safe quiet><FriendsKeeper s={s} go={go} /></Safe>}
    {isAndroid && !LAB && <Safe><HomeWidget s={s} onWish={wish} /></Safe>}
    <AccountPrompts />
    <Toasts game={game} />
  </div>
}
