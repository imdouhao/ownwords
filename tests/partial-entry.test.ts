import { describe, expect, it } from 'vitest'
import { partialEntry } from '@shared/partial-entry'
import { EntrySchema } from '@shared/types'
import { FULL_ENTRY, entryJson } from './fixtures'

const json = entryJson(FULL_ENTRY)

describe('partialEntry', () => {
  it('returns nothing until there is something readable', () => {
    expect(partialEntry('')).toBeNull()
    expect(partialEntry('{"kind":"word"')).toBeNull()
    expect(partialEntry('no json at all')).toBeNull()
  })

  it('shows the headword before any other field', () => {
    const partial = partialEntry('{"kind":"word","headword":"lucid"')
    expect(partial?.headword).toBe('lucid')
    expect(partial?.kind).toBe('word')
    expect(partial?.senses).toEqual([])
    expect(partial?.examples).toEqual([])
    expect(partial?.sentence).toBeNull()
  })

  it('falls back to the query when the model omits the headword', () => {
    const partial = partialEntry(
      '{"kind":"sentence","sentence":{"meaning":"It is too late to change it."',
      'That ship has sailed.'
    )
    expect(partial?.headword).toBe('That ship has sailed.')
    expect(partial?.kind).toBe('sentence')
    expect(partial?.sentence?.meaning).toBe('It is too late to change it.')
  })

  it('ignores a value still being written', () => {
    const partial = partialEntry('{"headword":"lucid","ipa":"/ˈluː')
    expect(partial?.headword).toBe('lucid')
    expect(partial?.ipa).toBeNull()
  })

  it('keeps escaped quotes and their punctuation', () => {
    const partial = partialEntry(json)
    expect(partial?.nuance).toBe('Shorter than "clear", less formal.')
    expect(partial?.etymology?.text).toBe('From Latin lucidus, "bright".')
  })

  it('is not fooled by a quoted field name inside a definition', () => {
    // Regression: matching `"examples"` without requiring the colon meant a
    // definition quoting the word could be read as the examples field.
    const raw =
      '{"headword":"examples","senses":[{"pos":"noun","definition":"The word \\"examples\\" is plural."}]}'
    const partial = partialEntry(raw)
    expect(partial?.headword).toBe('examples')
    expect(partial?.senses[0].definition).toBe('The word "examples" is plural.')
    expect(partial?.examples).toEqual([])
  })

  it('does not break on braces inside a definition', () => {
    const raw =
      '{"headword":"brace","senses":[{"pos":"noun","definition":"Use {curly} braces here"}],"examples":[{"text":"He used a {brace} in the log."}]}'
    const partial = partialEntry(raw)
    expect(partial?.senses).toHaveLength(1)
    expect(partial?.examples).toHaveLength(1)
    expect(partial?.examples[0].text).toBe('He used a {brace} in the log.')
  })

  it('withholds collocations until the array closes', () => {
    const open = json.slice(0, json.indexOf('"collocations"') + 30)
    expect(partialEntry(open)?.collocations).toEqual([])
    expect(partialEntry(json)?.collocations).toEqual(FULL_ENTRY.collocations)
  })

  it('requires both etymology fields before showing the section', () => {
    const half =
      '{"headword":"lucid","etymology":{"text":"From Latin lucidus."}}'
    expect(partialEntry(half)?.etymology).toBeNull()

    const whole =
      '{"headword":"lucid","etymology":{"text":"From Latin lucidus.","confidence":"medium"}}'
    expect(partialEntry(whole)?.etymology).toEqual({
      text: 'From Latin lucidus.',
      confidence: 'medium'
    })
  })

  it('only reads grammar and idioms once their arrays close', () => {
    const raw =
      '{"headword":"go","kind":"sentence","sentence":{"meaning":"Leave now.","tone":"blunt","grammar":["imperative"],"idioms":["go away'
    const partial = partialEntry(raw)
    expect(partial?.sentence?.grammar).toEqual(['imperative'])
    expect(partial?.sentence?.idioms).toEqual([])
  })

  it('never throws on any prefix and never loses what it already had', () => {
    let lastSenses = 0
    let lastExamples = 0
    let seenHeadword = false

    for (let end = 0; end <= json.length; end += 3) {
      const partial = partialEntry(json.slice(0, end))
      if (!partial) {
        expect(seenHeadword).toBe(false)
        continue
      }
      seenHeadword = true
      expect(partial.headword).toBe('lucid')
      expect(partial.senses.length).toBeGreaterThanOrEqual(lastSenses)
      expect(partial.examples.length).toBeGreaterThanOrEqual(lastExamples)
      lastSenses = partial.senses.length
      lastExamples = partial.examples.length
    }

    expect(seenHeadword).toBe(true)
  })

  it('agrees with the finished entry once everything has arrived', () => {
    expect(partialEntry(json)).toEqual(EntrySchema.parse(FULL_ENTRY))
  })

  it('shows the correction note before the rest of the answer lands', () => {
    const partial = partialEntry(
      '{"kind":"phrase","headword":"the whole nine yards","correction":{"note":"The idiom uses “nine”, not “ten”."},"ipa":"/ðə',
      'the whole ten yards'
    )

    expect(partial?.correction).toEqual({
      input: 'the whole ten yards',
      note: 'The idiom uses “nine”, not “ten”.'
    })
  })

  it('never announces a correction for the reader’s own wording', () => {
    const partial = partialEntry(
      '{"kind":"word","headword":"lucid","correction":{"note":"Nothing changed."}',
      'Lucid'
    )
    expect(partial?.correction).toBeUndefined()
  })

  it('treats a null correction as absent rather than borrowing the next object', () => {
    const partial = partialEntry(
      '{"kind":"word","headword":"lucid","correction":null,"senses":[{"pos":"adj","definition":"clear"}]}',
      'lucid'
    )
    expect(partial?.correction).toBeUndefined()
    expect(partial?.senses[0]?.definition).toBe('clear')
  })

  it('has no correction key when the model corrected nothing', () => {
    // The partial must stay deeply equal to a finished entry, which carries
    // correction: null, so an absent note must not invent the field.
    expect(partialEntry(json)).not.toHaveProperty('correction')
  })
})
