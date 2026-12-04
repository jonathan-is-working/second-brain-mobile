/** Journal files, as `sb` writes them: `YYYY-MM-DD.md` starting with `# Thursday 26 November 2026`. */

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day as YYYY-MM-DD. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const dayFile = (day: string) => `${day}.md`

/** Day of a journal path (`2026-11-26.md`, `phone/2026-11-26.md`), or null. */
export function dayOf(path: string): string | null {
  const m = /(?:^|\/)(\d{4}-\d{2}-\d{2})\.md$/.exec(path)
  return m ? m[1]! : null
}

export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d)
}

/** Same header as `sb journal` (chrono `%A %d %B %Y`). */
export function dayHeader(day: string): string {
  const d = parseDay(day)
  return `# ${DAYS[d.getDay()]} ${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

/** A note split into its leading `# ` heading (kept as is) and the body the user edits. */
export function splitNote(text: string): { head: string; body: string } {
  const m = /^(# [^\n]*)\n\n?/.exec(text)
  if (!m) return { head: '', body: text }
  return { head: m[1]!, body: text.slice(m[0].length) }
}

export function joinNote(head: string, body: string): string {
  if (!head) return body
  return body ? `${head}\n\n${body}` : `${head}\n`
}

/** First meaningful line, for lists. */
export function preview(text: string): string {
  for (const l of splitNote(text).body.split('\n')) {
    const s = l.trim()
    if (s) return s
  }
  return ''
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Line matching every word of `query` (accent and case insensitive), or null. */
export function search(text: string, query: string): string | null {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return null
  const all = fold(text)
  if (!words.every((w) => all.includes(w))) return null
  for (const l of text.split('\n')) if (words.some((w) => fold(l).includes(w))) return l.trim()
  return ''
}
