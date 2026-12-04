import { useCallback, useEffect, useState } from 'react'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { getServerSettings, serverRequest, useServerConfigured } from '../adapters/server'

export interface Job { id: string; kind: string; status: 'queued' | 'running' | 'done' | 'failed'; result: unknown; error: string | null }
export const message = (error: unknown) => error instanceof Error ? error.message : 'La demande a échoué. Réessaie.'
export const jsonBody = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const pendingRequests = new Map<string, string>()
export async function runJob(kind: string, payload: object = {}, signal?: AbortSignal): Promise<unknown> {
  const settings = await getServerSettings()
  if (!settings) throw new Error('Configure le serveur pour lancer cette action.')
  const requestKey = `${settings.cacheId}:${kind}:${JSON.stringify(payload)}`
  const requestId = pendingRequests.get(requestKey) ?? crypto.randomUUID()
  pendingRequests.set(requestKey, requestId)
  let job = await serverRequest<Job>('/v1/jobs', { ...jsonBody({ request_id: requestId, kind, payload }), signal }, settings.url)
  while (job.status === 'queued' || job.status === 'running') {
    await new Promise<void>((resolve, reject) => {
      if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return }
      const stop = () => { window.clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')) }
      const timer = window.setTimeout(() => { signal?.removeEventListener('abort', stop); resolve() }, 1000)
      signal?.addEventListener('abort', stop, { once: true })
    })
    job = await serverRequest<Job>(`/v1/jobs/${encodeURIComponent(job.id)}`, { signal }, settings.url)
  }
  pendingRequests.delete(requestKey)
  if (job.status === 'failed') throw new Error(job.error || 'Le traitement a échoué. Réessaie.')
  window.dispatchEvent(new Event('brain-changed'))
  return job.result
}

interface Snapshot<T> { data: T; at: string }
const memory = new Map<string, Snapshot<unknown>>()
/** Last successful response stays available while a refresh or an offline request fails. */
export function useServerData<T>(path: string) {
  const configured = useServerConfigured()
  const [snapshot, setSnapshot] = useState<Snapshot<T> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((n) => n + 1), [])
  useEffect(() => {
    const changed = () => { memory.clear(); setSnapshot(null); refresh() }
    window.addEventListener('brain-changed', refresh)
    window.addEventListener('brain-server-changed', changed)
    return () => { window.removeEventListener('brain-changed', refresh); window.removeEventListener('brain-server-changed', changed) }
  }, [refresh])
  useEffect(() => {
    const controller = new AbortController()
    setSnapshot(null)
    setError('')
    setLoading(configured)
    void (async () => {
      const settings = await getServerSettings().catch(() => null)
      if (!settings || controller.signal.aborted) { setLoading(false); return }
      const identity = settings as typeof settings & { cacheId?: string }
      const key = `${identity.cacheId ?? settings.url}:${path}`
      const cachePath = `server-cache/${encodeURIComponent(key)}.json`
      setSnapshot(memory.get(key) as Snapshot<T> | undefined ?? null)
      try {
        const cached = await Filesystem.readFile({ path: cachePath, directory: Directory.Data, encoding: Encoding.UTF8 })
        if (!controller.signal.aborted && !memory.has(key)) setSnapshot(JSON.parse(String(cached.data)) as Snapshot<T>)
      } catch { /* The first request has no saved response. */ }
      if (!configured || controller.signal.aborted) return
      try {
        const data = await serverRequest<T>(path, { signal: controller.signal }, settings.url)
        if (controller.signal.aborted) return
        const next = { data, at: new Date().toISOString() }
        memory.set(key, next)
        setSnapshot(next)
        try { await Filesystem.writeFile({ path: cachePath, directory: Directory.Data, encoding: Encoding.UTF8, data: JSON.stringify(next), recursive: true }) } catch { /* The current response is still usable if storage is full. */ }
      } catch (e) { if (!controller.signal.aborted) {
        if (typeof e === 'object' && e !== null && 'status' in e && e.status === 401) {
          memory.delete(key); setSnapshot(null)
          await Filesystem.deleteFile({ path: cachePath, directory: Directory.Data }).catch(() => undefined)
        }
        setError(message(e))
      } }
      finally { if (!controller.signal.aborted) setLoading(false) }
    })()
    return () => controller.abort()
  }, [path, configured, revision])
  return { data: snapshot?.data ?? null, at: snapshot?.at, loading, error, configured, refresh }
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<unknown>(null)
  async function act(kind: string, payload: object = {}) {
    setBusy(true); setError(''); setResult(null)
    try { const value = await runJob(kind, payload); setResult(value); return true }
    catch (e) { setError(message(e)); return false }
    finally { setBusy(false) }
  }
  return { busy, error, result, act }
}
