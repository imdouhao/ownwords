import { describe, expect, it, vi } from 'vitest'
import { parseCandidate, parseEntry, parseExampleCandidate, parseExamples } from '../src/main/lookup/parse'

const wordJson = (overrides: Record<string, unknown> = {}): string =>
  JSON.stringify({
    kind: 'word',
    headword: 'lucid',
    senses: [{ pos: 'adj', definition: 'easy to understand' }],
    examples: [{ text: 'Her explanation was lucid.' }],
    ...overrides
  })

describe('parseCandidate', () => {
  it('accepts a clean object', () => {
    const entry = parseCandidate(wordJson(), 'lucid')
    expect(typeof entry).not.toBe('string')
    if (typeof entry === 'string') return
    expect(entry.headword).toBe('lucid')
    expect(entry.senses).toHaveLength(1)
    expect(entry.examples).toHaveLength(1)
    // Schema defaults fill the sections the model ignored.
    expect(entry.collocations).toEqual([])
    expect(entry.related).toEqual([])
    expect(entry.etymology).toBeNull()
  })

  it('unwraps a fenced code block', () => {
    const entry = parseCandidate('```json\n' + wordJson() + '\n```', 'lucid')
    expect(typeof entry).not.toBe('string')
  })

  it('ignores prose around the object', () => {
    const entry = parseCandidate(`Here you go:\n${wordJson()}\nHope that helps.`, 'lucid')
    expect(typeof entry).not.toBe('string')
  })

  it('takes the first object from an array', () => {
    const entry = parseCandidate(`[${wordJson()}]`, 'lucid')
    expect(typeof entry).not.toBe('string')
    if (typeof entry === 'string') return
    expect(entry.headword).toBe('lucid')
  })

  it('explains what was wrong instead of throwing', () => {
    expect(parseCandidate('nothing useful here', 'lucid')).toBe(
      'the answer was not a JSON object.'
    )
    expect(parseCandidate('{"a":', 'lucid')).toBe('the answer was not a JSON object.')
    expect(parseCandidate('{not json}', 'lucid')).toBe('the answer was not valid JSON.')
    expect(parseCandidate('"just a string"', 'lucid')).toBe(
      'the answer was JSON but not an object.'
    )
  })

  it('fills a missing headword from the input', () => {
    const entry = parseCandidate(wordJson({ headword: '   ' }), ' lucid ')
    expect(typeof entry).not.toBe('string')
    if (typeof entry === 'string') return
    expect(entry.headword).toBe('lucid')
  })

  it('strips markdown emphasis and bullet characters', () => {
    const entry = parseCandidate(
      wordJson({
        senses: [{ pos: 'adj', definition: '- **easy** to understand' }],
        examples: [{ text: '**Her** explanation was __lucid__.' }]
      }),
      'lucid'
    )
    if (typeof entry === 'string') throw new Error(entry)
    expect(entry.senses[0].definition).toBe('easy to understand')
    expect(entry.examples[0].text).toBe('Her explanation was lucid.')
  })

  it('deduplicates repeats case-insensitively', () => {
    const entry = parseCandidate(
      wordJson({
        senses: [
          { pos: 'adj', definition: 'easy to understand' },
          { pos: 'adj', definition: 'Easy To Understand' }
        ],
        examples: [{ text: 'It was lucid.' }, { text: 'IT WAS LUCID.' }]
      }),
      'lucid'
    )
    if (typeof entry === 'string') throw new Error(entry)
    expect(entry.senses).toHaveLength(1)
    expect(entry.examples).toHaveLength(1)
  })

  it('caps arrays at their display limits', () => {
    const many = (prefix: string, count: number): unknown[] =>
      Array.from({ length: count }, (_value, index) => `${prefix} ${index}`)
    const entry = parseCandidate(
      wordJson({
        senses: Array.from({ length: 5 }, (_value, index) => ({
          pos: 'adj',
          definition: `definition number ${index}`
        })),
        examples: Array.from({ length: 7 }, (_value, index) => ({ text: `example ${index}` })),
        collocations: many('collocation', 10),
        related: Array.from({ length: 10 }, (_value, index) => ({
          word: `word ${index}`,
          relation: 'near-synonym'
        }))
      }),
      'lucid'
    )
    if (typeof entry === 'string') throw new Error(entry)
    expect(entry.senses).toHaveLength(3)
    expect(entry.examples).toHaveLength(5)
    expect(entry.collocations).toHaveLength(8)
    expect(entry.related).toHaveLength(8)
  })

  it('lifts a flat definition into a sense', () => {
    const entry = parseCandidate(
      JSON.stringify({
        headword: 'lucid',
        part_of_speech: 'adj',
        definition: 'easy to understand',
        examples: ['Her explanation was lucid.']
      }),
      'lucid'
    )
    if (typeof entry === 'string') throw new Error(entry)
    expect(entry.senses).toEqual([
      { pos: 'adj', definition: 'easy to understand', register: null, domain: null }
    ])
    expect(entry.examples[0].text).toBe('Her explanation was lucid.')
  })

  it('treats a string etymology as low confidence', () => {
    const entry = parseCandidate(wordJson({ etymology: 'From Latin lucidus.' }), 'lucid')
    if (typeof entry === 'string') throw new Error(entry)
    expect(entry.etymology).toEqual({ text: 'From Latin lucidus.', confidence: 'low' })
  })

  it('drops an etymology that has no text', () => {
    const entry = parseCandidate(
      wordJson({ etymology: { text: '   ', confidence: 'high' } }),
      'lucid'
    )
    if (typeof entry === 'string') throw new Error(entry)
    expect(entry.etymology).toBeNull()
  })

  it('normalises CEFR casing and rejects an impossible level', () => {
    const lower = parseCandidate(wordJson({ cefr: 'b2' }), 'lucid')
    if (typeof lower === 'string') throw new Error(lower)
    expect(lower.cefr).toBe('B2')

    const bogus = parseCandidate(wordJson({ cefr: 'Z9' }), 'lucid')
    expect(typeof bogus).toBe('string')
    expect(bogus).toContain('cefr')
  })

  it('rejects a word with no senses or no examples', () => {
    const noSenses = parseCandidate(wordJson({ senses: [] }), 'lucid')
    expect(noSenses).toBe('kind is "word" or "phrase" but senses is empty.')

    const noExamples = parseCandidate(wordJson({ examples: [] }), 'lucid')
    expect(noExamples).toBe('kind is "word" or "phrase" but examples is empty.')
  })

  it('treats terminal punctuation as a sentence even when mislabelled', () => {
    const entry = parseCandidate(
      JSON.stringify({
        kind: 'phrase',
        headword: 'Break a leg.',
        senses: [{ pos: 'idiom', definition: 'good luck' }],
        examples: [{ text: '"Break a leg!" she said.' }]
      }),
      'Break a leg.'
    )
    if (typeof entry === 'string') throw new Error(entry)
    expect(entry.kind).toBe('sentence')
    // The explanation is lifted into the sentence block the card renders.
    expect(entry.sentence?.meaning).toBe('good luck')
  })

  it('keeps a sentence entry that has a real breakdown', () => {
    const entry = parseCandidate(
      JSON.stringify({
        kind: 'sentence',
        headword: 'That ship has sailed.',
        sentence: { meaning: 'It is too late.', tone: 'resigned', grammar: ['present perfect'] },
        examples: [{ text: 'We missed the deadline — that ship has sailed.' }]
      }),
      'That ship has sailed.'
    )
    if (typeof entry === 'string') throw new Error(entry)
    expect(entry.kind).toBe('sentence')
    expect(entry.sentence).toMatchObject({
      meaning: 'It is too late.',
      tone: 'resigned',
      grammar: ['present perfect'],
      idioms: []
    })
  })

  it('rejects a sentence with no meaning', () => {
    const result = parseCandidate(
      JSON.stringify({ kind: 'sentence', headword: 'Go.', examples: [] }),
      'Go.'
    )
    expect(result).toBe('kind is "sentence" but sentence.meaning is empty.')
  })
})

