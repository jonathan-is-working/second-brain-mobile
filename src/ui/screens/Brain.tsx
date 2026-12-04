import { useMemo, useRef, useState } from 'react'
import { Icon } from '../m3/Icon'
import { useServerData } from '../server'
import { DataState, Refresh, ServerPage } from './ServerParts'

export interface BrainNode { id: string; label: string; kind: string; path?: string; summary?: string; items: Array<{ text: string; kind: string; src?: string; list?: string[] }> }
interface Graph { nodes: BrainNode[]; edges: Array<{ s: string; t: string; rel: string; why?: string }> }
export type BrainRoute = 'themes' | 'search' | 'synth' | 'history' | 'commands' | 'tasks' | 'agenda' | 'notes' | 'memories'
const kinds: Record<string, string> = { area: 'Domaine', theme: 'Thème', project: 'Projet', concept: 'Concept', idea: 'Idée', goal: 'Objectif', journal: 'Journal', task: 'Tâche', resource: 'Ressource' }

export function Brain({ onSettings, onNavigate, onNote }: { onSettings: () => void; onNavigate: (route: BrainRoute) => void; onNote: (path: string) => void }) {
  const state = useServerData<Graph>('/v1/graph')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [limit, setLimit] = useState(200)
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const moved = useRef(false)
  const pressedNode = useRef<string | null>(null)
  const graph = state.data
  const matches = useMemo(() => (graph?.nodes ?? []).filter((n) => !query.trim() || `${n.label} ${n.summary ?? ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [graph, query])
  const visible = useMemo(() => matches.slice(0, limit), [matches, limit])
  const positions = useMemo(() => new Map(visible.map((node, i) => {
    const angle = i * Math.PI * (3 - Math.sqrt(5))
    const distance = Math.sqrt((i + 1) / Math.max(visible.length, 1)) * 245
    return [node.id, { x: 400 + Math.cos(angle) * distance * 1.3, y: 300 + Math.sin(angle) * distance }]
  })), [visible])
  const current = graph?.nodes.find((n) => n.id === selected)
  const edges = graph?.edges.filter((e) => e.s === selected || e.t === selected) ?? []
  const neighbors = new Set(edges.map((e) => e.s === selected ? e.t : e.s))
  return <ServerPage title="Graphe" actions={<><Refresh refresh={state.refresh} loading={state.loading} /><button className="icon-btn" aria-label="Réglages" onClick={onSettings}><Icon name="settings" /></button></>}>
    <div className="brain-links">{([
      ['themes', 'Thèmes', 'folder'], ['search', 'Recherche', 'search'], ['synth', 'Synthèses', 'school'], ['tasks', 'Tâches', 'check_box'], ['agenda', 'Agenda', 'calendar_today'], ['history', 'Historique', 'history'],
    ] as const).map(([route, label, icon]) => <button key={route} className="btn outlined" onClick={() => onNavigate(route)}><Icon name={icon} />{label}</button>)}</div>
    <DataState {...state} hasData={!!graph} onSettings={onSettings} />
    {graph && <>
      <label className="search"><Icon name="search" /><input name="graph-search" type="search" autoComplete="off" aria-label="Chercher dans le graphe" placeholder="Chercher un élément…" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(200) }} /></label>
      <section className="graph-card" aria-label="Graphe des connaissances">
        <svg viewBox="0 0 800 600" role="img" aria-label={`${visible.length} éléments et leurs connexions. Sélectionne un élément dans le graphe ou dans la liste.`}
          onPointerDown={(e) => { pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved.current = false; pressedNode.current = (e.target as Element).closest('[data-node]')?.getAttribute('data-node') ?? null; e.currentTarget.setPointerCapture(e.pointerId) }}
          onPointerMove={(e) => {
            const previous = pointers.current.get(e.pointerId)
            if (!previous) return
            const before = [...pointers.current.values()]
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
            const after = [...pointers.current.values()]
            const dx = e.clientX - previous.x, dy = e.clientY - previous.y
            if (Math.abs(dx) + Math.abs(dy) > 2) moved.current = true
            if (before.length === 2 && before[0] && before[1] && after[0] && after[1]) {
              const oldDistance = Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y)
              const newDistance = Math.hypot(after[0].x - after[1].x, after[0].y - after[1].y)
              if (oldDistance > 0) setView((v) => ({ ...v, zoom: Math.min(6, Math.max(.4, v.zoom * newDistance / oldDistance)) }))
            } else {
              const scale = 800 / e.currentTarget.getBoundingClientRect().width
              setView((v) => ({ ...v, x: v.x + dx * scale, y: v.y + dy * scale }))
            }
          }} onPointerUp={(e) => { if (!moved.current && pressedNode.current) setSelected(pressedNode.current); pressedNode.current = null; pointers.current.delete(e.pointerId); if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId) }} onPointerCancel={(e) => pointers.current.delete(e.pointerId)}>
          <g transform={`translate(${400 + view.x} ${300 + view.y}) scale(${view.zoom}) translate(-400 -300)`}>
            {graph.edges.map((edge, i) => { const a = positions.get(edge.s), b = positions.get(edge.t); return a && b ? <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={edge.s === selected || edge.t === selected ? 'edge active' : 'edge'} /> : null })}
            {visible.map((node) => { const p = positions.get(node.id)!; return <g key={node.id} data-node={node.id} className={`graph-node ${node.id === selected ? 'selected' : ''} ${neighbors.has(node.id) ? 'neighbor' : ''}`} transform={`translate(${p.x} ${p.y})`}><circle r={24} className="node-hit" style={{ fill: 'transparent', stroke: 'none' }} /><circle r={visible.length <= 35 ? 10 : node.kind === 'area' || node.kind === 'theme' ? 8 : 5} />{(visible.length <= 35 || view.zoom > 2 || node.id === selected || neighbors.has(node.id)) && <text y={-18} textAnchor="middle" style={{ fontSize: visible.length <= 35 ? 24 : 18 }}>{node.label.slice(0, 30)}</text>}</g> })}
          </g>
        </svg>
        <div className="graph-controls"><button className="icon-btn" aria-label="Dézoomer" onClick={() => setView((v) => ({ ...v, zoom: Math.max(.4, v.zoom / 1.4) }))}>−</button><button className="btn text" onClick={() => setView({ x: 0, y: 0, zoom: 1 })}>Recentrer</button><button className="icon-btn" aria-label="Zoomer" onClick={() => setView((v) => ({ ...v, zoom: Math.min(6, v.zoom * 1.4) }))}>+</button></div>
      </section>
      {current && <section className="surface-card node-detail"><div className="section-heading"><h2 className="title-l">{current.label}</h2><button className="icon-btn" aria-label="Fermer la fiche" onClick={() => setSelected(null)}><Icon name="close" /></button></div><p className="body-s on-variant">{kinds[current.kind] ?? current.kind}</p>{current.summary && <p className="body-m">{current.summary}</p>}{current.path && <button className="btn tonal" onClick={() => onNote(current.path!)}>Ouvrir la note</button>}{current.items.map((item, i) => <div key={i} className="knowledge-item"><p className="body-m">{item.text}</p>{item.list && <ul>{item.list.map((text, j) => <li key={j}>{text}</li>)}</ul>}{item.src && <button className="btn text" onClick={() => onNote(item.src!)}>Voir la source</button>}</div>)}{edges.length > 0 && <><h3 className="title-m">Connexions</h3><ul className="list">{edges.map((edge, i) => { const neighbor = graph.nodes.find((n) => n.id === (edge.s === selected ? edge.t : edge.s)); return neighbor && <li key={i}><button className="item two" onClick={() => setSelected(neighbor.id)}><Icon name="link" /><span className="grow"><span>{neighbor.label}</span><span className="supporting body-s">{edge.why || edge.rel}</span></span></button></li> })}</ul></>}</section>}
      <details className="section"><summary className="title-m">Éléments ({matches.length})</summary><ul className="list">{visible.map((node) => <li key={node.id}><button className="item" onClick={() => setSelected(node.id)}><span className="grow"><span>{node.label}</span><span className="supporting body-s">{kinds[node.kind] ?? node.kind}</span></span></button></li>)}</ul></details>
      {matches.length > limit && <button className="btn outlined block" onClick={() => setLimit((n) => n + 200)}>Afficher plus ({matches.length - limit})</button>}
      {matches.length === 0 && <div className="empty"><p>{query ? 'Aucun élément trouvé.' : 'Analyse une daily pour construire ton graphe.'}</p></div>}
    </>}
    <div className="supporting-actions"><button className="btn text" onClick={() => onNavigate('notes')}>Notes</button><button className="btn text" onClick={() => onNavigate('memories')}>Mémoire</button><button className="btn text" onClick={() => onNavigate('commands')}>Actions</button></div>
  </ServerPage>
}
