import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { NoteContent } from './NoteContent'

vi.mock('../server', () => ({
  useServerData: () => ({ data: { notes: [
    { path: 'knowledge/known.md', title: 'known' },
    { path: 'journal/2026-12-03.md', title: '2026-12-03' },
  ] } }),
}))

const render = (content: string) => renderToStaticMarkup(<NoteContent content={content} path="knowledge/source.md" onNote={() => undefined} />)

describe('NoteContent', () => {
  it('renders Markdown and resolved note links', () => {
    const html = render('# Title\n\n[[known|My note]] and [daily](../journal/2026-12-03.md)\n\n- [x] Done')
    expect(html).toContain('<h1>Title</h1>')
    expect(html).toContain('class="note-link">My note</button>')
    expect(html).toContain('class="note-link">daily</button>')
    expect(html).toContain('type="checkbox"')
    expect(html).toContain('checked=""')
  })

  it('discards active HTML and unsafe link protocols', () => {
    const html = render('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[bad](javascript:alert%281%29) [file](file:///etc/passwd)')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('onerror')
    expect(html).not.toContain('javascript:')
    expect(html).not.toContain('file:')
    expect(html).not.toContain('href=')
  })

  it('preserves code and leaves unresolved wiki links inactive', () => {
    const html = render('`[[known]]`\n\n[[missing]] [broken](brain-note:%)')
    expect(html).toContain('<code>[[known]]</code>')
    expect(html).toContain('missing')
    expect(html).not.toContain('class="note-link"')
  })

  it('opens safe external links without loading remote images', () => {
    const html = render('[Article](https://example.com)\n\n![A diagram](https://example.com/tracker.png)')
    expect(html).toContain('href="https://example.com"')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain('A diagram')
    expect(html).not.toContain('<img')
    expect(html).not.toContain('tracker.png')
  })
})
