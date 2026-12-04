import { useEffect, useMemo, useState } from 'react'
import { store, useSyncStatus } from '../../app/service'
import { dayOf, parseDay, preview, search } from '../../domain/journal'
import { isNote } from '../../domain/sync'
import { Icon } from '../m3/Icon'
import { TopBar } from '../m3/components'
import { SyncButton } from './SyncButton'

interface Row { path: string; day: string | null; text: string }
const month = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric' })
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Every note, newest first, grouped by month, with full-text search. */
export function Journal({ onOpen, onSettings }: { onOpen: (day: string) => void; onSettings: () => void }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [q, setQ] = useState('')
  const status = useSyncStatus()

  useEffect(() => {
    let alive = true
    void (async () => {
      const out: Row[] = []
      for (const p of await store.list()) {
        if (!isNote(p)) continue
        out.push({ path: p, day: dayOf(p), text: (await store.read(p)) ?? '' })
      }
      out.sort((a, b) => (b.day ?? b.path).localeCompare(a.day ?? a.path))
      if (alive) setRows(out)
    })()
    return () => { alive = false }
  }, [status.lastOk])

  const shown = useMemo(() => {
    if (!rows) return []
    if (!q.trim()) return rows.map((r) => ({ ...r, line: preview(r.text) }))
    return rows.flatMap((r) => { const l = search(r.text, q); return l === null ? [] : [{ ...r, line: l }] })
  }, [rows, q])

  const groups: Array<[string, typeof shown]> = []
  for (const r of shown) {
    const key = r.day ? cap(month.format(parseDay(r.day))) : 'Autres notes'
    const g = groups.at(-1)
    if (g && g[0] === key) g[1].push(r); else groups.push([key, [r]])
  }

  return (
    <div className="app">
      <TopBar title="Journal" actions={<><SyncButton /><button className="icon-btn" aria-label="Réglages" onClick={onSettings}><Icon name="settings" /></button></>} />
      <main className="page">
        <label className="search">
          <Icon name="search" />
          <input type="search" aria-label="Rechercher dans le journal" name="q" autoComplete="off" placeholder="Rechercher dans le journal…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {rows && shown.length === 0 && (
          <div className="empty">
            <Icon name={q ? 'search' : 'edit_note'} size={48} />
            <p className="body-l">{q ? 'Aucune note ne contient ces mots.' : "Aucune note pour l'instant."}</p>
          </div>
        )}
        {groups.map(([title, items]) => (
          <section key={title} className="section">
            <h2 className="title-s on-variant">{title}</h2>
            <ul className="list">
              {items.map((r) => (
                <li key={r.path}>
                  <button className="item two" disabled={!r.day} onClick={() => r.day && onOpen(r.day)}>
                    <span className="grow">
                      <span className="title-m">{r.day ? cap(dayFmt.format(parseDay(r.day))) : r.path}</span>
                      <span className="supporting body-m ellipsis">{r.line || 'Vide'}</span>
                    </span>
                    {status.review.includes(r.path) && <Icon name="edit_note" className="c-primary" label="À relire" />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}
