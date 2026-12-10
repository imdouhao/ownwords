import { describe, expect, it } from 'vitest'
import { formatAnki, formatCsv } from '../src/main/export-format'
import { EXPORT_FORMATS, isExportFormat } from '../src/shared/api'
import type { Entry, SavedEntry } from '../src/shared/types'
import { FULL_ENTRY } from './fixtures'

const saved = (entry: Partial<Entry> = {}, savedAt = Date.UTC(2026, 11, 10)): SavedEntry => ({
  id: 'saved-1',
  input: 'lucid',
  entry: { ...FULL_ENTRY, ...entry } as Entry,
  savedAt
})

const lines = (text: string): string[] => text.replace(/^\ufeff/, '').trimEnd().split('\n')

describe('formatCsv', () => {
  it('starts with a byte-order mark so Excel reads the IPA correctly', () => {
    expect(formatCsv([saved()]).startsWith('\ufeff')).toBe(true)
  })

  it('writes a header followed by exactly one line per entry', () => {
    const rows = lines(formatCsv([saved(), saved({ headword: 'attenuate' })]))

    expect(rows).toHaveLength(3)
    expect(rows[0]).toContain('headword,kind,ipa')
    expect(rows[1]?.startsWith('lucid,word,/ˈluː.sɪd/')).toBe(true)
    expect(rows[2]?.startsWith('attenuate,word')).toBe(true)
  })

  it('keeps a record on one line even when a definition contains a newline', () => {
    // The whole file once collapsed into a single line because the flattening
    // ran after the rows were joined. This is the guard for that.
    const entry = {
      senses: [{ pos: 'adj', definition: 'easy\nto understand', register: null, domain: null }]
    }
    const rows = lines(formatCsv([saved(entry)]))

    expect(rows).toHaveLength(2)
    expect(rows[1]).toContain('easy to understand')
    expect(rows[1]).not.toContain('\n')
  })

  it('quotes fields containing a comma', () => {
    const entry = { nuance: 'Fine in speech, stiff in writing.' }
    expect(formatCsv([saved(entry)])).toContain('"Fine in speech, stiff in writing."')
  })

  it('doubles quotes inside a quoted field', () => {
    const entry = { nuance: 'Shorter than "clear".' }
    expect(formatCsv([saved(entry)])).toContain('"Shorter than ""clear""."')
  })

  it('joins repeated values with a separator instead of repeating columns', () => {
    const row = lines(formatCsv([saved()]))[1] ?? ''

    expect(row).toContain('adj: easy to understand | adj: thinking clearly')
    expect(row).toContain('a lucid explanation | lucid dreaming')
    expect(row).toContain('clear (near-synonym) | vague (opposite)')
  })

  it('leaves sentence columns empty for a word', () => {
    const row = lines(formatCsv([saved()]))[1] ?? ''
    // meaning,tone,grammar,idioms are four adjacent empty fields.
    expect(row).toContain(',,,,2026-12-10')
  })

  it('writes the saved date, not the export date', () => {
    expect(formatCsv([saved({}, Date.UTC(2025, 0, 2))])).toContain('2025-01-02')
  })
})

describe('formatAnki', () => {
  it('writes three fields per entry and no header row', () => {
    const rows = lines(formatAnki([saved(), saved({ headword: 'attenuate' })]))

    expect(rows).toHaveLength(2)
    // A header would be imported as a note, so the first row is already a card.
    expect(rows[0]?.startsWith('<b>lucid</b>')).toBe(true)
  })

  it('puts the headword and pronunciation on the front', () => {
    expect(formatAnki([saved()])).toContain('<b>lucid</b><br><i>/ˈluː.sɪd/</i>')
  })

  it('escapes markup in model output rather than letting it render', () => {
    const text = formatAnki([saved({ headword: '<script>x</script>' })])

    expect(text).toContain('&lt;script&gt;x&lt;/script&gt;')
    expect(text).not.toContain('<script>')
  })

  it('tags by kind and level so a deck can be filtered', () => {
    expect(formatAnki([saved()])).toMatch(/ownwords ownwords::word cefr::b2\s*$/)
  })

  it('leaves the level tag out when the entry has none', () => {
    expect(formatAnki([saved({ cefr: null })])).toMatch(/ownwords ownwords::word\s*$/)
  })

  it('carries the back over from every section that exists', () => {
    const back = formatAnki([saved()])

    expect(back).toContain('<li><i>adj</i> easy to understand</li>')
    expect(back).toContain('Her lucid explanation of the tax code saved the meeting.')
    expect(back).toContain('<b>Collocations:</b> a lucid explanation, lucid dreaming')
    expect(back).toContain('<b>Etymology</b> (high)')
  })

  it('uses the plain-language meaning for a sentence entry', () => {
    const sentence: Partial<Entry> = {
      kind: 'sentence',
      headword: 'It never rains but it pours.',
      senses: [],
      sentence: {
        meaning: 'One bad thing tends to follow another.',
        tone: 'resigned',
        grammar: ['present simple in both clauses'],
        idioms: ['it never rains but it pours']
      }
    }
    const text = formatAnki([saved(sentence)])

    expect(text).toContain('One bad thing tends to follow another.')
    expect(text).toContain('present simple in both clauses')
    expect(text).toContain('ownwords::sentence')
  })

  it('writes nothing but a newline for an empty collection', () => {
    expect(formatAnki([])).toBe('\n')
    expect(formatCsv([])).toBe('\ufeffheadword,kind,ipa,syllables,cefr,senses,nuance,examples,collocations,etymology,related,meaning,tone,grammar,idioms,saved\n')
  })
})

describe('isExportFormat', () => {
  it('accepts every format the UI offers', () => {
    // The main process used to reject anything past markdown/json, so the CSV
    // and Anki buttons failed with "Unknown export format."
    for (const format of EXPORT_FORMATS) {
      expect(isExportFormat(format)).toBe(true)
    }
    expect([...EXPORT_FORMATS]).toEqual(['markdown', 'json', 'csv', 'anki'])
  })

  it('rejects anything coming over IPC that is not a known format', () => {
    for (const bad of ['', 'xlsx', 'Markdown', null, undefined, 0, {}, ['csv']]) {
      expect(isExportFormat(bad)).toBe(false)
    }
  })
})
