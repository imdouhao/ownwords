import { randomUUID } from 'node:crypto'
import type { LookupOptions } from '@shared/api'
import { EntrySchema, type Entry, type HistoryItem, type Profile, type Settings } from '@shared/types'
import * as lookupCache from '../lookup-cache'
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

const MAX_AVOIDED_EXAMPLES = 8
/** Minimum gap between streamed progress events, in ms. */
const PROGRESS_INTERVAL = 140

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
    input.trim().toLowerCase()
  ].join('|')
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

export async function runLookup(
  rawInput: string,
  options: LookupOptions = {},
  onProgress?: (partial: string) => void
): Promise<Entry> {
  const input = String(rawInput ?? '').trim().slice(0, 500)
  if (!input) throw new Error('Type a word, phrase, or sentence first.')

  const force = options.force === true
  const avoidExamples = cleanAvoidedExamples(options.avoidExamples)

  const [settings, profile, history] = await Promise.all([
    store.getSettings(),
    store.getProfile(),
    store.getHistory()
  ])

  const provider = await resolveProvider(settings)
  const key = cacheKeyFor(settings, profile, input)

  await lookupCache.load()
  lookupCache.dropOlderProfileVersions(profile.version)
  let entry = force ? undefined : lookupCache.get(key)
  // Mock answers are generated locally and must never be kept: the next launch
  // may have a real provider configured, and a stub entry would shadow it.
  const persist = provider !== null
  let generated = false

  if (!entry) {
    generated = true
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
      // Streaming turns the wait into a filling card: the headword and first
      // sense are on screen after a second or two, not after the whole entry.
      // Progress is throttled because every event costs a JSON walk and a
      // React render in the renderer.
      let buffer = ''
      let lastSent = 0
      const raw =
        onProgress && provider.stream
          ? await provider.stream(
              messages,
              (delta) => {
                buffer += delta
                const now = Date.now()
                if (now - lastSent < PROGRESS_INTERVAL) return
                lastSent = now
                onProgress(buffer)
              },
              completion
            )
          : await provider.complete(messages, completion)
      entry = await parseEntry(raw, input, (problems) =>
        provider.complete(buildRepairMessages(messages, raw, problems), completion)
      )
    }

    lookupCache.set(key, entry, persist)
  }

  // Sentences occasionally come back without their usage examples. Fill them
  // with a focused second request so every sentence card has an example block.
  // Only right after generating: asking again on every view of a cached
  // sentence would spend a request each time and never converge.
  if (generated && provider && entry.kind === 'sentence' && entry.examples.length === 0) {
    const examples = await generateExamples(input, entry, profile, provider, [])
    if (examples.length > 0) {
      entry = { ...entry, examples }
      lookupCache.set(key, entry, persist)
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
  const provider = await resolveProvider(settings)

  let examples: Entry['examples']
  if (!provider) {
    await wait(280 + Math.random() * 200)
    examples = mockLookup(input, avoidExamples).examples
  } else {
    examples = await generateExamples(input, entry, profile, provider, avoidExamples)
  }

  if (examples.length === 0) return entry

  const updated: Entry = { ...entry, examples: examples.slice(0, 4) }
  lookupCache.set(cacheKeyFor(settings, profile, input), updated, provider !== null)
  return updated
}
