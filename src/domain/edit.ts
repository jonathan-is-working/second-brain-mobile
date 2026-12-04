/**
 * Editor actions that write the syntax `sb` understands without a model
 * (docs/CHEATSHEET.md in sb). Pure: (text, selection) → (text, selection).
 */
export interface Edit { text: string; start: number; end: number }

const lineStart = (t: string, i: number) => t.lastIndexOf('\n', i - 1) + 1
const lineEnd = (t: string, i: number) => { const e = t.indexOf('\n', i); return e < 0 ? t.length : e }

/** Cycle the current line: text → `- [ ] ` task → `- [x] ` done → task. */
export function toggleTask(text: string, start: number, end: number = start): Edit {
  const ls = lineStart(text, start)
  const line = text.slice(ls, lineEnd(text, ls))
  const m = /^(\s*)(?:[-*]\s+)?\[( |x|X)\]\s?/.exec(line)
  let repl: string, cut: number
  if (m) { repl = `${m[1]}- [${m[2] === ' ' ? 'x' : ' '}] `; cut = m[0].length }
  else { const ind = /^\s*/.exec(line)![0]; const bullet = /^\s*[-*]\s+/.exec(line); cut = bullet ? bullet[0].length : ind.length; repl = `${ind}- [ ] ` }
  const delta = repl.length - cut
  return { text: text.slice(0, ls) + repl + text.slice(ls + cut), start: Math.max(ls + repl.length, start + delta), end: Math.max(ls + repl.length, end + delta) }
}

/** Put `prefix` (e.g. `Idea: `) at the start of the current line, replacing another known prefix. */
export function linePrefix(text: string, start: number, prefix: string): Edit {
  const ls = lineStart(text, start)
  const line = text.slice(ls, lineEnd(text, ls))
  const m = /^(?:TODO|Idea|Decision|Decided|TIL|Learned):\s*/i.exec(line)
  if (m && m[0].trim().toLowerCase() === prefix.trim().toLowerCase()) return { text, start, end: start }
  const cut = m ? m[0].length : 0
  const delta = prefix.length - cut
  return { text: text.slice(0, ls) + prefix + text.slice(ls + cut), start: Math.max(ls + prefix.length, start + delta), end: Math.max(ls + prefix.length, start + delta) }
}

/**
 * Insert `before` + selection + `after` at the cursor, with a space before when the
 * previous character is not one; the cursor lands between `before` and `after`.
 */
export function wrap(text: string, start: number, end: number, before: string, after = ''): Edit {
  const prev = text[start - 1]
  const sp = start > 0 && prev !== ' ' && prev !== '\n' && prev !== '(' && prev !== '[' ? ' ' : ''
  const sel = text.slice(start, end)
  const ins = sp + before + sel + after
  const caret = start + sp.length + before.length + sel.length
  return { text: text.slice(0, start) + ins + text.slice(end), start: caret, end: caret }
}
