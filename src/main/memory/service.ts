import { randomUUID } from 'node:crypto'
import type { MemoryNote } from '@shared/types'
import { resolveProvider } from '../providers/resolve'
import * as store from '../store'
import { buildMemoryMessages, buildMemoryRepairMessages } from './prompt'

/** Returns a cleaned list of note texts, or a description of what was wrong. */
function parseProposals(raw: string): string[] | string {
  let value: unknown
  try {
    value = JSON.parse(raw.trim())
  } catch {
    const objectStart = raw.indexOf('{')
    const objectEnd = raw.lastIndexOf('}')
    const arrayStart = raw.indexOf('[')
    const arrayEnd = raw.lastIndexOf(']')
    try {
      if (arrayStart !== -1 && (objectStart === -1 || arrayStart < objectStart)) {
        value = JSON.parse(raw.slice(arrayStart, arrayEnd + 1))
      } else if (objectStart !== -1 && objectEnd > objectStart) {
        value = JSON.parse(raw.slice(objectStart, objectEnd + 1))
      } else {
        return 'the answer was not JSON.'
      }
    } catch {
      return 'the answer was not valid JSON.'
    }
  }

  let list: unknown
  if (Array.isArray(value)) {
    list = value
  } else if (value && typeof value === 'object' && Array.isArray((value as { notes?: unknown }).notes)) {
    list = (value as { notes: unknown[] }).notes
  } else {
    return 'the answer did not contain a notes array.'
  }

  const texts: string[] = []
  const seen = new Set<string>()
  for (const item of list as unknown[]) {
    const text =
      typeof item === 'string'
        ? item
        : item && typeof item === 'object' && typeof (item as { text?: unknown }).text === 'string'
          ? (item as { text: string }).text
          : ''
    const cleaned = text.trim().replace(/\s+/g, ' ')
    if (!cleaned || cleaned.length > 160) continue
    const key = cleaned.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    texts.push(cleaned)
    if (texts.length >= 3) break
  }
  return texts
}

export async function suggestMemoryNotes(): Promise<MemoryNote[]> {
  const [settings, profile, history, existing] = await Promise.all([
    store.getSettings(),
    store.getProfile(),
    store.getHistory(),
    store.getMemoryNotes()
  ])

  const provider = await resolveProvider(settings)
  if (!provider) {
    throw new Error('Connect a model in Settings to get memory suggestions.')
  }

  const recent = history.slice(0, 8).map((item) => item.input)
  const messages = buildMemoryMessages(profile, recent, existing)
  const completion = { temperature: 0.5 }

  const raw = await provider.complete(messages, completion)
  let proposals = parseProposals(raw)
  if (typeof proposals === 'string') {
    const repaired = await provider.complete(
      buildMemoryRepairMessages(messages, raw, proposals),
      completion
    )
    proposals = parseProposals(repaired)
  }
  if (typeof proposals === 'string') {
    throw new Error('Could not suggest notes right now. Try again.')
  }
  if (proposals.length === 0) return existing

  const known = new Set(existing.map((note) => note.text.trim().toLowerCase()))
  const fresh = proposals.filter((text) => !known.has(text.toLowerCase()))
  if (fresh.length === 0) return existing

  const now = Date.now()
  const sourceInput = recent.slice(0, 3).join(', ').slice(0, 200) || null
  const notes: MemoryNote[] = fresh.map((text) => ({
    id: randomUUID(),
    text,
    source: 'suggested',
    sourceInput,
    status: 'proposed',
    createdAt: now,
    updatedAt: now
  }))
  return store.addMemoryNotes(notes)
}