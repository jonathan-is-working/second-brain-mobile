/**
 * Three-way merge of journal notes, the same rules as `sb sync` on the PC (git's
 * `union` driver): edits in different places merge cleanly; where both sides
 * changed the same lines, both versions are kept (common lines once), never
 * conflict markers. `conflict` tells the UI to ask for a look.
 */
import { diff3Merge, diffComm } from 'node-diff3'

export interface Merged { text: string; conflict: boolean }

const lines = (s: string) => s.replace(/\r\n?/g, '\n').split('\n')

export function merge3(base: string, ours: string, theirs: string): Merged {
  if (ours === theirs || theirs === base) return { text: ours, conflict: false }
  if (ours === base) return { text: theirs, conflict: false }
  const out: string[] = []
  let conflict = false
  for (const r of diff3Merge(lines(ours), lines(base), lines(theirs), { excludeFalseConflicts: true })) {
    if (r.ok) { out.push(...r.ok); continue }
    // Union of both sides, with the lines they share written once.
    for (const c of diffComm(r.conflict.a, r.conflict.b)) {
      if (c.common) { out.push(...c.common); continue }
      out.push(...c.buffer1, ...c.buffer2)
      if (c.buffer1.length > 0 && c.buffer2.length > 0) conflict = true
    }
  }
  return { text: out.join('\n'), conflict }
}
