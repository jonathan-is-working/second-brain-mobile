import { useServerConfigured } from '../../adapters/server'
import { analyzeDaily, useAnalysis } from '../../app/analysis'
import { useCallback, useEffect, useRef, useState } from 'react'
import { registerEditor, refreshReview, saveNote, scheduleSync, store, useSyncStatus } from '../../app/service'
import { linePrefix, toggleTask, wrap, type Edit } from '../../domain/edit'
import { dayFile, dayHeader, isoDay, joinNote, parseDay, splitNote } from '../../domain/journal'
import { merge3 } from '../../domain/merge'
import { Icon, type IconName } from '../m3/Icon'
import { TopBar } from '../m3/components'
import { SyncButton } from './SyncButton'

const longDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const longDateYear = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The layout shrinks above the keyboard (interactive-widget=resizes-content): open when much shorter than the tallest seen. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    let tallest = window.innerHeight
    const on = () => { tallest = Math.max(tallest, window.innerHeight); setOpen(window.innerHeight < tallest * 0.8) }
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return open
}

export function dayTitle(day: string) {
  const d = parseDay(day)
  return cap((d.getFullYear() === new Date().getFullYear() ? longDate : longDateYear).format(d))
}

interface Tool { id: string; label: string; icon: IconName; apply: (t: string, s: number, e: number) => Edit }
const TOOLS: Tool[] = [
  { id: 'task', label: 'Tâche', icon: 'check_box', apply: (t, s, e) => toggleTask(t, s, e) },
  { id: 'date', label: 'Date', icon: 'calendar_today', apply: (t, s) => ({ text: t, start: s, end: s }) },
  { id: 'est', label: 'Durée', icon: 'timer', apply: (t, s, e) => wrap(t, s, e, '~', s === e ? '1h' : '') },
  { id: 'prio', label: 'Priorité', icon: 'priority_high', apply: (t, s, e) => wrap(t, s, e, '!!') },
  { id: 'proj', label: 'Projet', icon: 'folder', apply: (t, s, e) => wrap(t, s, e, '+') },
  { id: 'link', label: 'Lien', icon: 'link', apply: (t, s, e) => wrap(t, s, e, '[[', ']]') },
  { id: 'idea', label: 'Idée', icon: 'lightbulb', apply: (t, s) => linePrefix(t, s, 'Idea: ') },
  { id: 'decision', label: 'Décision', icon: 'gavel', apply: (t, s) => linePrefix(t, s, 'Decision: ') },
  { id: 'til', label: 'Appris', icon: 'school', apply: (t, s) => linePrefix(t, s, 'TIL: ') },
]

