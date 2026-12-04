/**
 * Real-world check: the app's sync (GitHub REST) against `sb sync` (git) on the same
 * private repository. Opt-in: E2E_REPO=owner/name (empty, disposable) E2E_TOKEN=… npx vitest run scripts/e2e
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GitHub, parseRepo } from '../../src/adapters/github'
import { sync } from '../../src/domain/sync'
import { MemoryStore } from '../../src/domain/__tests__/fakes'

const repo = process.env.E2E_REPO, token = process.env.E2E_TOKEN

describe.skipIf(!repo || !token)('app ⇄ sb on GitHub', () => {
  it('syncs both ways and merges', { timeout: 120_000 }, async () => {
    const { owner, repo: name } = parseRepo(repo!)!
    const gh = new GitHub({ owner, repo: name, branch: 'main' }, token!)
    const home = mkdtempSync(join(tmpdir(), 'sb-e2e-'))
    const journal = join(home, 'vault/journal')
    mkdirSync(journal, { recursive: true })
    writeFileSync(join(journal, '2026-11-25.md'), '# Wednesday 25 November 2026\n\nFrom the PC.\n')
    const sb = (...a: string[]) => execFileSync('sb', a, { env: { ...process.env, SB_HOME: home }, encoding: 'utf8' })
    const pc = (f: string) => readFileSync(join(journal, f), 'utf8')
    sb('init')
    sb('sync', 'init', `git@github.com:${owner}/${name}.git`)
    expect((await gh.check()).push).toBe(true)

    // First sync on the phone receives the PC journal.
    const phone = new MemoryStore()
    await sync(phone, gh, 'phone')
    expect(await phone.read('2026-11-25.md')).toContain('From the PC.')

    // Phone writes a new day; the PC receives it.
    await phone.write('2026-11-26.md', '# Thursday 26 November 2026\n\nMorning.\n\n- [ ] Task A\n\nEvening.\n')
    expect((await sync(phone, gh, 'phone')).pushed).toEqual(['2026-11-26.md'])
    sb('sync')
    expect(pc('2026-11-26.md')).toContain('- [ ] Task A')

    // Both edit different places offline.
    writeFileSync(join(journal, '2026-11-26.md'), pc('2026-11-26.md').replace('- [ ] Task A', '- [x] Task A'))
    sb('sync')
    await phone.write('2026-11-26.md', (await phone.read('2026-11-26.md'))!.replace('Evening.', 'Evening.\n\nIdea: phone'))
    await sync(phone, gh, 'phone')
    sb('sync')
    for (const t of [pc('2026-11-26.md'), (await phone.read('2026-11-26.md'))!]) {
      expect(t).toContain('- [x] Task A')
      expect(t).toContain('Idea: phone')
    }

    // Same line on both sides: both kept, flagged on the side that merges.
    writeFileSync(join(journal, '2026-11-26.md'), pc('2026-11-26.md').replace('Morning.', 'Morning at 9.'))
    sb('sync')
    await phone.write('2026-11-26.md', (await phone.read('2026-11-26.md'))!.replace('Morning.', 'Morning at 10.'))
    const r = await sync(phone, gh, 'phone')
    expect(r.review).toEqual(['2026-11-26.md'])
    sb('sync')
    const t = pc('2026-11-26.md')
    expect(t).toContain('Morning at 9.')
    expect(t).toContain('Morning at 10.')
    expect(t).not.toContain('<<<<<<<')
    expect(await phone.read('2026-11-26.md')).toBe(t)
  })
})
