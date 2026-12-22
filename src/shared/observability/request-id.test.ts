import { resolveRequestId } from './request-id'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

describe('resolveRequestId', () => {
  it('keeps a well-formed incoming id', () => {
    expect(resolveRequestId('3f1c2b9e-0d4a-4c3e-9b1a-7e2f5d6c8a90')).toBe(
      '3f1c2b9e-0d4a-4c3e-9b1a-7e2f5d6c8a90'
    )
    expect(resolveRequestId('lb-12345-abc')).toBe('lb-12345-abc')
  })

  it.each([
    ['missing', null],
    ['empty', ''],
    ['log-injection', 'abc\n{"level":"error"}'],
    ['too long', 'a'.repeat(65)],
    ['punctuation', 'id;drop'],
  ])('replaces a %s id with a fresh UUID', (_label, value) => {
    expect(resolveRequestId(value)).toMatch(UUID)
  })
})
