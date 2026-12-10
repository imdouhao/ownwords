import { samePhrase } from './phrase'
import type { EntryKind, HistoryItem } from './types'

const ENTRY_KINDS: EntryKind[] = ['word', 'phrase', 'sentence']

/**
 * Add `item` to the front of history, replacing any row for the same
 * expression. `samePhrase` ignores case, punctuation, and spacing, so the
 * corrected form and the wording that produced it are one row.
 */
export function mergeHistory(item: HistoryItem, history: HistoryItem[]): HistoryItem[] {
  return [item, ...history.filter((entry) => !samePhrase(entry.headword, item.headword))]
}

/**
 * Drop a single row. History rows are identified by `id`, not by wording, so
 * removing “lucid” never touches a different lookup.
 */
export function removeHistoryItem(history: HistoryItem[], id: string): HistoryItem[] {
  return history.filter((entry) => entry.id !== id)
}

/**
 * Read history written by any version of the app. Older builds stored the
 * typed wording next to the corrected headword; that field is dropped, and
 * rows that share a headword collapse onto the newest one.
 */
export function normaliseHistory(loaded: unknown): HistoryItem[] {
  if (!Array.isArray(loaded)) return []
  const history: HistoryItem[] = []
  for (const value of loaded) {
    if (!value || typeof value !== 'object') continue
    const item = value as Record<string, unknown>
    const headword = typeof item.headword === 'string' ? item.headword : ''
    if (!headword.trim()) continue
    if (history.some((entry) => samePhrase(entry.headword, headword))) continue
    history.push({
      id: typeof item.id === 'string' && item.id ? item.id : crypto.randomUUID(),
      kind: ENTRY_KINDS.find((kind) => kind === item.kind) ?? 'word',
      headword,
      viewedAt: typeof item.viewedAt === 'number' ? item.viewedAt : 0
    })
  }
  return history
}