/** Full-screen editor of one day's note; autosaves, syncs a few seconds after typing. */
export function Editor({ day, onBack, actions }: { day: string; onBack?: () => void; actions?: React.ReactNode }) {
  const path = dayFile(day)
  const [loaded, setLoaded] = useState(false)
  const [body, setBody] = useState('')
  const [focused, setFocused] = useState(false)
  const keyboard = useKeyboardOpen()
  const head = useRef(dayHeader(day))
  const bodyRef = useRef('')
  /** Text last written to (or read from) disk; null while the note does not exist. */
  const saved = useRef<string | null>(null)
  const dirty = useRef<number | undefined>(undefined)
  const ta = useRef<HTMLTextAreaElement>(null)
  const dateInput = useRef<HTMLInputElement>(null)
  const sel = useRef<[number, number]>([0, 0])
  const status = useSyncStatus()
  const inReview = status.review.includes(path)
  const server = useServerConfigured()
  const analysis = useAnalysis(path)
  const [submitting, setSubmitting] = useState(false)
  const [analysisError, setAnalysisError] = useState('')

  const show = (text: string) => {
    const s = splitNote(text)
    head.current = s.head || dayHeader(day)
    bodyRef.current = s.body
    setBody(s.body)
  }

  useEffect(() => {
    let alive = true
    void store.read(path).then((t) => {
      if (!alive) return
      saved.current = t
      if (t !== null) show(t)
      setLoaded(true)
    })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  const flush = useCallback(async () => {
    window.clearTimeout(dirty.current)
    dirty.current = undefined
    const text = joinNote(head.current, bodyRef.current)
    if (text === saved.current) return
    if (saved.current === null && !bodyRef.current.trim()) return // never create an empty day
    await saveNote(path, text)
    saved.current = text
    void refreshReview()
  }, [path])

  // The sync changed this note: merge it with what was typed meanwhile.
  const onPulled = useCallback(async (paths: string[]) => {
    if (!paths.includes(path)) return
    const disk = await store.read(path)
    if (disk === null || disk === saved.current) return
    const mine = joinNote(head.current, bodyRef.current)
    const m = merge3(saved.current ?? '', mine, disk).text
    saved.current = disk
    show(m)
    if (m !== disk) { saved.current = m; await saveNote(path, m) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  useEffect(() => registerEditor(flush, (p) => void onPulled(p)), [flush, onPulled])
  useEffect(() => () => { void flush() }, [flush])

  const change = (v: string) => {
    bodyRef.current = v
    setBody(v)
    window.clearTimeout(dirty.current)
    dirty.current = window.setTimeout(() => void flush().then(() => scheduleSync()), 700)
  }

  const apply = (tool: Tool) => {
    const el = ta.current
    if (!el) return
    if (tool.id === 'date') {
      sel.current = [el.selectionStart, el.selectionEnd]
      const d = dateInput.current
      if (d) { d.value = ''; try { d.showPicker() } catch { d.click() } }
      return
    }
    const r = tool.apply(el.value, el.selectionStart, el.selectionEnd)
    commit(r)
  }

  const commit = (r: Edit) => {
    change(r.text)
    requestAnimationFrame(() => {
      const el = ta.current
      if (!el) return
      el.focus()
      el.setSelectionRange(r.start, r.end)
    })
  }

  async function analyze() {
    setSubmitting(true)
    setAnalysisError('')
    try {
      await flush()
      const text = saved.current
      if (text !== null) await analyzeDaily(path, text)
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : 'Analyse impossible.')
    } finally { setSubmitting(false) }
  }

  const analysisStatus = analysisError || analysis?.message || (analysis && ({
    waiting: 'En attente de connexion',
    queued: 'Analyse en attente',
    running: 'Analyse en cours',
    done: analysis?.job?.result?.pending_left ? 'Analyse terminée, des blocs restent en attente.' : 'Analyse terminée',
    failed: 'Analyse impossible',
  } satisfies Record<string, string>)[analysis.status])
  const busyAnalysis = submitting || analysis?.status === 'queued' || analysis?.status === 'running'
  const isToday = day === isoDay(new Date())
  return (
    <div className="editor-screen">
      <TopBar
        onBack={onBack}
        title={<span className="title-stack"><span>{isToday ? "Aujourd'hui" : dayTitle(day)}</span>{isToday && <small className="body-m on-variant">{dayTitle(day)}</small>}</span>}
        actions={<>{actions}<SyncButton /></>}
      />
      {inReview && (
        <div className="note review-note body-m" role="status">
          <Icon name="edit_note" />
          <span>Modifiée sur les deux appareils au même endroit : les deux versions sont gardées l'une sous l'autre. Garde la bonne.</span>
        </div>
      )}
      <textarea
        ref={ta}
        className="editor body-l"
        name="note"
        aria-label={`Note du ${dayTitle(day)}`}
        placeholder={loaded ? 'Écris ta journée…' : ''}
        value={body}
        disabled={!loaded}
        autoCapitalize="sentences"
        spellCheck
        onChange={(e) => change(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); void flush().then(() => scheduleSync(1000)) }}
      />
      <div className={`toolbar ${focused && keyboard ? 'kb' : ''}`} role="toolbar" aria-label="Syntaxe Second Brain">
        {TOOLS.map((t) => (
          <button key={t.id} className="chip" onPointerDown={(e) => e.preventDefault()} onClick={() => apply(t)}>
            <Icon name={t.icon} />{t.label}
          </button>
        ))}
      </div>
      {server && !keyboard && (
        <div className="daily-analysis">
          {analysisStatus && <p className="body-s" role="status">{analysisStatus}</p>}
          <button type="button" className="btn m filled" onClick={() => void analyze()} disabled={busyAnalysis || !loaded || !body.trim() || inReview}>
            {analysis?.status === 'failed' ? 'Relancer l’analyse' : 'Terminer et analyser'}
          </button>
        </div>
      )}
      <input
        ref={dateInput} type="date" className="visually-hidden" tabIndex={-1} aria-hidden
        onChange={(e) => {
          const v = e.target.value
          if (!v || !ta.current) return
          const [s, en] = sel.current
          commit(wrap(ta.current.value, s, en, v))
        }}
      />
    </div>
  )
}
