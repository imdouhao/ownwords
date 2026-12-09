import { randomUUID } from 'node:crypto'
import type { LookupOptions } from '@shared/api'
import type { Entry, HistoryItem } from '@shared/types'
import { mockLookup } from '../mock'
import { createProvider } from '../providers'
import { openSecret } from '../secrets'
import * as store from '../store'
import { parseEntry } from './parse'
import { buildMessages, buildRepairMessages } from './prompt'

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

  const apiKey =
    settings.provider === 'openai'
      ? await openSecret(await store.getSecret('openai'))
      : undefined
  const cacheKey = [
    settings.provider,
    settings.model,
    profile.version,
    profile.level,
    input.toLowerCase()
  ].join('|')

  let entry = force ? undefined : cache.get(cacheKey)

  if (!entry) {
    const provider = createProvider(settings, apiKey)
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

    cache.set(cacheKey, entry)
    if (cache.size > MAX_CACHE) {
      const oldest = cache.keys().next().value
      if (oldest) cache.delete(oldest)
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
