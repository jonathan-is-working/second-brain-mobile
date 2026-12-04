/**
 * App services: one lock for every write to the notes (editor saves and sync never
 * interleave), the sync status the screens show, and the sync triggers.
 */
import { useSyncExternalStore } from 'react'
import { GitHub, GitHubError, parseRepo } from '../adapters/github'
import { getSetting, getToken } from '../adapters/settings'
import { deviceStore } from '../adapters/store'
import { EmptyRemoteError, pendingReview, sync } from '../domain/sync'

export const store = deviceStore
export const BRANCH = 'main'

export interface SyncStatus {
  kind: 'off' | 'idle' | 'syncing' | 'ok' | 'offline' | 'error'
  message?: string
  lastOk?: string
  review: string[]
}

let status: SyncStatus = { kind: 'idle', review: [] }
const listeners = new Set<() => void>()
const set = (s: Partial<SyncStatus>) => { status = { ...status, ...s }; listeners.forEach((l) => l()) }
export const useSyncStatus = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => status)

let chain: Promise<unknown> = Promise.resolve()
/** Run `fn` after every earlier write or sync has finished. */
export function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const r = chain.then(fn, fn)
  chain = r.catch(() => undefined)
  return r
}

export const saveNote = (path: string, text: string) => withLock(() => store.write(path, text))

/** Editors register here: flushed before every sync, told which notes the sync changed. */
const flushers = new Set<() => Promise<void>>()
const pulledListeners = new Set<(paths: string[]) => void>()
export function registerEditor(flush: () => Promise<void>, onPulled: (paths: string[]) => void) {
  flushers.add(flush); pulledListeners.add(onPulled)
  return () => { flushers.delete(flush); pulledListeners.delete(onPulled) }
}

export async function repoSetting(): Promise<string | null> {
  return getSetting<string | null>('repo', null)
}

export async function remote(): Promise<GitHub | null> {
  const repo = parseRepo((await repoSetting()) ?? '')
  const token = await getToken()
  return repo && token ? new GitHub({ ...repo, branch: BRANCH }, token) : null
}

export async function isConfigured() { return (await remote()) !== null }

function describe(e: unknown): { kind: SyncStatus['kind']; message: string } {
  if (e instanceof EmptyRemoteError) return { kind: 'error', message: 'Dépôt vide : lance `sb sync init` sur le PC.' }
  if (e instanceof GitHubError) {
    if (e.status === 401) return { kind: 'error', message: 'Jeton GitHub refusé ou expiré.' }
    if (e.status === 403 || e.status === 404) return { kind: 'error', message: "Ce jeton n'a pas accès au dépôt." }
    return { kind: 'offline', message: `GitHub : ${e.message}` }
  }
  return { kind: 'offline', message: 'Hors ligne : les notes partiront à la prochaine synchro.' }
}

let running: Promise<boolean> | null = null
let again = false

/** Sync now (coalesced: a request during a sync runs once more after it). True if it worked. */
export function syncNow(): Promise<boolean> {
  if (running) { again = true; return running }
  running = (async () => {
    let ok = false
    try {
      do {
        again = false
        ok = await syncOnce()
      } while (again && ok)
      return ok
    } finally { running = null }
  })()
  return running
}

async function syncOnce(): Promise<boolean> {
  try {
    const gh = await remote()
    if (!gh) { set({ kind: 'off' }); return false }
    for (const f of flushers) await f()
    set({ kind: 'syncing' })
    const r = await withLock(() => sync(store, gh, 'phone'))
    const review = await pendingReview(store)
    const s = await store.loadState()
    set({ kind: 'ok', message: undefined, review, lastOk: s.lastOk })
    if (r.pulled.length) pulledListeners.forEach((l) => l(r.pulled))
    return true
  } catch (e) {
    set({ ...describe(e) })
    return false
  }
}

export async function refreshReview() {
  set({ review: await pendingReview(store) })
}

export async function loadStatus() {
  const s = await store.loadState()
  set({ kind: (await isConfigured()) ? 'idle' : 'off', lastOk: s.lastOk, review: await pendingReview(store) })
}

let timer: number | undefined
/** Sync a few seconds after the last keystroke. */
export function scheduleSync(ms = 5000) {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void syncNow(), ms)
}
