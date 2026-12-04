import type { ReactNode } from 'react'
import { Icon } from '../m3/Icon'
import { TopBar } from '../m3/components'

export function ServerPage({ title, onBack, children, actions }: { title: string; onBack?: () => void; children: ReactNode; actions?: ReactNode }) {
  return <div className="app"><TopBar title={title} onBack={onBack} actions={actions} /><main className={onBack ? "page server-page no-nav" : "page server-page"}>{children}</main></div>
}
export function DataState({ configured, loading, error, at, hasData, refresh, onSettings }: { configured: boolean; loading: boolean; error: string; at?: string; hasData: boolean; refresh: () => void; onSettings: () => void }) {
  if (!configured && !hasData) return <div className="empty"><Icon name="cloud_off" size={40} /><p>Connecte le serveur pour ouvrir cette vue.</p><button className="btn tonal" onClick={onSettings}>Configurer le serveur</button></div>
  return <>
    {loading && <p className="body-m on-variant" role="status">Actualisation…</p>}
    {error && <div className="notice" role="status"><span>{hasData ? `Dernière vue enregistrée${at ? ` le ${new Date(at).toLocaleString('fr-FR')}` : ''}. ` : ''}{error}</span><button className="btn text" onClick={refresh}>Réessayer</button></div>}
  </>
}
export function Refresh({ refresh, loading }: { refresh: () => void; loading: boolean }) {
  return <button className="icon-btn" aria-label="Actualiser" disabled={loading} onClick={refresh}><Icon name="sync" className={loading ? 'spin' : ''} /></button>
}
export function ActionState({ busy, error, result }: { busy: boolean; error: string; result: unknown }) {
  const object = result && typeof result === 'object' ? result as Record<string, unknown> : null
  const text = typeof result === 'string' ? result : [object?.text, object?.answer, object?.content, object?.message].find((v) => typeof v === 'string') as string | undefined
  const warnings = [...(Array.isArray(object?.warnings) ? object.warnings : []), ...(Array.isArray(object?.rejected) ? object.rejected : [])].filter((v): v is string => typeof v === 'string')
  const messages = Array.isArray(object?.messages) ? object.messages.filter((v): v is string => typeof v === 'string') : []
  return <div aria-live="polite">{busy && <p className="body-m on-variant">Traitement en cours…</p>}{error && <p className="body-m c-error" role="alert">{error}</p>}{text && <pre className="result-text body-m">{text}</pre>}{typeof object?.backup === 'string' && <p className="body-m">Sauvegarde pour restaurer les événements : <strong>{object.backup}</strong></p>}{warnings.map((item, i) => <p className="body-m c-error" key={`warning-${i}`}>{item}</p>)}{typeof object?.pending_left === 'number' && object.pending_left > 0 && <p className="body-m">{object.pending_left} blocs restent en attente d’analyse.</p>}{messages.map((item, i) => <p className="body-m" key={i}>{item}</p>)}{result !== null && !text && messages.length === 0 && <p className="body-m">Terminé.</p>}</div>
}
