import { App as CapApp } from '@capacitor/app'
import { lazy, Suspense, useEffect, useState } from 'react'
import { resumeAnalyses } from './app/analysis'
import { Icon } from './ui/m3/Icon'
import type { BrainRoute } from './ui/screens/Brain'
import { isConfigured, loadStatus, syncNow } from './app/service'
import { isoDay } from './domain/journal'
import { NavBar, type Tab } from './ui/m3/components'
import { Editor } from './ui/screens/Editor'
import { Journal } from './ui/screens/Journal'
import { Settings } from './ui/screens/Settings'
import { Setup } from './ui/screens/Setup'

const Brain = lazy(() => import('./ui/screens/Brain').then((m) => ({ default: m.Brain })))
const Activity = lazy(() => import('./ui/screens/Activity').then((m) => ({ default: m.Activity })))
const Tasks = lazy(() => import('./ui/screens/Tasks').then((m) => ({ default: m.Tasks })))
const Agenda = lazy(() => import('./ui/screens/Agenda').then((m) => ({ default: m.Agenda })))
const Themes = lazy(() => import('./ui/screens/Knowledge').then((m) => ({ default: m.Themes })))
const Notes = lazy(() => import('./ui/screens/Knowledge').then((m) => ({ default: m.Notes })))
const NoteReader = lazy(() => import('./ui/screens/Knowledge').then((m) => ({ default: m.NoteReader })))
const Memories = lazy(() => import('./ui/screens/Knowledge').then((m) => ({ default: m.Memories })))
const Syntheses = lazy(() => import('./ui/screens/Knowledge').then((m) => ({ default: m.Syntheses })))
const Search = lazy(() => import('./ui/screens/Search').then((m) => ({ default: m.Search })))
const History = lazy(() => import('./ui/screens/History').then((m) => ({ default: m.History })))
const Commands = lazy(() => import('./ui/screens/Commands').then((m) => ({ default: m.Commands })))

type Screen = { name: BrainRoute | 'brain' | 'activity' } | { name: 'note'; path: string } | { name: 'today' } | { name: 'journal' } | { name: 'day'; day: string } | { name: 'settings' } | { name: 'setup' }

export default function App() {
  const [ready, setReady] = useState<boolean | null>(null)
  const [stack, setStack] = useState<Screen[]>([{ name: 'today' }])
  const [today, setToday] = useState(isoDay(new Date()))
  const screen = stack.at(-1)!
  const push = (s: Screen) => setStack((st) => [...st, s])
  const back = () => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st))

  useEffect(() => {
    void (async () => {
      const ok = await isConfigured()
      await loadStatus()
      setReady(ok)
      if (ok) { void syncNow(); void resumeAnalyses() }
    })()
  }, [])

  useEffect(() => {
    const subs = [
      CapApp.addListener('resume', () => { setToday(isoDay(new Date())); void syncNow(); void resumeAnalyses() }),
      CapApp.addListener('pause', () => void syncNow()),
    ]
    return () => { subs.forEach((p) => void p.then((h) => h.remove())) }
  }, [])

  // Android back: close the top screen, or leave the app from a tab.
  useEffect(() => {
    const h = CapApp.addListener('backButton', () => {
      if (stack.length > 1) back()
      else if (screen.name !== 'today') setStack([{ name: 'today' }])
      else void CapApp.minimizeApp()
    })
    return () => { void h.then((x) => x.remove()) }
  }, [stack, screen.name])

  if (ready === null) return <div className="app" />
  if (!ready) return <Setup onDone={() => { setReady(true); setStack([{ name: 'today' }]) }} />

  const tab: Tab | null = screen.name === 'today' || screen.name === 'journal' || screen.name === 'brain' || screen.name === 'activity' ? screen.name : null
  const onSettings = () => push({ name: 'settings' })
  const onNote = (path: string) => {
    const clean = path.replace(/:\d+$/, '')
    const daily = /^(?:journal\/)?(\d{4}-\d{2}-\d{2})\.md$/.exec(clean)
    if (daily?.[1]) push({ name: 'day', day: daily[1] })
    else push({ name: 'note', path: clean })
  }
  const nav = (t: Tab) => setStack([{ name: t }])
  return (
    <>
    <div key={JSON.stringify(screen)} className="screen-enter">
      <Suspense fallback={<div className="empty" role="status">Ouverture…</div>}>
      {screen.name === 'today' && <Editor day={today} actions={<><button className="icon-btn" aria-label="Agenda et tâches" onClick={() => push({ name: 'agenda' })}><Icon name="calendar_today" /></button><button className="icon-btn" aria-label="Réglages" onClick={onSettings}><Icon name="settings" /></button></>} />}
      {screen.name === 'journal' && <Journal onOpen={(d) => push({ name: 'day', day: d })} onSettings={() => push({ name: 'settings' })} />}
      {screen.name === 'day' && <Editor day={screen.day} onBack={back} />}
      {screen.name === 'settings' && <Settings onBack={back} onChangeRepo={() => push({ name: 'setup' })} />}
      {screen.name === 'setup' && <Setup onBack={back} onDone={() => setStack([{ name: 'today' }])} />}
      {screen.name === 'brain' && <Brain onSettings={onSettings} onNavigate={(name) => push({ name })} onNote={onNote} />}
      {screen.name === 'activity' && <Activity onSettings={onSettings} />}
      {screen.name === 'tasks' && <Tasks onBack={back} onSettings={onSettings} onNote={onNote} />}
      {screen.name === 'agenda' && <Agenda onBack={back} onSettings={onSettings} onTasks={() => push({ name: 'tasks' })} />}
      {screen.name === 'themes' && <Themes onBack={back} onSettings={onSettings} onNote={onNote} />}
      {screen.name === 'notes' && <Notes onBack={back} onSettings={onSettings} onNote={onNote} />}
      {screen.name === 'note' && <NoteReader path={screen.path} onBack={back} onSettings={onSettings} onNote={onNote} />}
      {screen.name === 'memories' && <Memories onBack={back} onSettings={onSettings} onNote={onNote} />}
      {screen.name === 'synth' && <Syntheses onBack={back} onSettings={onSettings} onNote={onNote} />}
      {screen.name === 'search' && <Search onBack={back} onSettings={onSettings} onNote={onNote} />}
      {screen.name === 'history' && <History onBack={back} onSettings={onSettings} />}
      {screen.name === 'commands' && <Commands onBack={back} onSettings={onSettings} />}
      </Suspense>
    </div>
      <NavBar current={tab} onNavigate={nav} hidden={tab === null} />
    </>
  )
}
