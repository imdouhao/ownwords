import { describe, expect, it } from 'vitest'
import { samePhrase } from '../src/shared/phrase'

describe('samePhrase', () => {
  it('ignores case, punctuation, spacing, and curly quotes', () => {
    expect(samePhrase('lucid', 'Lucid')).toBe(true)
    expect(samePhrase('the whole nine yards', 'The whole nine yards.')).toBe(true)
    expect(samePhrase('attention  to   detail', 'attention to detail')).toBe(true)
    expect(samePhrase('a ship’s cat', "a ship's cat")).toBe(true)
  })

  it('keeps different wording different', () => {
    // This is the whole point: one wrong word is a different phrase.
    expect(samePhrase('the whole nine yards', 'the whole ten yards')).toBe(false)
    expect(samePhrase('lucid', 'lucidly')).toBe(false)
    expect(samePhrase('break a leg', 'break a law')).toBe(false)
  })

  it('never matches an empty string to real wording', () => {
    expect(samePhrase('', 'lucid')).toBe(false)
    expect(samePhrase('', '  ')).toBe(true)
  })
})
