/**
 * Journal sync with the shared git repository (same rules as `sb sync` on the PC).
 *
 * The phone keeps, for every note, the version it last agreed on with the remote
 * (the *base*). At each sync, per note: unchanged here → take the remote; unchanged
 * there → send ours; changed on both sides → three-way merge (merge.ts). The result
 * is committed on top of the remote head and the branch is moved only if nobody
 * pushed in between (otherwise: fetch and merge again). Local files are written
 * before the state, so an interrupted sync is simply redone.
 */
import { blobSha } from './gitsha'
import { merge3 } from './merge'

export interface Change { path: string; content: string | null }

export interface Remote {
  /** Head commit of the branch, null for an empty repository. */
  head(): Promise<string | null>
  /** Tree id and every file (path → blob id) of a commit. */
  tree(commit: string): Promise<{ tree: string; files: Record<string, string> }>
  blob(sha: string): Promise<string>
  /** New commit on top of `parent` with `changes` (content null = delete); returns its id. */
  commit(parent: string, baseTree: string, changes: Change[], message: string): Promise<string>
  /** Move the branch from `from` to `to`; false if it moved meanwhile (not a fast-forward). */
  update(to: string, from: string): Promise<boolean>
}

export interface SyncState {
  /** Remote commit the local notes were last merged with. */
  commit: string | null
  /** Base version of each note (path → blob id); contents in the store's base area. */
  files: Record<string, string>
  /** Notes merged on both sides (path → blob id of the merged text), until edited. */
  review: Record<string, string>
  lastOk?: string
}

export const EMPTY_STATE: SyncState = { commit: null, files: {}, review: {} }

export interface Store {
  list(): Promise<string[]>
  read(path: string): Promise<string | null>
  write(path: string, text: string): Promise<void>
  remove(path: string): Promise<void>
  readBase(path: string): Promise<string | null>
  writeBase(path: string, text: string): Promise<void>
  removeBase(path: string): Promise<void>
  loadState(): Promise<SyncState>
  saveState(s: SyncState): Promise<void>
}

export interface SyncReport {
  /** Notes changed by the other side. */
  pulled: string[]
  /** Notes sent. */
  pushed: string[]
  /** Notes edited on both sides at the same lines (both versions kept). */
  review: string[]
}

/** Only journal notes are synced by the app; other files of the repository stay as they are. */
export const isNote = (path: string) => path.endsWith('.md') && !path.split('/').some((p) => p.startsWith('.'))

export class EmptyRemoteError extends Error {
  constructor() { super('empty repository') }
}

export async function sync(store: Store, remote: Remote, message: string, now: Date = new Date()): Promise<SyncReport> {
  const state = await store.loadState()
  const report: SyncReport = { pulled: [], pushed: [], review: [] }
  for (let attempt = 0; attempt < 4; attempt++) {
    const head = await remote.head()
    if (!head) throw new EmptyRemoteError()
    const { tree, files: all } = await remote.tree(head)
    const theirs: Record<string, string> = {}
    for (const [p, sha] of Object.entries(all)) if (isNote(p)) theirs[p] = sha

    const local: Record<string, string> = {}
    const texts: Record<string, string> = {}
    for (const p of await store.list()) {
      if (!isNote(p)) continue
      const t = await store.read(p)
      if (t === null) continue
      texts[p] = t
      local[p] = await blobSha(t)
    }

    const base = state.files
    const changes: Change[] = []
    const result: Record<string, string> = {}
    const merged: Record<string, string> = {}
    const pulled = new Set(report.pulled)
    const paths = new Set([...Object.keys(base), ...Object.keys(theirs), ...Object.keys(local)])
    for (const p of [...paths].sort()) {
      const b = base[p], r = theirs[p], l = local[p]
      if (l === r) { if (l) result[p] = l; continue }
      if (l === b) {
        // Changed only there: take it.
        if (r) { const t = await remote.blob(r); await store.write(p, t); merged[p] = t; result[p] = r }
        else await store.remove(p)
        pulled.add(p)
        continue
      }
      if (r === b) {
        // Changed only here: send it.
        changes.push({ path: p, content: l ? texts[p]! : null })
        if (l) { result[p] = l; merged[p] = texts[p]! }
        continue
      }
      // Changed on both sides. A deletion loses against an edit.
      if (!l) { const t = await remote.blob(r!); await store.write(p, t); merged[p] = t; result[p] = r!; pulled.add(p); continue }
      if (!r) { changes.push({ path: p, content: texts[p]! }); result[p] = l; merged[p] = texts[p]!; continue }
      const m = merge3((b && (await store.readBase(p))) || '', texts[p]!, await remote.blob(r))
      const sha = await blobSha(m.text)
      await store.write(p, m.text)
      merged[p] = m.text
      result[p] = sha
      pulled.add(p)
      if (sha !== r) changes.push({ path: p, content: m.text })
      if (m.conflict) { state.review[p] = sha; if (!report.review.includes(p)) report.review.push(p) }
    }

    let commit = head
    if (changes.length) {
      const n = changes.length
      commit = await remote.commit(head, tree, changes, `${message}: ${stamp(now)} (${n} file${n === 1 ? '' : 's'})`)
      if (!(await remote.update(commit, head))) {
        // Someone pushed in between: local files now hold our merge; merge again with the new head.
        report.pulled = [...pulled]
        continue
      }
    }
    for (const [p, t] of Object.entries(merged)) await store.writeBase(p, t)
    for (const p of Object.keys(base)) if (!result[p]) await store.removeBase(p)
    report.pulled = [...pulled].sort()
    report.pushed = changes.map((c) => c.path).sort()
    await store.saveState({ ...state, commit, files: result, review: state.review, lastOk: now.toISOString() })
    return report
  }
  throw new Error('the remote kept changing, try again')
}

/** Notes still waiting for a look (dropped once edited). */
export async function pendingReview(store: Store): Promise<string[]> {
  const s = await store.loadState()
  const left: string[] = []
  for (const [p, sha] of Object.entries(s.review)) {
    const t = await store.read(p)
    if (t !== null && (await blobSha(t)) === sha) left.push(p)
  }
  if (left.length !== Object.keys(s.review).length) {
    await store.saveState({ ...s, review: Object.fromEntries(left.map((p) => [p, s.review[p]!])) })
  }
  return left
}

const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
