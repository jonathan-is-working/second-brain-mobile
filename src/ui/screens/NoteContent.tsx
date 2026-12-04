import { useMemo } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Node, Parent, Root, RootContent } from 'mdast'
import { useServerData } from '../server'

interface NoteLink { path: string; title: string }
function linkIndex(notes: NoteLink[]) {
  const index = new Map<string, string | null>()
  for (const note of notes) {
    const basename = note.path.split('/').at(-1)!
    for (const name of [note.path, note.path.replace(/\.md$/, ''), basename, basename.replace(/\.md$/, ''), note.title]) {
      if (index.has(name) && index.get(name) !== note.path) index.set(name, null)
      else if (!index.has(name)) index.set(name, note.path)
    }
  }
  return index
}
/** Convert wiki links only when the target names one known note unambiguously. */
function remarkWikiLinks({ index }: { index: Map<string, string | null> }) {
  return (tree: Root) => {
    function walk(node: Node) {
      if (!('children' in node) || node.type === 'link' || node.type === 'linkReference') return
      const parent = node as Parent
      const output: RootContent[] = []
      for (const child of parent.children) {
        if (child.type !== 'text') { walk(child); output.push(child); continue }
        let cursor = 0
        for (const match of child.value.matchAll(/\[\[([^\]\n]+)\]\]/g)) {
          const start = match.index
          if (start > cursor) output.push({ type: 'text', value: child.value.slice(cursor, start) })
          const [target = '', alias] = match[1]!.split('|', 2)
          const path = index.get(target.trim().split('#')[0]!)
          const label = alias?.trim() || target.trim()
          output.push((path ? { type: 'link', url: `brain-note:${encodeURIComponent(path)}`, children: [{ type: 'text', value: label }] } : { type: 'text', value: label }))
          cursor = start + match[0].length
        }
        if (cursor < child.value.length) output.push({ type: 'text', value: child.value.slice(cursor) })
      }
      parent.children = output
    }
    walk(tree)
  }
}
function external(url: string) {
  try { return ['https:', 'http:', 'mailto:'].includes(new URL(url).protocol) } catch { return false }
}
export function NoteContent({ content, path, onNote }: { content: string; path: string; onNote: (path: string) => void }) {
  const notes = useServerData<{ notes: NoteLink[] }>('/v1/notes')
  const index = useMemo(() => linkIndex(notes.data?.notes ?? []), [notes.data])
  function localPath(href: string) {
    if (href.startsWith('brain-note:')) {
      try {
        const target = decodeURIComponent(href.slice('brain-note:'.length))
        return index.get(target) ?? null
      } catch { return null }
    }
    if (/^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith('//')) return null
    try {
      const target = new URL(href, `https://vault.local/${path}`).pathname.slice(1)
      return index.get(decodeURIComponent(target)) ?? null
    } catch { return null }
  }
  return <article className="markdown-content body-l"><Markdown skipHtml remarkPlugins={[remarkGfm, [remarkWikiLinks, { index }]]} urlTransform={(url, key) => key === 'href' && (external(url) || localPath(url)) ? url : ''} components={{
    a: ({ href, children }) => {
      const target = href ? localPath(href) : null
      if (target) return <button className="note-link" onClick={() => onNote(target)}>{children}</button>
      if (href && external(href)) return <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
      return <span>{children}</span>
    },
    img: ({ alt }) => <span className="on-variant">{alt || 'Image'}</span>,
    table: ({ children }) => <div className="markdown-table"><table>{children}</table></div>,
  }}>{content}</Markdown></article>
}
