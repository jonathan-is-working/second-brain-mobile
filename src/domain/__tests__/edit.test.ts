import { describe, expect, it } from 'vitest'
import { linePrefix, toggleTask, wrap } from '../edit'
import { dayHeader, dayOf, joinNote, preview, search, splitNote } from '../journal'

describe('editor actions', () => {
  it('cycles a line through task and done', () => {
    let e = toggleTask('Call the bank', 4)
    expect(e.text).toBe('- [ ] Call the bank')
    expect(e.start).toBe(10)
    e = toggleTask(e.text, e.start)
    expect(e.text).toBe('- [x] Call the bank')
    e = toggleTask(e.text, e.start)
    expect(e.text).toBe('- [ ] Call the bank')
    expect(toggleTask('a\n- b\nc', 3).text).toBe('a\n- [ ] b\nc')
  })
  it('sets one known prefix per line', () => {
    expect(linePrefix('one\ntwo', 5, 'Idea: ').text).toBe('one\nIdea: two')
    expect(linePrefix('Idea: two', 3, 'Decision: ').text).toBe('Decision: two')
  })
  it('inserts with a separating space and puts the cursor inside', () => {
    expect(wrap('Report', 6, 6, '~', '1h')).toEqual({ text: 'Report ~1h', start: 8, end: 8 })
    expect(wrap('see ', 4, 4, '[[', ']]')).toEqual({ text: 'see [[]]', start: 6, end: 6 })
  })
})

describe('journal files', () => {
  it('writes the same header as sb', () => {
    expect(dayHeader('2026-11-26')).toBe('# Thursday 26 November 2026')
    expect(dayHeader('2026-11-07')).toBe('# Saturday 07 November 2026')
  })
  it('reads days from paths', () => {
    expect(dayOf('2026-11-26.md')).toBe('2026-11-26')
    expect(dayOf('phone/2026-11-26.md')).toBe('2026-11-26')
    expect(dayOf('notes.md')).toBeNull()
  })
  it('separates the heading from the body', () => {
    expect(splitNote('# Thursday\n\nHello\n')).toEqual({ head: '# Thursday', body: 'Hello\n' })
    expect(joinNote('# Thursday', 'Hello\n')).toBe('# Thursday\n\nHello\n')
    expect(joinNote('# Thursday', '')).toBe('# Thursday\n')
    expect(preview('# T\n\n\n  First line\nsecond')).toBe('First line')
  })
  it('searches without accents or case', () => {
    expect(search('# T\n\nRéunion avec Paul\n', 'reunion paul')).toBe('Réunion avec Paul')
    expect(search('# T\n\nRéunion\n', 'absent')).toBeNull()
  })
})
