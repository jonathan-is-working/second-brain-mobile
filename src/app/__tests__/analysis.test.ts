import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  saved: {} as Record<string, unknown>,
  syncNow: vi.fn(),
  serverRequest: vi.fn(),
  loadState: vi.fn(),
}))
vi.mock('../../adapters/settings', () => ({
  getSetting: (key: string, fallback: unknown) => Promise.resolve(structuredClone(mocks.saved[key] ?? fallback)),
  setSetting: (key: string, value: unknown) => { mocks.saved[key] = structuredClone(value); return Promise.resolve() },
}))
vi.mock('../../adapters/server', () => ({
  getServerSettings: () => Promise.resolve({ url: 'https://brain.example', token: 'fixture' }),
  serverRequest: mocks.serverRequest,
  ServerError: class extends Error {
    readonly status: number
    constructor(status: number, message: string) { super(message); this.status = status }
  },
}))
vi.mock('../service', () => ({
  repoSetting: () => Promise.resolve('fixture/journal'),
  syncNow: mocks.syncNow,
  withLock: (operation: () => Promise<unknown>) => operation(),
  store: { loadState: mocks.loadState },
}))

const note = '2026-12-03.md'
const body = '# Daily\n\n- [ ] Tester le traitement distant'
const revision = 'a'.repeat(40)
const browser = new EventTarget()

describe('daily analysis', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    vi.stubGlobal('window', Object.assign(browser, { setTimeout, clearTimeout, dispatchEvent: browser.dispatchEvent.bind(browser) }))
    mocks.saved = {}
  })

  it('resumes an offline request with the same id and confirmed Git revision', async () => {
    const { analyzeDaily, resumeAnalyses } = await import('../analysis')
    const { blobSha } = await import('../../domain/gitsha')
    const blob = await blobSha(body)
    mocks.syncNow.mockResolvedValueOnce(false).mockResolvedValue(true)
    mocks.loadState.mockResolvedValue({ commit: revision, files: { [note]: blob }, review: {} })
    mocks.serverRequest.mockResolvedValue({ id: 'job-1', status: 'done', result: {}, error: null })

    await analyzeDaily(note, body)
    const entries = () => mocks.saved.daily_analyses as Record<string, { id: string; status: string }>
    await vi.waitFor(() => expect(mocks.syncNow).toHaveBeenCalledTimes(1))
    expect(mocks.serverRequest).not.toHaveBeenCalled()
    const original = entries()[note]!.id
    resumeAnalyses()

    await vi.waitFor(() => expect(entries()[note]!.status).toBe('done'))
    const request = mocks.serverRequest.mock.calls[0]!
    expect(request[0]).toBe('/v1/jobs')
    expect(JSON.parse(request[1].body as string)).toEqual({
      request_id: original,
      kind: 'ingest',
      payload: { path: 'journal/' + note, rev: revision, blob },
    })
  })

  it('asks for review when sync changed the daily before delivery', async () => {
    const { analyzeDaily } = await import('../analysis')
    mocks.syncNow.mockResolvedValue(true)
    mocks.loadState.mockResolvedValue({ commit: revision, files: { [note]: 'new-blob' }, review: {} })
    await analyzeDaily(note, body)
    await vi.waitFor(() => {
      const entries = mocks.saved.daily_analyses as Record<string, { status: string }>
      expect(entries[note]!.status).toBe('failed')
    })
    expect(mocks.serverRequest).not.toHaveBeenCalled()
  })
})