describe('parseEntry', () => {
  it('repairs once and returns the fixed answer', async () => {
    const repair = vi.fn(async (_problems: string) => wordJson())
    const entry = await parseEntry('not json', 'lucid', repair)
    expect(repair).toHaveBeenCalledTimes(1)
    expect(repair.mock.calls[0][0]).toBe('the answer was not a JSON object.')
    expect(entry.headword).toBe('lucid')
  })

  it('does not repair a good answer', async () => {
    const repair = vi.fn(async (_problems: string) => wordJson())
    await parseEntry(wordJson(), 'lucid', repair)
    expect(repair).not.toHaveBeenCalled()
  })

  it('throws with the second problem when the repair also fails', async () => {
    const repair = vi.fn(async (_problems: string) => 'still not json')
    await expect(parseEntry('not json', 'lucid', repair)).rejects.toThrow(
      /still was not usable.*Try again/
    )
    expect(repair).toHaveBeenCalledTimes(1)
  })
})

describe('parseExampleCandidate', () => {
  it('accepts a bare array and keeps "why"', () => {
    const examples = parseExampleCandidate(
      JSON.stringify([{ text: 'A fresh one.', why: 'it fits your week' }]),
      []
    )
    expect(examples).toEqual([{ text: 'A fresh one.', why: 'it fits your week', translation: null }])
  })

  it('accepts an object wrapper', () => {
    const examples = parseExampleCandidate(
      JSON.stringify({ examples: [{ text: 'Wrapped.' }] }),
      []
    )
    expect(Array.isArray(examples) && examples[0].text).toBe('Wrapped.')
  })

  it('drops examples already on screen, ignoring case', () => {
    const examples = parseExampleCandidate(
      JSON.stringify([{ text: 'Already shown.' }, { text: 'Brand new.' }]),
      ['  already shown. ']
    )
    expect(Array.isArray(examples) ? examples.map((item) => item.text) : examples).toEqual([
      'Brand new.'
    ])
  })

  it('reports when nothing new came back', () => {
    expect(parseExampleCandidate(JSON.stringify([{ text: 'Same.' }]), ['same.'])).toBe(
      'no new example sentences were returned.'
    )
  })

  it('reports an unparseable answer', () => {
    expect(parseExampleCandidate('nope', [])).toBe('the answer was not valid JSON.')
    expect(parseExampleCandidate(JSON.stringify({ items: [] }), [])).toBe(
      'the answer did not contain an examples array.'
    )
  })
})

describe('parseExamples', () => {
  it('repairs once and returns the fixed list', async () => {
    const repair = vi.fn(async () => JSON.stringify([{ text: 'Repaired.' }]))
    await expect(parseExamples('nope', [], repair)).resolves.toEqual([
      { text: 'Repaired.', why: null, translation: null }
    ])
    expect(repair).toHaveBeenCalledTimes(1)
  })

  it('throws when the repair has nothing new either', async () => {
    const repair = vi.fn(async () => JSON.stringify([{ text: 'Same.' }]))
    await expect(parseExamples(JSON.stringify([{ text: 'Same.' }]), ['Same.'], repair)).rejects.toThrow(
      /Could not write new examples/
    )
  })
})
