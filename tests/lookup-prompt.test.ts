import { describe, expect, it } from 'vitest'
import {
  buildExampleMessages,
  buildExampleRepairMessages,
  buildMessages,
  buildRepairMessages
} from '../src/main/lookup/prompt'
import { FULL_ENTRY, PROFILE } from './fixtures'
import type { Profile } from '@shared/types'

const system = (messages: { content: string }[]): string => messages[0].content

const richProfile: Profile = {
  name: 'Someone',
  interests: [
    { label: 'synths', weight: 3 },
    { label: 'jazz', weight: 2 },
    { label: 'chess', weight: 1 }
  ],
  background: 'backend engineer',
  goals: 'read papers without a dictionary',
  level: 'C1',
  version: 4
}

describe('buildMessages', () => {
  it('asks for the fields in the order the card displays them', () => {    const text = system(buildMessages('lucid', PROFILE, []))
    const order = [
      'headword',
      'correction',
      'senses',
      'sentence',
      'nuance',
      'examples',
      'collocations',
      'etymology',
      'related'
      // The colon matters: `"sentence"` also appears in the kind enum above.
    ].map((key) => text.indexOf(`"${key}":`))
    expect(order.every((index) => index > -1)).toBe(true)
    expect([...order].sort((a, b) => a - b)).toEqual(order)
  })

  it('keeps the answer budgets that latency depends on', () => {
    const text = system(buildMessages('lucid', PROFILE, []))
    expect(text).toContain('give 1-2 senses')
    expect(text).toContain('Write exactly 2 examples')
    expect(text).toContain('under 14 words')
    expect(text).toContain('up to 3 collocations and up to 4 related words')
    expect(text).toContain('Short is better')
  })

  it('tells the model to name the standard expression instead of inventing one', () => {
    const text = system(buildMessages('the whole ten yards', PROFILE, []))
    // The check has to come before the rules: a 7B model skips it otherwise.
    expect(text.indexOf('Step one')).toBeGreaterThan(-1)
    expect(text.indexOf('Step one')).toBeLessThan(text.indexOf('Rules:'))
    expect(text).toContain('near-miss')
    expect(text).toContain('“the whole nine yards”')
    expect(text).toContain('Never write a definition for wording that nobody uses')
    expect(text).toContain('"correction" holds only a "note"')
    // The escape hatch that keeps a real dialect, archaic, or variant form intact.
    expect(text).toContain('Correct only when you are sure')
    expect(text).toContain('colour/color')
  })

  it('describes each interest with its weight', () => {
    const text = system(buildMessages('lucid', richProfile, []))
    expect(text).toContain('synths (a core interest)')
    expect(text).toContain('jazz (important)')
    expect(text).toContain('chess (a mild interest)')
    expect(text).toContain('English level: C1')
    expect(text).toContain('Background: backend engineer')
    expect(text).toContain('Goals: read papers without a dictionary')
  })

  it('omits blank profile fields instead of leaving empty labels', () => {
    const text = system(buildMessages('lucid', PROFILE, []))
    expect(text).toContain('Interests: not provided')
    expect(text).not.toContain('Background:')
    expect(text).not.toContain('Goals:')
  })

  it('lists recent lookups, or says there are none', () => {
    expect(system(buildMessages('lucid', PROFILE, ['cat', 'dog']))).toContain(
      'Recent lookups to avoid echoing: cat, dog'
    )
    expect(system(buildMessages('lucid', PROFILE, []))).toContain(
      'Recent lookups to avoid echoing: none'
    )
  })

  it('marks a sentence input as a sentence lookup', () => {
    const messages = buildMessages('Break a leg.', PROFILE, [])
    expect(messages[1].content).toContain('sentence lookup')
    expect(messages[1].content).toContain('Break a leg.')
    expect(system(messages)).toContain('it is always a sentence')
  })

  it('asks about a word in the ordinary way', () => {
    expect(buildMessages('lucid', PROFILE, [])[1].content).toBe(
      'Explain this and give examples: lucid'
    )
  })

  it('adds the regenerate block with the examples to avoid', () => {
    const text = system(buildMessages('lucid', PROFILE, [], ['One already shown.']))
    expect(text).toContain('The reader pressed Regenerate')
    expect(text).toContain('- One already shown.')
  })

  it('sends no regenerate block when nothing is being avoided', () => {
    expect(system(buildMessages('lucid', PROFILE, []))).not.toContain('pressed Regenerate')
  })
})

describe('buildRepairMessages', () => {
  it('appends the bad answer and the reason it failed', () => {
    const original = buildMessages('lucid', PROFILE, [])
    const repaired = buildRepairMessages(original, '{"broken":', 'the answer was not valid JSON.')

    expect(repaired).toHaveLength(original.length + 2)
    expect(repaired[original.length]).toEqual({ role: 'assistant', content: '{"broken":' })
    expect(repaired[original.length + 1].role).toBe('user')
    expect(repaired[original.length + 1].content).toContain('the answer was not valid JSON.')
    expect(repaired[original.length + 1].content).toContain('Return the corrected JSON object only.')
  })
})

describe('buildExampleMessages', () => {
  it('asks for 2-3 examples of a word and quotes its definitions', () => {
    const messages = buildExampleMessages('lucid', FULL_ENTRY, PROFILE, [])
    const text = system(messages)
    expect(text).toContain('Write 2-3 example sentences')
    expect(text).toContain('- headword: lucid')
    expect(text).toContain('adj: easy to understand')
    expect(text).toContain('nuance: Shorter than "clear", less formal.')
    expect(messages[1].content).toContain('Write example sentences for “lucid”.')
  })

  it('asks for 1-2 examples of a sentence and quotes its meaning', () => {
    const sentenceEntry = {
      ...FULL_ENTRY,
      kind: 'sentence' as const,
      headword: 'That ship has sailed.',
      senses: [],
      sentence: { meaning: 'It is too late.', tone: 'resigned', grammar: [], idioms: [] }
    }
    const messages = buildExampleMessages('That ship has sailed.', sentenceEntry, PROFILE, [])
    const text = system(messages)
    expect(text).toContain('Write 1-2 example uses of this sentence')
    expect(text).toContain('meaning: It is too late.')
    expect(text).toContain('tone: resigned')
    expect(messages[1].content).toContain('Write fresh usage examples')
  })

  it('lists the examples to avoid when regenerating', () => {
    const text = system(buildExampleMessages('lucid', FULL_ENTRY, PROFILE, ['Old example.']))
    expect(text).toContain('The reader pressed Regenerate')
    expect(text).toContain('- Old example.')
  })

  it('repairs with the examples shape', () => {
    const original = buildExampleMessages('lucid', FULL_ENTRY, PROFILE, [])
    const repaired = buildExampleRepairMessages(original, 'nope', 'the answer was not valid JSON.')
    expect(repaired.at(-1)?.content).toContain('the answer was not valid JSON.')
    expect(repaired.at(-1)?.content).toContain('{"examples":[{"text": string')
  })
})
