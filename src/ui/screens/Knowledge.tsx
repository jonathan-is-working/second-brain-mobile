import { useState } from 'react'
import { isoDay } from '../../domain/journal'
import { Icon } from '../m3/Icon'
import { Dialog } from '../m3/components'
import { useAction, useServerData } from '../server'
import { NoteContent } from './NoteContent'
import { ActionState, DataState, Refresh, ServerPage } from './ServerParts'
interface Theme { id: number; name: string; kind: string; parent_id: number | null; count: number; path: string; summary?: string }
interface Note { path: string; title: string; content?: string | null }
interface Memory { id: number; kind: string; content: string; date: string; source?: string }
export function Themes({ onBack, onSettings, onNote }: { onBack: () => void; onSettings: () => void; onNote: (path: string) => void }) {
  const state = useServerData<{ themes: Theme[] }>('/v1/themes')
  const [parent, setParent] = useState<number | null>(null)
  const current = state.data?.themes.find((theme) => theme.id === parent)
  const rootIds = new Set(state.data?.themes.map((theme) => theme.id) ?? [])
  const children = state.data?.themes.filter((theme) => parent === null ? theme.parent_id === null || !rootIds.has(theme.parent_id) : theme.parent_id === parent) ?? []
  return <ServerPage title="Thèmes" onBack={onBack} actions={<Refresh refresh={state.refresh} loading={state.loading} />}><DataState {...state} hasData={!!state.data} onSettings={onSettings} />{current && <section className="surface-card"><button className="btn text" onClick={() => setParent(current.parent_id)}>← {current.parent_id ? state.data?.themes.find((t) => t.id === current.parent_id)?.name ?? 'Retour' : 'Tous les thèmes'}</button><h2 className="headline-s">{current.name}</h2>{current.summary && <p>{current.summary}</p>}<button className="btn tonal" onClick={() => onNote(current.path)}>Ouvrir la note</button></section>}<ul className="list">{children.map((theme) => <li key={theme.id}><button className="item two" onClick={() => setParent(theme.id)}><Icon name="folder" /><span className="grow"><span className="title-m">{theme.name}</span><span className="supporting body-s">{theme.count} connaissances</span></span><span aria-hidden="true">›</span></button></li>)}</ul>{state.data && children.length === 0 && <p className="body-m on-variant">{current ? 'Ce thème ne contient aucun sous-thème.' : 'Analyse une daily pour organiser tes connaissances.'}</p>}</ServerPage>
}
export function Notes({ onBack, onSettings, onNote }: { onBack: () => void; onSettings: () => void; onNote: (path: string) => void }) {
  const state = useServerData<{ notes: Note[] }>('/v1/notes')
  const [query, setQuery] = useState('')
  const notes = state.data?.notes.filter((note) => `${note.title} ${note.path}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())) ?? []
  return <ServerPage title="Notes" onBack={onBack} actions={<Refresh refresh={state.refresh} loading={state.loading} />}><label className="search"><Icon name="search" /><input name="note-search" type="search" autoComplete="off" aria-label="Chercher une note" placeholder="Chercher une note…" value={query} onChange={(e) => setQuery(e.target.value)} /></label><DataState {...state} hasData={!!state.data} onSettings={onSettings} /><ul className="list">{notes.map((note) => <li key={note.path}><button className="item two" onClick={() => onNote(note.path)}><Icon name="menu_book" /><span className="grow"><span>{note.title}</span><span className="supporting body-s">{note.path}</span></span></button></li>)}</ul>{state.data && notes.length === 0 && <div className="empty"><p>Aucune note trouvée.</p></div>}</ServerPage>
}
/** Markdown stays readable as text and cannot inject active content into the WebView. */
export function NoteReader({ path, onBack, onSettings, onNote }: { path: string; onBack: () => void; onSettings: () => void; onNote: (path: string) => void }) {
  const state = useServerData<Note>(`/v1/note?path=${encodeURIComponent(path.replace(/:\d+$/, ''))}`)
  return <ServerPage title={state.data?.title ?? 'Note'} onBack={onBack}><DataState {...state} hasData={!!state.data} onSettings={onSettings} />{state.data && <NoteContent content={state.data.content || 'Cette note est vide.'} path={path} onNote={onNote} />}</ServerPage>
}
export function Memories({ onBack, onSettings, onNote }: { onBack: () => void; onSettings: () => void; onNote: (path: string) => void }) {
  const state = useServerData<{ memories: Memory[] }>('/v1/memories?limit=500')
  const action = useAction()
  const [confirm, setConfirm] = useState<Memory | null>(null)
  return <ServerPage title="Mémoire" onBack={onBack} actions={<Refresh refresh={state.refresh} loading={state.loading} />}><DataState {...state} hasData={!!state.data} onSettings={onSettings} />{state.data?.memories.map((memory) => <section key={memory.id} className="surface-card"><p className="body-s on-variant">{memory.kind} · {memory.date.slice(0, 10)}</p><p className="body-l">{memory.content}</p><div className="supporting-actions">{memory.source && <button className="btn text" onClick={() => onNote(memory.source!)}>Voir la source</button>}<button className="btn danger-text" disabled={!state.configured} onClick={() => setConfirm(memory)}>Retirer</button></div></section>)}{state.data?.memories.length === 0 && <div className="empty"><p>Aucune connaissance enregistrée.</p></div>}<Dialog open={confirm !== null} onClose={() => setConfirm(null)} title="Retirer cette connaissance ?" actions={<><button className="btn text" onClick={() => setConfirm(null)}>Garder</button><button className="btn danger" disabled={action.busy} onClick={() => { if (confirm) void action.act('memory_retract', { id: confirm.id }).then((ok) => { if (ok) setConfirm(null) }) }}>Retirer</button></>}><p>{confirm?.content}</p><ActionState {...action} result={null} /></Dialog></ServerPage>
}
export function Syntheses({ onBack, onSettings, onNote }: { onBack: () => void; onSettings: () => void; onNote: (path: string) => void }) {
  const [period, setPeriod] = useState('day')
  const [date, setDate] = useState(isoDay(new Date()))
  const state = useServerData<Note>(`/v1/synth?period=${period}&date=${date}`)
  const action = useAction()
  const [force, setForce] = useState(false)
  return <ServerPage title="Synthèses" onBack={onBack} actions={<Refresh refresh={state.refresh} loading={state.loading} />}><div className="filter-chips" role="group" aria-label="Période">{[['day', 'Jour'], ['week', 'Semaine'], ['month', 'Mois']].map(([value, label]) => <button key={value} className={`chip ${period === value ? 'selected' : ''}`} aria-pressed={period === value} onClick={() => setPeriod(value!)}>{label}</button>)}</div><label className="field"><span>Date dans la période</span><input name="synthesis-date" autoComplete="off" type="date" value={date} onChange={(e) => { if (e.target.value) setDate(e.target.value) }} /></label><DataState {...state} hasData={!!state.data} onSettings={onSettings} />{state.data?.content ? <NoteContent content={state.data.content} path={state.data.path} onNote={onNote} /> : state.data && <div className="empty"><p>Aucune synthèse pour cette période.</p></div>}<ActionState {...action} result={null} /><button className="btn tonal block" disabled={action.busy || !state.configured} onClick={() => state.data?.content ? setForce(true) : void action.act('synth', { period, date })}>{state.data?.content ? 'Régénérer' : 'Générer la synthèse'}</button><Dialog open={force} onClose={() => setForce(false)} title="Régénérer cette synthèse ?" actions={<><button className="btn text" onClick={() => setForce(false)}>Annuler</button><button className="btn filled" disabled={action.busy} onClick={() => void action.act('synth', { period, date, force: true }).then((ok) => { if (ok) setForce(false) })}>Régénérer</button></>}><p>Cette action lance une nouvelle analyse IA de la période.</p><ActionState {...action} result={null} /></Dialog></ServerPage>
}
