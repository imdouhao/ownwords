import { randomUUID } from 'node:crypto'
import type { LookupOptions } from '@shared/api'
import { EntrySchema, type Entry, type HistoryItem, type Profile, type Settings } from '@shared/types'
import { mockLookup } from '../mock'
import { createProvider, type ExplanationProvider } from '../providers'
import { openSecret } from '../secrets'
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

function cacheKeyFor(settings: Settings, profile: Profile, input: string): string {
  return [
    settings.provider,
    settings.model,
    profile.version,
    profile.level,
    input.toLowerCase()
  ].join('|')
}

function remember(key: string, entry: Entry): void {
  cache.set(key, entry)
  if (cache.size > MAX_CACHE) {
    const oldest = cache.keys().next().value
    if (oldest) cache.delete(oldest)
  }
}

async function providerFor(settings: Settings) {
  const apiKey =
    settings.provider === 'openai'
      ? await openSecret(await store.getSecret('openai'))
      : undefined
  return createProvider(settings, apiKey)
}

async function generateExamples(
  input: string,
  entry: Entry,
  profile: Profile,
  provider: ExplanationProvider,
  avoidExamples: string[]
): Promise<Entry['examples']> {
  const messages = buildExampleMessages(input, entry, profile, avoidExamples)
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

  const [settings, profile, history] = await Promise.all([
    store.getSettings(),
    store.getProfile(),
    store.getHistory()
  ])

  const provider = await providerFor(settings)
  const key = cacheKeyFor(settings, profile, input)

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
      const messages = buildMessages(input, profile, recent, avoidExamples)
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
    const examples = await generateExamples(input, entry, profile, provider, [])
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

  const [settings, profile] = await Promise.all([store.getSettings(), store.getProfile()])
  const provider = await providerFor(settings)

  let examples: Entry['examples']
  if (!provider) {
    await wait(280 + Math.random() * 200)
    examples = mockLookup(input, avoidExamples).examples
  } else {
    examples = await generateExamples(input, entry, profile, provider, avoidExamples)
  }

  if (examples.length === 0) return entry

  const updated: Entry = { ...entry, examples: examples.slice(0, 4) }
  remember(cacheKeyFor(settings, profile, input), updated)
  return updated
}
