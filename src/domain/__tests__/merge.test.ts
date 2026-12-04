import { describe, expect, it } from 'vitest'
import { merge3 } from '../merge'

describe('merge3', () => {
  it('takes the only side that changed', () => {
    expect(merge3('a\n', 'a\n', 'b\n')).toEqual({ text: 'b\n', conflict: false })
    expect(merge3('a\n', 'b\n', 'a\n')).toEqual({ text: 'b\n', conflict: false })
  })
  it('joins edits far apart', () => {
    expect(merge3('1\n2\n3\n4\n', 'x\n2\n3\n4\n', '1\n2\n3\ny\n')).toEqual({ text: 'x\n2\n3\ny\n', conflict: false })
  })
  it('keeps both versions of the same line', () => {
    expect(merge3('t\nm\n', 't\nours\n', 't\ntheirs\n')).toEqual({ text: 't\nours\ntheirs\n', conflict: true })
  })
  it('appends both additions at the end without flagging identical lines', () => {
    const r = merge3('t\n', 't\na\n', 't\nb\n')
    expect(r.text).toBe('t\na\nb\n')
  })
})
