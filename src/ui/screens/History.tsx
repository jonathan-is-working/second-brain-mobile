import { useState } from 'react'
import { Dialog } from '../m3/components'
import { useAction, useServerData } from '../server'
import { ActionState, DataState, Refresh, ServerPage } from './ServerParts'
interface Action { id: number; at: string; actor: string; kind: string; summary: string; undoable: boolean; undone_at?: string | null; undone?: boolean }
export function History({ onBack, onSettings }: { onBack: () => void; onSettings: () => void }) {
  const state = useServerData<{ actions: Action[] }>('/v1/history?limit=500')
  const action = useAction()
  const [selected, setSelected] = useState<Action | null>(null)
  return <ServerPage title="Historique" onBack={onBack} actions={<Refresh refresh={state.refresh} loading={state.loading} />}><DataState {...state} hasData={!!state.data} onSettings={onSettings} /><ActionState {...action} result={null} /><ul className="list">{state.data?.actions.map((entry) => <li key={entry.id}><div className="item static two"><span className="grow"><span className="title-m">{entry.summary}</span><span className="supporting body-s">{new Date(entry.at).toLocaleString('fr-FR')}{entry.undone || entry.undone_at ? ' · Annulée' : ''}</span></span>{entry.undoable && !entry.undone && !entry.undone_at && <button className="btn text" disabled={action.busy || !state.configured} onClick={() => setSelected(entry)}>Annuler</button>}</div></li>)}</ul>{state.data?.actions.length === 0 && <div className="empty"><p>Aucune action enregistrée.</p></div>}<Dialog open={selected !== null} onClose={() => setSelected(null)} title="Annuler cette action ?" actions={<><button className="btn text" onClick={() => setSelected(null)}>Garder</button><button className="btn filled" disabled={action.busy} onClick={() => { if (selected) void action.act('undo', { id: selected.id }).then((ok) => { if (ok) setSelected(null) }) }}>Annuler l’action</button></>}><p>{selected?.summary}</p><ActionState {...action} result={null} /></Dialog></ServerPage>
}
