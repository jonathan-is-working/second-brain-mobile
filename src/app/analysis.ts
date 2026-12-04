import { useSyncExternalStore } from 'react'
import { getServerSettings, serverRequest, ServerError } from '../adapters/server'
import { getSetting, setSetting } from '../adapters/settings'
import { blobSha } from '../domain/gitsha'
import { repoSetting, store, syncNow, withLock } from './service'

type Job = {
  id: string
  status: 'queued' | 'running' | 'done' | 'failed'
  error: string | null
  result: { pending_left?: number; warnings?: string[] } | null
}

type Request = {
  id: string
  server: string
  repo: string
  path: string
  blob: string
  revision?: string
  status: 'waiting' | Job['status']
  job?: Job
  message?: string
}

const key = 'daily_analyses'
const listeners = new Set<() => void>()
let snapshot: Record<string, Request> = {}
let writes = Promise.resolve()
let pending: Promise<void> | null = null
let runAgain = false
let poll: number | undefined
let initialized: Promise<void> | undefined

function notify() { for (const listener of listeners) listener() }
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useAnalysis(path: string) {
  return useSyncExternalStore(subscribe, () => snapshot[path])
}

function initialize() {
  initialized ??= getSetting<Record<string, Request>>(key, {}).then((stored) => {
    snapshot = stored
    notify()
  }).catch((error: unknown) => {
    initialized = undefined
    throw error
  })
  return initialized
}

function save(entry: Request, replace = false) {
  const write = writes.then(async () => {
    if (!replace && snapshot[entry.path]?.id !== entry.id) return
    const next = { ...snapshot, [entry.path]: entry }
    await setSetting(key, next)
    snapshot = next
    notify()
  })
  writes = write.catch(() => undefined)
  return write
}

export async function analyzeDaily(path: string, text: string) {
  await initialize()
  const [settings, repo, blob] = await Promise.all([getServerSettings(), repoSetting(), blobSha(text)])
  if (!settings || !repo) throw new Error('Connecte le serveur et le journal dans les réglages.')
  const previous = snapshot[path]
  const unfinished = previous?.status === 'done' && (previous.job?.result?.pending_left ?? 0) > 0
  if (previous?.server === settings.url && previous.repo === repo && previous.blob === blob && previous.status !== 'failed' && !unfinished) {
    resumeAnalyses()
    return
  }
  await save({ id: crypto.randomUUID(), server: settings.url, repo, path, blob, status: 'waiting' }, true)
  resumeAnalyses()
}

async function submit(entry: Request): Promise<Job | null> {
  let next = entry
  if (!entry.revision) {
    if (!await syncNow()) return null
    next = await withLock(async () => {
      const state = await store.loadState()
      if (state.review[entry.path]) throw new ServerError(409, 'Relis la fusion avant d’analyser la daily.')
      if (!state.commit || state.files[entry.path] !== entry.blob) {
        throw new ServerError(409, 'La daily a changé. Relis-la et relance l’analyse.')
      }
      return { ...entry, revision: state.commit }
    })
    await save(next)
  }
  if (snapshot[next.path]?.id !== next.id) return null
  return serverRequest<Job>('/v1/jobs', {
    method: 'POST',
    body: JSON.stringify({
      request_id: next.id,
      kind: 'ingest',
      payload: { path: 'journal/' + next.path, rev: next.revision, blob: next.blob },
    }),
  }, next.server)
}

async function runAnalyses() {
  await initialize()
  const [settings, repo] = await Promise.all([getServerSettings(), repoSetting()])
  if (!settings || !repo) return
  for (const entry of Object.values(snapshot)) {
    if (entry.server !== settings.url || entry.repo !== repo || entry.status === 'done' || entry.status === 'failed') continue
    try {
      const job = entry.job
        ? await serverRequest<Job>('/v1/jobs/' + encodeURIComponent(entry.job.id), undefined, entry.server)
        : await submit(entry)
      if (job) {
        const current = snapshot[entry.path]
        if (current?.id === entry.id) {
          await save({ ...current, status: job.status, job, message: job.error ?? undefined })
          if (job.status === 'done') window.dispatchEvent(new Event('brain-changed'))
        }
      }
    } catch (error) {
      if (snapshot[entry.path]?.id !== entry.id) continue
      const temporary = !(error instanceof ServerError) || !error.status || error.status >= 500 || error.status === 401
      await save({
        ...snapshot[entry.path]!,
        status: temporary ? entry.status : 'failed',
        message: error instanceof Error ? error.message : 'Analyse indisponible.',
      })
    }
  }
  if (Object.values(snapshot).some((entry) => entry.server === settings.url && entry.repo === repo && (entry.status === 'queued' || entry.status === 'running'))) {
    poll = window.setTimeout(resumeAnalyses, 2500)
  }
}

export function resumeAnalyses() {
  window.clearTimeout(poll)
  if (pending) { runAgain = true; return }
  pending = runAnalyses().catch(() => undefined).finally(() => {
    pending = null
    if (runAgain) {
      runAgain = false
      resumeAnalyses()
    }
  })
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', resumeAnalyses)
  window.addEventListener('brain-server-changed', resumeAnalyses)
}
