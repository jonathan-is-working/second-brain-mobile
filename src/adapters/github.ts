/** GitHub REST (git data API) as the sync `Remote`. CORS-enabled, so plain fetch works in the WebView. */
import type { Change, Remote } from '../domain/sync'

export class GitHubError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export interface RepoRef { owner: string; repo: string; branch: string }

export function parseRepo(s: string): { owner: string; repo: string } | null {
  const m = /^(?:https?:\/\/github\.com\/|git@github\.com:)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(s.trim())
  return m ? { owner: m[1]!, repo: m[2]! } : null
}

const b64decode = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), (c) => c.charCodeAt(0)))

export class GitHub implements Remote {
  private ref: RepoRef
  private token: string
  private f: typeof fetch
  constructor(ref: RepoRef, token: string, f: typeof fetch = (...a) => fetch(...a)) { this.ref = ref; this.token = token; this.f = f }

  private async req<T>(method: string, path: string, body?: unknown, ok404 = false): Promise<T | null> {
    const res = await this.f(`https://api.github.com/repos/${this.ref.owner}/${this.ref.repo}${path}`, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (ok404 && (res.status === 404 || res.status === 409)) return null
    if (!res.ok) {
      let msg = res.statusText
      try { msg = ((await res.json()) as { message?: string }).message ?? msg } catch { /* not json */ }
      throw new GitHubError(res.status, msg)
    }
    return (await res.json()) as T
  }

  /** Checks access; throws GitHubError (401 bad token, 404 unknown repo or no access). */
  async check(): Promise<{ private: boolean; push: boolean }> {
    const r = await this.req<{ private: boolean; permissions?: { push?: boolean } }>('GET', '')
    return { private: r!.private, push: r!.permissions?.push ?? false }
  }

  async head() {
    const r = await this.req<{ object: { sha: string } }>('GET', `/git/ref/heads/${this.ref.branch}`, undefined, true)
    return r?.object.sha ?? null
  }

  async tree(commit: string) {
    const c = await this.req<{ tree: { sha: string } }>('GET', `/git/commits/${commit}`)
    const t = await this.req<{ truncated: boolean; tree: Array<{ path: string; type: string; sha: string }> }>('GET', `/git/trees/${c!.tree.sha}?recursive=1`)
    if (t!.truncated) throw new Error('repository too large to list')
    const files: Record<string, string> = {}
    for (const e of t!.tree) if (e.type === 'blob') files[e.path] = e.sha
    return { tree: c!.tree.sha, files }
  }

  async blob(sha: string) {
    const b = await this.req<{ content: string; encoding: string }>('GET', `/git/blobs/${sha}`)
    return b!.encoding === 'base64' ? b64decode(b!.content) : b!.content
  }

  async commit(parent: string, baseTree: string, changes: Change[], message: string) {
    const entries = []
    for (const c of changes) {
      if (c.content === null) { entries.push({ path: c.path, mode: '100644', type: 'blob', sha: null }); continue }
      const b = await this.req<{ sha: string }>('POST', '/git/blobs', { content: c.content, encoding: 'utf-8' })
      entries.push({ path: c.path, mode: '100644', type: 'blob', sha: b!.sha })
    }
    const t = await this.req<{ sha: string }>('POST', '/git/trees', { base_tree: baseTree, tree: entries })
    const c = await this.req<{ sha: string }>('POST', '/git/commits', { message, tree: t!.sha, parents: [parent] })
    return c!.sha
  }

  async update(to: string, _from: string) {
    try {
      await this.req('PATCH', `/git/refs/heads/${this.ref.branch}`, { sha: to, force: false })
      return true
    } catch (e) {
      if (e instanceof GitHubError && e.status === 422) return false
      throw e
    }
  }
}
