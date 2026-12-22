import { safeReturnTo } from './return-to'

describe('safeReturnTo', () => {
  it.each(['/', '/reports?tab=1', '/a/b#c'])('accepts same-origin path %s', (path) => {
    expect(safeReturnTo(path)).toBe(path)
  })

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    'reports',
    '',
  ])('rejects %s', (value) => {
    expect(safeReturnTo(value)).toBeUndefined()
  })

  it('rejects non-strings', () => {
    expect(safeReturnTo(null)).toBeUndefined()
    expect(safeReturnTo(42)).toBeUndefined()
  })

  it('rejects control characters that browsers strip from URLs', () => {
    expect(safeReturnTo('/\t/evil.example')).toBeUndefined()
    expect(safeReturnTo('/\n/evil.example')).toBeUndefined()
  })
})
