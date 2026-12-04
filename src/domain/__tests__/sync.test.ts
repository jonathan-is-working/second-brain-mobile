import { describe, expect, it } from 'vitest'
import { pendingReview, sync, EmptyRemoteError } from '../sync'
import { FakeRemote, MemoryStore } from './fakes'

const ATTR = '*.md text eol=lf merge=union\n'

async function setup(files: Record<string, string> = { '2026-11-25.md': '# Wednesday 25 November 2026\n\nFirst note.\n' }) {
  const remote = new FakeRemote()
  await remote.seed({ '.gitattributes': ATTR, ...files })
  const store = new MemoryStore()
  await sync(store, remote, 'phone')
  return { remote, store }
}

describe('sync', () => {
  it('downloads every note on first sync and leaves other files alone', async () => {
    const { remote, store } = await setup()
    expect(await store.read('2026-11-25.md')).toContain('First note.')
    expect(await store.read('.gitattributes')).toBeNull()
    expect(remote.files()['.gitattributes']).toBe(ATTR)
    const again = await sync(store, remote, 'phone')
    expect(again).toEqual({ pulled: [], pushed: [], review: [] })
  })

  it('sends a note written on the phone and receives the PC edits', async () => {
    const { remote, store } = await setup()
    await store.write('2026-11-26.md', '# Thursday 26 November 2026\n\n- [ ] Call the bank\n')
    const r = await sync(store, remote, 'phone')
    expect(r.pushed).toEqual(['2026-11-26.md'])
    expect(remote.files()['2026-11-26.md']).toContain('Call the bank')
    expect(remote.files()['.gitattributes']).toBe(ATTR)

    await remote.push({ '2026-11-26.md': '# Thursday 26 November 2026\n\n- [x] Call the bank\n' })
    const r2 = await sync(store, remote, 'phone')
    expect(r2.pulled).toEqual(['2026-11-26.md'])
    expect(await store.read('2026-11-26.md')).toContain('- [x] Call the bank')
  })

  it('merges edits in different places of the same note', async () => {
    const base = '# Thursday\n\nMorning.\n\n- [ ] Task A\n\nAfternoon.\n\nEvening.\n'
    const { remote, store } = await setup({ 'd.md': base })
    await remote.push({ 'd.md': base.replace('- [ ] Task A', '- [x] Task A') })
    await store.write('d.md', `${base}\nIdea: from the phone\n`)
    const r = await sync(store, remote, 'phone')
    const t = remote.files()['d.md']!
    expect(t).toContain('- [x] Task A')
    expect(t).not.toContain('- [ ] Task A')
    expect(t).toContain('Idea: from the phone')
    expect(await store.read('d.md')).toBe(t)
    expect(r.review).toEqual([])
  })

  it('keeps both versions of the same line and asks for a look until edited', async () => {
    const { remote, store } = await setup({ 'd.md': '# Thursday\n\nMeeting at 10.\n' })
    await remote.push({ 'd.md': '# Thursday\n\nMeeting at 11 (moved).\n' })
    await store.write('d.md', '# Thursday\n\nMeeting at 10 with Paul.\n')
    const r = await sync(store, remote, 'phone')
    const t = remote.files()['d.md']!
    expect(t).toBe('# Thursday\n\nMeeting at 10 with Paul.\nMeeting at 11 (moved).\n')
    expect(r.review).toEqual(['d.md'])
    expect(await pendingReview(store)).toEqual(['d.md'])
    await store.write('d.md', '# Thursday\n\nMeeting at 11 with Paul.\n')
    expect(await pendingReview(store)).toEqual([])
  })

  it('merges the same new day created on both sides under one title', async () => {
    const { remote, store } = await setup()
    await remote.push({ '2026-11-27.md': '# Friday 27 November 2026\n\nWritten on the PC.\n' })
    await store.write('2026-11-27.md', '# Friday 27 November 2026\n\nWritten on the phone.\n')
    await sync(store, remote, 'phone')
    const t = remote.files()['2026-11-27.md']!
    expect(t.match(/# Friday/g)).toHaveLength(1)
    expect(t).toContain('Written on the PC.')
    expect(t).toContain('Written on the phone.')
  })

  it('keeps a note deleted on one side and edited on the other', async () => {
    const { remote, store } = await setup()
    await remote.push({ '2026-11-25.md': null })
    await store.write('2026-11-25.md', '# Wednesday\n\nEdited on the phone.\n')
    await sync(store, remote, 'phone')
    expect(remote.files()['2026-11-25.md']).toContain('Edited on the phone.')

    await remote.push({ '2026-11-25.md': '# Wednesday\n\nEdited on the PC.\n' })
    await store.remove('2026-11-25.md')
    await sync(store, remote, 'phone')
    expect(await store.read('2026-11-25.md')).toContain('Edited on the PC.')
  })

  it('propagates deletions made on one side only', async () => {
    const { remote, store } = await setup()
    await remote.push({ '2026-11-25.md': null })
    await sync(store, remote, 'phone')
    expect(await store.read('2026-11-25.md')).toBeNull()
  })

  it('merges again when the PC pushes during the sync', async () => {
    const { remote, store } = await setup({ 'd.md': 'A\n\nB\n\nC\n' })
    await store.write('d.md', 'A phone\n\nB\n\nC\n')
    remote.beforeUpdate = () => remote.push({ 'd.md': 'A\n\nB\n\nC pc\n' })
    const r = await sync(store, remote, 'phone')
    expect(remote.files()['d.md']).toBe('A phone\n\nB\n\nC pc\n')
    expect(await store.read('d.md')).toBe('A phone\n\nB\n\nC pc\n')
    expect(r.review).toEqual([])
  })

  it('redoes an interrupted sync without losing anything', async () => {
    const { remote, store } = await setup({ 'd.md': 'A\n' })
    await store.write('d.md', 'A\nphone\n')
    const saved = store.saveState.bind(store)
    store.saveState = async () => { throw new Error('crash') }
    await expect(sync(store, remote, 'phone')).rejects.toThrow('crash')
    store.saveState = saved
    await remote.push({ 'other.md': 'x\n' })
    await sync(store, remote, 'phone')
    expect(remote.files()['d.md']).toBe('A\nphone\n')
    expect(await store.read('other.md')).toBe('x\n')
  })

  it('refuses an empty repository', async () => {
    await expect(sync(new MemoryStore(), new FakeRemote(), 'phone')).rejects.toBeInstanceOf(EmptyRemoteError)
  })
})
