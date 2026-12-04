import { blobSha } from '../gitsha'
import { EMPTY_STATE, type Change, type Remote, type Store, type SyncState } from '../sync'

/** In-memory git remote: commits of whole snapshots. */
export class FakeRemote implements Remote {
  blobs = new Map<string, string>()
  commits = new Map<string, Record<string, string>>()
  ref: string | null = null
  n = 0
  /** Called once before the next update (simulates a concurrent push). */
  beforeUpdate: (() => Promise<void>) | null = null

  async seed(files: Record<string, string>) { this.ref = await this.snapshot(files) }
  async snapshot(files: Record<string, string>): Promise<string> {
    const tree: Record<string, string> = {}
    for (const [p, t] of Object.entries(files)) { const s = await blobSha(t); this.blobs.set(s, t); tree[p] = s }
    const id = `c${++this.n}`
    this.commits.set(id, tree)
    return id
  }
  files(commit = this.ref!): Record<string, string> {
    return Object.fromEntries(Object.entries(this.commits.get(commit)!).map(([p, s]) => [p, this.blobs.get(s)!]))
  }
  /** Another device pushes a change directly. */
  async push(changes: Record<string, string | null>) {
    const f = this.files()
    for (const [p, t] of Object.entries(changes)) { if (t === null) delete f[p]; else f[p] = t }
    this.ref = await this.snapshot(f)
  }

  async head() { return this.ref }
  async tree(commit: string) { return { tree: `t-${commit}`, files: { ...this.commits.get(commit)! } } }
  async blob(sha: string) { return this.blobs.get(sha)! }
  async commit(parent: string, _baseTree: string, changes: Change[], _message: string) {
    const f = this.files(parent)
    for (const c of changes) { if (c.content === null) delete f[c.path]; else f[c.path] = c.content }
    return this.snapshot(f)
  }
  async update(to: string, from: string) {
    if (this.beforeUpdate) { const b = this.beforeUpdate; this.beforeUpdate = null; await b() }
    if (this.ref !== from) return false
    this.ref = to
    return true
  }
}

export class MemoryStore implements Store {
  notes = new Map<string, string>()
  base = new Map<string, string>()
  state: SyncState = structuredClone(EMPTY_STATE)
  async list() { return [...this.notes.keys()] }
  async read(p: string) { return this.notes.get(p) ?? null }
  async write(p: string, t: string) { this.notes.set(p, t) }
  async remove(p: string) { this.notes.delete(p) }
  async readBase(p: string) { return this.base.get(p) ?? null }
  async writeBase(p: string, t: string) { this.base.set(p, t) }
  async removeBase(p: string) { this.base.delete(p) }
  async loadState() { return structuredClone(this.state) }
  async saveState(s: SyncState) { this.state = structuredClone(s) }
}
