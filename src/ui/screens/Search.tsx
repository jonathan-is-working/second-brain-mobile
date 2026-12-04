import { useState } from 'react'
import { Icon } from '../m3/Icon'
import { useAction, useServerData } from '../server'
import { ActionState, DataState, ServerPage } from './ServerParts'
interface Hit { id: string | number; kind: string; title: string; snippet?: string; body?: string; source?: string }
export function Search({ onBack, onSettings, onNote }: { onBack: () => void; onSettings: () => void; onNote: (path: string) => void }) {
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  const state = useServerData<{ hits: Hit[] }>(`/v1/search?q=${encodeURIComponent(query)}&limit=100`)
  const action = useAction()
  return <ServerPage title="Rechercher" onBack={onBack}>
    <form className="stack" onSubmit={(e) => { e.preventDefault(); if (text.trim()) setQuery(text.trim()) }}><label className="search"><Icon name="search" /><input name="brain-search" type="search" autoComplete="off" aria-label="Rechercher dans le second brain" placeholder="Notes, tâches, connaissances…" value={text} onChange={(e) => setText(e.target.value)} /></label><div className="btn-group"><button className="btn filled" disabled={!text.trim() || !state.configured}>Rechercher</button><button type="button" className="btn tonal" disabled={!text.trim() || !state.configured || action.busy} onClick={() => void action.act('ask', { question: text.trim() })}>Poser la question</button></div></form>
    <DataState {...state} hasData={!!state.data} onSettings={onSettings} />
    <ActionState {...action} />
    {query && state.data?.hits.length === 0 && <div className="empty"><p>Aucun résultat pour « {query} ».</p></div>}
    <ul className="list search-results">{query && state.data?.hits.map((hit, i) => <li key={`${hit.kind}-${hit.id}-${i}`}><div className="item static two"><span className="grow"><span className="title-m">{hit.title}</span><span className="supporting body-m">{hit.snippet || hit.body}</span>{hit.source && <button className="btn text" onClick={() => onNote(hit.source!)}>Ouvrir la source</button>}</span></div></li>)}</ul>
  </ServerPage>
}
