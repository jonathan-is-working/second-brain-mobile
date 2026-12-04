import { useEffect, useMemo, useRef, useState } from 'react'
import { isoDay, parseDay } from '../../domain/journal'
import { useServerData } from '../server'
import { DataState, Refresh, ServerPage } from './ServerParts'
interface Metric { id: string; name: string; unit: string; days: Record<string, number> }
interface ActivityData { today: string; cost_today: number; metrics: Metric[] }
interface Usage { purpose: string; provider: string; calls: number; input_tokens: number; output_tokens: number; estimated: number; cost_usd: number | null; ok: number; avg_context_tokens: number }
const fmt = new Intl.NumberFormat('fr-FR')
const money = (value: number) => value.toLocaleString('fr-FR', { style: 'currency', currency: 'USD', maximumFractionDigits: 3 })
const dayOffset = (day: string, offset: number) => { const date = parseDay(day); date.setDate(date.getDate() + offset); return isoDay(date) }
function streaks(days: Record<string, number>, today: string) {
  const active = Object.keys(days).filter((d) => (days[d] ?? 0) > 0).sort()
  let best = 0, running = 0, previous = ''
  for (const day of active) { running = previous && dayOffset(previous, 1) === day ? running + 1 : 1; best = Math.max(best, running); previous = day }
  let current = 0, day = (days[today] ?? 0) > 0 ? today : dayOffset(today, -1)
  while ((days[day] ?? 0) > 0) { current++; day = dayOffset(day, -1) }
  return { current, best }
}
export function Activity({ onSettings }: { onSettings: () => void }) {
  const state = useServerData<ActivityData>('/v1/activity')
  const stats = useServerData<{ usage: Usage[]; efficiency: Record<string, unknown> }>('/v1/stats')
  const [metricId, setMetricId] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const heatRef = useRef<HTMLDivElement>(null)
  const metric = state.data?.metrics.find((m) => m.id === metricId) ?? state.data?.metrics[0]
  const today = state.data?.today ?? isoDay(new Date())
  const cells = useMemo(() => {
    const date = parseDay(today)
    const count = 26 * 7 + (date.getDay() + 6) % 7 + 1
    return Array.from({ length: count }, (_, i) => { const day = dayOffset(today, i - count + 1); return { day, count: metric?.days[day] ?? 0 } })
  }, [today, metric])
  useEffect(() => {
    if (heatRef.current) heatRef.current.scrollLeft = heatRef.current.scrollWidth
  }, [metric?.id, today])
  const max = Math.max(1, ...cells.map((c) => c.count))
  const values = Array.from({ length: 30 }, (_, i) => metric?.days[dayOffset(today, i - 29)] ?? 0)
  const range = Math.max(1, ...values)
  const streak = metric ? streaks(metric.days, today) : { current: 0, best: 0 }
  const week = Array.from({ length: 7 }, () => 0)
  if (metric) for (const [day, value] of Object.entries(metric.days)) week[(parseDay(day).getDay() + 6) % 7]! += value
  const total = metric ? Object.values(metric.days).reduce((a, b) => a + b, 0) : 0
  const bestDay = metric ? Object.entries(metric.days).sort((a, b) => b[1] - a[1])[0] : undefined
  const weekTotal = values.slice(-7).reduce((a, b) => a + b, 0)
  const previousWeek = values.slice(-14, -7).reduce((a, b) => a + b, 0)
  return <ServerPage title="Activité" actions={<Refresh refresh={() => { state.refresh(); stats.refresh() }} loading={state.loading} />}>
    <DataState {...state} hasData={!!state.data} onSettings={onSettings} />
    {state.data && metric && <>
      <div className="filter-chips" role="group" aria-label="Mesure">{state.data.metrics.map((m) => <button key={m.id} className={`chip ${m.id === metric.id ? 'selected' : ''}`} aria-pressed={m.id === metric.id} onClick={() => { setMetricId(m.id); setSelected(null) }}>{m.name}</button>)}</div>
      <section className="surface-card activity-card"><div className="activity-total"><span className="headline-l emph">{fmt.format(total)}</span><span className="body-m on-variant">{metric.unit}</span></div>
        <div className="heat-scroll" ref={heatRef}><div className="activity-heatmap" aria-label={`${metric.name} sur 26 semaines`}>{cells.map((cell) => <button key={cell.day} className={`heat-cell level-${cell.count === 0 ? 0 : Math.min(4, Math.ceil(cell.count / max * 4))} ${selected === cell.day ? 'selected' : ''}`} aria-label={`${cell.day}, ${cell.count} ${metric.unit}`} aria-pressed={selected === cell.day} onClick={() => setSelected(cell.day)} />)}</div></div>
        <div className="heat-legend body-s on-variant"><span>Moins</span>{[0, 1, 2, 3, 4].map((level) => <span key={level} className={`heat-cell level-${level}`} />)}<span>Plus</span></div>
        <p className="body-m activity-selection" aria-live="polite">{selected ? `${parseDay(selected).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} · ${fmt.format(metric.days[selected] ?? 0)} ${metric.unit}` : 'Touche un jour pour voir son activité.'}</p>
      </section>
      <section className="stat-grid" aria-label="Statistiques"><div className="surface-card"><strong className="headline-m">{streak.current}</strong><span>jours de suite</span></div><div className="surface-card"><strong className="headline-m">{streak.best}</strong><span>meilleure série</span></div><div className="surface-card"><strong className="headline-m">{fmt.format(weekTotal)}</strong><span>sur 7 jours</span><small className="on-variant">{fmt.format(previousWeek)} les 7 jours précédents</small></div><div className="surface-card"><strong className="headline-m">{fmt.format(bestDay?.[1] ?? 0)}</strong><span>meilleur jour</span>{bestDay && <small className="on-variant">{parseDay(bestDay[0]).toLocaleDateString('fr-FR')}</small>}</div></section>
      <section className="surface-card"><h2 className="title-m">30 derniers jours</h2><svg className="sparkline" viewBox="0 0 300 80" role="img" aria-label={`${values.reduce((a, b) => a + b, 0)} ${metric.unit} sur 30 jours`}><polyline points={values.map((v, i) => `${i * 300 / 29},${75 - v / range * 65}`).join(' ')} /></svg><div className="spread body-s on-variant"><span>{parseDay(dayOffset(today, -29)).toLocaleDateString('fr-FR')}</span><span>Aujourd’hui</span></div></section>
      <section className="surface-card"><h2 className="title-m">Par jour de la semaine</h2><div className="week-bars">{week.map((value, i) => <div key={i}><span className="body-s">{fmt.format(value)}</span><span className="week-bar" style={{ height: `${Math.max(3, value / Math.max(1, ...week) * 90)}px` }} /><span className="body-s on-variant">{['L', 'M', 'M', 'J', 'V', 'S', 'D'][i]}</span></div>)}</div></section>
      <section className="surface-card"><h2 className="title-m">Jalons</h2>{state.data.metrics.filter((m) => m.id !== 'activity' && m.id !== 'calls').map((m) => { const value = Object.values(m.days).reduce((a, b) => a + b, 0); const next = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000].find((n) => n > value) ?? Math.ceil((value + 1) / 100000) * 100000; return <div key={m.id} className="milestone"><div className="spread body-m"><span>{m.name}</span><span>{fmt.format(value)} / {fmt.format(next)}</span></div><progress max={next} value={value} aria-label={m.name} /></div> })}</section>
      <section className="surface-card"><h2 className="title-m">Usage IA</h2><p className="body-l">{money(state.data.cost_today)} estimés aujourd’hui</p><DataState {...stats} hasData={!!stats.data} onSettings={onSettings} />{stats.data && <div className="efficiency-grid">{([['journals', 'Journaux'], ['blocks', 'Blocs'], ['deterministic_blocks', 'Blocs traités sans IA'], ['cache_hits', 'Réponses en cache'], ['active_memories', 'Connaissances'], ['entities', 'Éléments du graphe'], ['open_tasks', 'Tâches ouvertes'], ['pending_blocks', 'Blocs en attente']] as const).map(([key, label]) => <div key={key} className="spread body-m"><span>{label}</span><strong>{fmt.format(Number(stats.data!.efficiency[key] ?? 0))}</strong></div>)}</div>}{stats.data?.usage.map((usage, i) => <div key={i} className="usage-row"><div className="spread"><strong className="title-s">{usage.purpose}</strong><span className="body-m">{fmt.format(usage.calls)} appels</span></div><p className="body-s on-variant">{usage.provider} · {fmt.format(usage.input_tokens)} tokens en entrée · {fmt.format(usage.output_tokens)} en sortie{usage.estimated ? ' · estimés' : ''}{usage.cost_usd !== null ? ` · ${money(usage.cost_usd)}` : ''}{usage.avg_context_tokens ? ` · contexte moyen ${fmt.format(Math.round(usage.avg_context_tokens))} tokens` : ''}{usage.ok < usage.calls ? ` · ${usage.calls - usage.ok} échecs` : ''}</p></div>)}</section>
    </>}
  </ServerPage>
}
