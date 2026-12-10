import type { Entry, EntryKind, HistoryItem, SavedEntry } from './types'

/**
 * Filtering for the two lists a reader accumulates. It lives in `shared/` as
 * plain functions so the behaviour that matters — what a search actually
 * matches — is testable without a window, and so both views filter the same
 * way instead of drifting apart.
 */

export const COLLECTION_FILTERS = ['all', 'word', 'phrase', 'sentence'] as const
export type CollectionFilterKind = (typeof COLLECTION_FILTERS)[number]

export interface CollectionFilter {
  /** What the reader typed; matched token by token, case-insensitively. */
  query: string
  /** Show one entry kind only; `all` means no restriction. */
  kind: CollectionFilterKind
}

export const EMPTY_FILTER: CollectionFilter = { query: '', kind: 'all' }

export function isFilterActive(filter: CollectionFilter): boolean {
  return filter.query.trim().length > 0 || filter.kind !== 'all'
}

/**
 * Every whitespace-separated token has to appear somewhere in the record, so
 * "lucid dream" narrows instead of widening. Substring matching keeps partial
 * words working while typing, which is the whole point of a filter box.
 */
export function matchesQuery(haystack: string, query: string): boolean {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true
  const hay = haystack.toLowerCase()
  return tokens.every((token) => hay.includes(token))
}

/**
 * Saved entries are snapshots, so the definition, nuance, and collocations are
 * all searchable — looking for "audio" should find the word whose sense is
 * about audio, not only one spelled that way.
 */
export function savedSearchText(item: SavedEntry): string {
  const entry: Entry = item.entry
  return [
    entry.headword,
    item.input,
    ...entry.senses.map((sense) => sense.definition),
    entry.nuance ?? '',
    entry.sentence?.meaning ?? '',
    ...entry.collocations,
    ...entry.related.map((related) => related.word)
  ].join('\n')
}

/**
 * History stores only what was typed and what came back, so its search is
 * limited to those two fields. Pretending otherwise would mean either
 * persisting full entries twice or a search that silently misses things.
 */
export function historySearchText(item: HistoryItem): string {
  return `${item.headword}\n${item.input}`
}

function keep(kind: EntryKind, text: string, filter: CollectionFilter): boolean {
  if (filter.kind !== 'all' && kind !== filter.kind) return false
  return matchesQuery(text, filter.query)
}

export function filterSaved(items: SavedEntry[], filter: CollectionFilter): SavedEntry[] {
  if (!isFilterActive(filter)) return items
  return items.filter((item) => keep(item.entry.kind, savedSearchText(item), filter))
}

export function filterHistory(items: HistoryItem[], filter: CollectionFilter): HistoryItem[] {
  if (!isFilterActive(filter)) return items
  return items.filter((item) => keep(item.kind, historySearchText(item), filter))
}
