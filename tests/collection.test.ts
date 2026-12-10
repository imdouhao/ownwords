import { describe, expect, it } from 'vitest'
import type { Entry, HistoryItem, SavedEntry } from '@shared/types'
import {
  EMPTY_FILTER,
  filterHistory,
  filterSaved,
  isFilterActive,
  matchesQuery
} from '@shared/collection'
import { countLabel, formatBytes } from '@shared/format'
import { FULL_ENTRY, makeEntry } from './fixtures'

function saved(id: string, input: string, entry: Entry, savedAt = 1): SavedEntry {
  return { id, input, entry, savedAt }
}

function history(id: string, input: string, headword: string): HistoryItem {
  return { id, input, headword, kind: 'word', viewedAt: 1 }
}

const LUCID = saved('s1', 'lucid', FULL_ENTRY, 3)
const DAMPEN = saved('s2', 'dampen', makeEntry('dampen'), 2)
const SHIP = saved('s3', 'That ship has sailed.', {
  ...makeEntry('That ship has sailed.'),
  kind: 'sentence',
  sentence: {
    meaning: 'The chance has passed; it is too late now.',
    tone: 'resigned',
    grammar: [],
    idioms: []
  }
} satisfies Entry, 1)

const COLLECTION = [LUCID, DAMPEN, SHIP]

describe('matchesQuery', () => {
  it('matches everything when the query is blank', () => {
    expect(matchesQuery('anything at all', '')).toBe(true)
    expect(matchesQuery('anything at all', '   ')).toBe(true)
  })

  it('ignores case and matches partial words, so typing narrows while you go', () => {
    expect(matchesQuery('a lucid explanation', 'LUCI')).toBe(true)
    expect(matchesQuery('a lucid explanation', 'expla')).toBe(true)
  })

  it('requires every token to appear, so extra words narrow the list', () => {
    expect(matchesQuery('a lucid explanation', 'lucid explanation')).toBe(true)
    expect(matchesQuery('a lucid explanation', 'lucid tax')).toBe(false)
  })

  it('treats the query literally rather than as a pattern', () => {
    expect(matchesQuery('a lucid explanation', '.*')).toBe(false)
  })
})

describe('filterSaved', () => {
  it('returns the original list untouched when no filter is set', () => {
    expect(filterSaved(COLLECTION, EMPTY_FILTER)).toBe(COLLECTION)
  })

  it('finds an entry by its headword', () => {
    const found = filterSaved(COLLECTION, { query: 'damp', kind: 'all' })
    expect(found.map((item) => item.entry.headword)).toEqual(['dampen'])
  })

  it('finds an entry by a word inside its definition', () => {
    const found = filterSaved(COLLECTION, { query: 'thinking clearly', kind: 'all' })
    expect(found.map((item) => item.id)).toEqual(['s1'])
  })

  it('finds an entry by a collocation, nuance, or sentence meaning', () => {
    expect(filterSaved(COLLECTION, { query: 'dreaming', kind: 'all' })).toHaveLength(1)
    expect(filterSaved(COLLECTION, { query: 'less formal', kind: 'all' })).toHaveLength(1)
    expect(filterSaved(COLLECTION, { query: 'too late', kind: 'all' })).toHaveLength(1)
  })

  it('filters by kind without touching the text query', () => {
    expect(filterSaved(COLLECTION, { query: '', kind: 'sentence' }).map((i) => i.id)).toEqual(['s3'])
    expect(filterSaved(COLLECTION, { query: '', kind: 'word' }).map((i) => i.id)).toEqual([
      's1',
      's2'
    ])
  })

  it('combines kind and query as an intersection', () => {
    expect(filterSaved(COLLECTION, { query: 'lucid', kind: 'sentence' })).toEqual([])
  })

  it('can find an entry by the phrase the reader typed, not just the headword', () => {
    const renamed = saved('s4', 'attenuated vaccine', makeEntry('attenuate'))
    expect(filterSaved([renamed], { query: 'vaccine', kind: 'all' })).toHaveLength(1)
  })
})

describe('filterHistory', () => {
  const items = [
    history('h1', 'serendipity', 'serendipity'),
    history('h2', 'That ship has sailed.', 'That ship has sailed.')
  ]

  it('searches what was typed as well as what came back', () => {
    expect(filterHistory(items, { query: 'serend', kind: 'all' })).toHaveLength(1)
    expect(filterHistory(items, { query: 'sailed', kind: 'all' })).toHaveLength(1)
  })

  it('returns nothing rather than everything when the query matches nothing', () => {
    expect(filterHistory(items, { query: 'zzz', kind: 'all' })).toEqual([])
  })
})

describe('isFilterActive', () => {
  it('ignores a query that is only whitespace', () => {
    expect(isFilterActive(EMPTY_FILTER)).toBe(false)
    expect(isFilterActive({ query: '  ', kind: 'all' })).toBe(false)
    expect(isFilterActive({ query: '', kind: 'phrase' })).toBe(true)
    expect(isFilterActive({ query: 'x', kind: 'all' })).toBe(true)
  })
})

describe('formatBytes', () => {
  it('reports zero for an empty or nonsensical count', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(Number.NaN)).toBe('0 B')
    expect(formatBytes(-5)).toBe('0 B')
  })

  it('uses bytes under a kilobyte', () => {
    expect(formatBytes(999)).toBe('999 B')
  })

  it('keeps one decimal for small units and drops it for large ones', () => {
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(1024 * 1024 * 1.4)).toBe('1.4 MB')
    expect(formatBytes(1024 * 1024 * 42)).toBe('42 MB')
    expect(formatBytes(1024 * 1024 * 1024 * 3)).toBe('3.0 GB')
  })
})

describe('countLabel', () => {
  it('pluralises', () => {
    expect(countLabel(1, 'lookup')).toBe('1 lookup')
    expect(countLabel(0, 'lookup')).toBe('0 lookups')
    expect(countLabel(2, 'clip')).toBe('2 clips')
  })
})
