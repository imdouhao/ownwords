import { randomUUID } from 'node:crypto'
import type { LookupOptions } from '@shared/api'
import { EntrySchema, type Entry, type HistoryItem, type MemoryNote, type Profile, type Settings } from '@shared/types'
import { mockLookup } from '../mock'
import { resolveProvider } from '../providers/resolve'
import type { ExplanationProvider } from '../providers'
import * as store from '../store'
import { parseEntry, parseExamples } from './parse'
import {
  buildExampleMessages,
  buildExampleRepairMessages,
  buildMessages,
  buildRepairMessages
} from './prompt'

const cache = new Map<string, Entry>()
const MAX_CACHE = 60
const MAX_AVOIDED_EXAMPLES = 8

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

function cleanAvoidedExamples(value: string[] | undefined): string[] {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => (typeof item === 'string' ? item.trim().slice(0, 400) : ''))
    .filter((item) => item.length > 0)
    .slice(0, MAX_AVOIDED_EXAMPLES)
}

function cacheKeyFor(
  settings: Settings,
  profile: Profile,
  input: string,
  approvedNotes: string[]
): string {
  return [
    settings.provider,
    settings.model,
    profile.version,
    profile.level,
    approvedNotes.join('\n'),
    input.toLowerCase()
  ].join('|')
}

function approvedNoteTexts(notes: MemoryNote[]): string[] {
  return notes
    .filter((note) => note.status === 'approved')
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 8)
    .map((note) => note.text)
}

function remember(key: string, entry: Entry): void {
  cache.set(key, entry)
  if (cache.size > MAX_CACHE) {
    const oldest = cache.keys().next().value
    if (oldest) cache.delete(oldest)
  }
}

async function generateExamples(
  input: string,
  entry: Entry,
  profile: Profile,
  provider: ExplanationProvider,
  avoidExamples: string[],
  approvedNotes: string[]
): Promise<Entry['examples']> {
  const messages = buildExampleMessages(input, entry, profile, avoidExamples, approvedNotes)
  const completion = { temperature: 0.85 }
  const raw = await provider.complete(messages, completion)
  return parseExamples(raw, avoidExamples, (problems) =>
    provider.complete(buildExampleRepairMessages(messages, raw, problems), completion)
  )
}

export async function runLookup(rawInput: string, options: LookupOptions = {}): Promise<Entry> {
  const input = String(rawInput ?? '').trim().slice(0, 500)
  if (!input) throw new Error('Type a word, phrase, or sentence first.')

  const force = options.force === true
  const avoidExamples = cleanAvoidedExamples(options.avoidExamples)

  const [settings, profile, history, memoryNotes] = await Promise.all([
    store.getSettings(),
    store.getProfile(),
    store.getHistory(),
    store.getMemoryNotes()
  ])

  const approvedNotes = approvedNoteTexts(memoryNotes)
  const provider = await resolveProvider(settings)
  const key = cacheKeyFor(settings, profile, input, approvedNotes)

  let entry = force ? undefined : cache.get(key)

  if (!entry) {
    if (!provider) {
      await wait(280 + Math.random() * 200)
      entry = mockLookup(input, avoidExamples)
    } else {
      const recent = history
        .map((item) => item.headword)
        .filter((headword) => headword.toLowerCase() !== input.toLowerCase())
        .slice(0, 5)
      const messages = buildMessages(input, profile, recent, avoidExamples, approvedNotes)
      const completion = {
        temperature: avoidExamples.length > 0 ? 0.85 : 0.4
      }
      const raw = await provider.complete(messages, completion)
      entry = await parseEntry(raw, input, (problems) =>
        provider.complete(buildRepairMessages(messages, raw, problems), completion)
      )
    }

    remember(key, entry)
  }

  // Sentences occasionally come back without their usage examples. Fill them
  // with a focused second request so every sentence card has an example block.
  if (provider && entry.kind === 'sentence' && entry.examples.length === 0) {
    const examples = await generateExamples(input, entry, profile, provider, [], approvedNotes)
    if (examples.length > 0) {
      entry = { ...entry, examples }
      remember(key, entry)
    }
  }

  const item: HistoryItem = {
    id: randomUUID(),
    input,
    kind: entry.kind,
    headword: entry.headword,
    viewedAt: Date.now()
  }
  await store.recordHistory(item)

  return entry
}

/**
 * Refresh only the example sentences. Every other field comes from the entry
 * already on screen, so a regenerated card never changes its definition.
 */
export async function regenerateExamples(rawInput: string, current: Entry): Promise<Entry> {
  const parsed = EntrySchema.safeParse(current)
  if (!parsed.success) {
    throw new Error('The current entry could not be refreshed. Run the lookup again.')
  }
  const entry = parsed.data
  if (entry.kind === 'sentence' && !entry.sentence) return entry

  const input = String(rawInput ?? '').trim().slice(0, 500) || entry.headword
  const avoidExamples = entry.examples.map((example) => example.text).slice(0, MAX_AVOIDED_EXAMPLES)

  const [settings, profile, memoryNotes] = await Promise.all([
    store.getSettings(),
    store.getProfile(),
    store.getMemoryNotes()
  ])
  const approvedNotes = approvedNoteTexts(memoryNotes)
  const provider = await resolveProvider(settings)

  let examples: Entry['examples']
  if (!provider) {
    await wait(280 + Math.random() * 200)
    examples = mockLookup(input, avoidExamples).examples
  } else {
    examples = await generateExamples(input, entry, profile, provider, avoidExamples, approvedNotes)
  }

  if (examples.length === 0) return entry

  const updated: Entry = { ...entry, examples: examples.slice(0, 4) }
  remember(cacheKeyFor(settings, profile, input, approvedNotes), updated)
  return updated
}
