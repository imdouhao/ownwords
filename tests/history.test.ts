import { describe, expect, it } from 'vitest'
import { mergeHistory, normaliseHistory, removeHistoryItem } from '@shared/history'
import type { HistoryItem } from '@shared/types'

function item(headword: string, id = headword, extra: Partial<HistoryItem> = {}): HistoryItem {
  return { id, headword, kind: 'word', viewedAt: 1, ...extra }
}

describe('mergeHistory', () => {
  it('keeps one row for a corrected lookup and the correct wording itself', () => {
    const history = [item('the whole nine yards', 'old')]
    const next = mergeHistory(item('the whole nine yards', 'new'), history)
    expect(next.map((entry) => entry.id)).toEqual(['new'])
  })

  it('collapses two different misspellings that corrected to the same headword', () => {
    // Both lookups stored the corrected form, so the second replaces the first.
    const first = mergeHistory(item('lucid', 'a'), [])
    const second = mergeHistory(item('lucid', 'b'), first)
    expect(second).toHaveLength(1)
    expect(second[0].id).toBe('b')
  })

  it('ignores case, punctuation, and spacing when matching a row', () => {
    const next = mergeHistory(item('That ship has sailed.', 'new'), [
      item('that ship has sailed', 'old')
    ])
    expect(next.map((entry) => entry.id)).toEqual(['new'])
  })

  it('leaves other rows in place, newest first', () => {
    const next = mergeHistory(item('lucid', 'new'), [item('dampen', 'b'), item('lucid', 'a')])
    expect(next.map((entry) => entry.id)).toEqual(['new', 'b'])
  })
})

describe('removeHistoryItem', () => {
  it('removes only the row with that id', () => {
    const history = [item('vivid', 'a'), item('lucid', 'b')]
    expect(removeHistoryItem(history, 'a').map((entry) => entry.id)).toEqual(['b'])
  })

  it('leaves the list untouched for an unknown id', () => {
    const history = [item('lucid', 'a')]
    expect(removeHistoryItem(history, 'nope')).toEqual(history)
  })
})

describe('normaliseHistory', () => {
  it('drops the typed wording older builds stored next to the headword', () => {
    const [entry] = normaliseHistory([
      { id: 'h1', input: 'the whole ten yards', headword: 'the whole nine yards', kind: 'phrase', viewedAt: 5 }
    ])
    expect(entry).toEqual({
      id: 'h1',
      kind: 'phrase',
      headword: 'the whole nine yards',
      viewedAt: 5
    })
    expect('input' in entry).toBe(false)
  })

  it('collapses rows that share a headword, keeping the newest', () => {
    const history = normaliseHistory([
      { id: 'new', input: 'cats and lions', headword: 'cats and dogs', kind: 'phrase', viewedAt: 9 },
      { id: 'old', input: 'cat and dog', headword: 'Cats and dogs.', kind: 'phrase', viewedAt: 2 },
      { id: 'other', input: 'lucid', headword: 'lucid', kind: 'word', viewedAt: 1 }
    ])
    expect(history.map((entry) => entry.id)).toEqual(['new', 'other'])
  })

  it('discards entries without a headword and fills missing fields', () => {
    const history = normaliseHistory([
      { id: 'x', input: 'typo', kind: 'phrase' },
      { headword: 'lucid', kind: 'nonsense' }
    ])
    expect(history).toHaveLength(1)
    expect(history[0].headword).toBe('lucid')
    expect(history[0].kind).toBe('word')
    expect(history[0].viewedAt).toBe(0)
    expect(history[0].id).toBeTruthy()
  })

  it('treats a missing or broken history as empty', () => {
    expect(normaliseHistory(undefined)).toEqual([])
    expect(normaliseHistory('nope')).toEqual([])
    expect(normaliseHistory([null, 3, 'x'])).toEqual([])
  })
})
