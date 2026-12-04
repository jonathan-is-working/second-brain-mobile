/** Notes, base versions and sync state in the app's private storage (Capacitor Filesystem). */
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { EMPTY_STATE, type Store, type SyncState } from '../domain/sync'

const D = Directory.Data
const NOTES = 'journal', BASE = 'sync-base', STATE = 'sync-state.json'

async function readText(path: string): Promise<string | null> {
  try { return (await Filesystem.readFile({ path, directory: D, encoding: Encoding.UTF8 })).data as string }
  catch { return null }
}
async function writeText(path: string, data: string) {
  // Write then rename: a crash never leaves a half-written note.
  const tmp = `${path}.tmp`
  await Filesystem.writeFile({ path: tmp, data, directory: D, encoding: Encoding.UTF8, recursive: true })
  try { await Filesystem.deleteFile({ path, directory: D }) } catch { /* new file */ }
  await Filesystem.rename({ from: tmp, to: path, directory: D, toDirectory: D })
}
async function remove(path: string) {
  try { await Filesystem.deleteFile({ path, directory: D }) } catch { /* already gone */ }
}
async function walk(dir: string, prefix = ''): Promise<string[]> {
  let entries
  try { entries = (await Filesystem.readdir({ path: dir, directory: D })).files } catch { return [] }
  const out: string[] = []
  for (const e of entries) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name
    if (e.type === 'directory') out.push(...(await walk(`${dir}/${e.name}`, rel)))
    else if (!e.name.endsWith('.tmp')) out.push(rel)
  }
  return out
}

export const deviceStore: Store = {
  list: () => walk(NOTES),
  read: (p) => readText(`${NOTES}/${p}`),
  write: (p, t) => writeText(`${NOTES}/${p}`, t),
  remove: (p) => remove(`${NOTES}/${p}`),
  readBase: (p) => readText(`${BASE}/${p}`),
  writeBase: (p, t) => writeText(`${BASE}/${p}`, t),
  removeBase: (p) => remove(`${BASE}/${p}`),
  async loadState(): Promise<SyncState> {
    const t = await readText(STATE)
    if (!t) return structuredClone(EMPTY_STATE)
    try { return { ...structuredClone(EMPTY_STATE), ...(JSON.parse(t) as SyncState) } } catch { return structuredClone(EMPTY_STATE) }
  },
  saveState: (s) => writeText(STATE, JSON.stringify(s)),
}

/** Forget everything local (used when connecting another repository). */
export async function wipeLocal() {
  for (const p of [NOTES, BASE]) { try { await Filesystem.rmdir({ path: p, directory: D, recursive: true }) } catch { /* none */ } }
  await remove(STATE)
}
