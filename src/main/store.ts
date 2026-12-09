import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import {
  MemoryNoteSchema,
  type HistoryItem,
  type MemoryNote,
  type MemoryNoteStatus,
  type Profile,
  type ProfileDraft,
  type Settings
} from '@shared/types'
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '@shared/defaults'
import type { StoredSecret } from './secrets'

interface StoreShape {
  settings: Settings
  profile: Profile
  history: HistoryItem[]
  memoryNotes: MemoryNote[]
  secrets: Record<string, StoredSecret>
}

const MAX_HISTORY = 200
const MAX_MEMORY_NOTES = 100

let cache: StoreShape | null = null

function filePath(): string {
  return join(app.getPath('userData'), 'ownwords.json')
}

function normaliseSettings(
  loaded: (Partial<Settings> & { baseUrl?: string }) | undefined
): Settings {
  const { baseUrl, ...rest } = loaded ?? {}
  const endpoints = { ...DEFAULT_SETTINGS.endpoints, ...(rest.endpoints ?? {}) }
  if (!rest.endpoints && typeof baseUrl === 'string' && baseUrl.trim()) {
    endpoints.ollama = baseUrl
  }
  const modelByProvider = {
    ...DEFAULT_SETTINGS.modelByProvider,
    ...(rest.modelByProvider ?? {})
  }
  if (!rest.modelByProvider && rest.provider && rest.model) {
    modelByProvider[rest.provider] = rest.model
  }
  return { ...DEFAULT_SETTINGS, ...rest, endpoints, modelByProvider }
}

function normalise(loaded: Partial<StoreShape> | null): StoreShape {
  const memoryNotes = Array.isArray(loaded?.memoryNotes)
    ? loaded.memoryNotes.flatMap((note) => {
        const parsed = MemoryNoteSchema.safeParse(note)
        return parsed.success ? [parsed.data] : []
      })
    : []
  return {
    settings: normaliseSettings(loaded?.settings),
    profile: { ...DEFAULT_PROFILE, ...(loaded?.profile ?? {}) },
    history: Array.isArray(loaded?.history) ? loaded!.history : [],
    memoryNotes,
    secrets:
      loaded?.secrets && typeof loaded.secrets === 'object' && !Array.isArray(loaded.secrets)
        ? loaded.secrets
        : {}
  }
}

async function load(): Promise<StoreShape> {
  if (cache) return cache
  try {
    const raw = await fs.readFile(filePath(), 'utf8')
    cache = normalise(JSON.parse(raw) as Partial<StoreShape>)
  } catch {
    cache = normalise(null)
  }
  return cache
}

async function flush(): Promise<void> {
  if (!cache) return
  const target = filePath()
  const tmp = `${target}.tmp`
  await fs.mkdir(join(target, '..'), { recursive: true })
  await fs.writeFile(tmp, JSON.stringify(cache, null, 2), 'utf8')
  await fs.rename(tmp, target)
}

export async function getSettings(): Promise<Settings> {
  return (await load()).settings
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const store = await load()
  const next: Settings = {
    ...store.settings,
    ...patch,
    endpoints: { ...store.settings.endpoints, ...(patch.endpoints ?? {}) },
    modelByProvider: {
      ...store.settings.modelByProvider,
      ...(patch.modelByProvider ?? {})
    }
  }

  // Switching provider restores that provider's last model unless a model was
  // explicitly supplied in the same update.
  if (
    patch.provider !== undefined &&
    patch.provider !== store.settings.provider &&
    patch.model === undefined
  ) {
    next.model = next.modelByProvider[patch.provider] ?? next.model
  }
  if (patch.model !== undefined) {
    next.modelByProvider = { ...next.modelByProvider, [next.provider]: patch.model }
  }

  // An explicit provider choice ends auto-detection; Preview chosen by hand is deliberate.
  if (patch.provider !== undefined && patch.autoProvider === undefined) {
    next.autoProvider = false
  }
  store.settings = next
  await flush()
  return store.settings
}

export async function getProfile(): Promise<Profile> {
  return (await load()).profile
}

export async function saveProfileDraft(draft: ProfileDraft): Promise<Profile> {
  const store = await load()
  const seen = new Set<string>()
  const interests: Profile['interests'] = []
  for (const interest of draft.interests) {
    const label = interest.label.trim().replace(/\s+/g, ' ')
    if (!label) continue
    const key = label.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    interests.push({ label, weight: Math.min(3, Math.max(1, Math.round(interest.weight))) })
    if (interests.length >= 12) break
  }

  const next = {
    name: draft.name.trim(),
    interests,
    background: draft.background.trim(),
    goals: draft.goals.trim(),
    level: draft.level
  }
  const current = store.profile
  const changed =
    current.name !== next.name ||
    current.background !== next.background ||
    current.goals !== next.goals ||
    current.level !== next.level ||
    JSON.stringify(current.interests) !== JSON.stringify(next.interests)
  if (!changed) return current

  store.profile = { ...current, ...next, version: current.version + 1 }
  await flush()
  return store.profile
}

export async function getHistory(): Promise<HistoryItem[]> {
  return (await load()).history
}

export async function recordHistory(item: HistoryItem): Promise<HistoryItem[]> {
  const store = await load()
  const next = [item, ...store.history.filter((entry) => entry.input !== item.input)]
  store.history = next.slice(0, MAX_HISTORY)
  await flush()
  return store.history
}

export async function clearHistory(): Promise<void> {
  const store = await load()
  store.history = []
  await flush()
}

export async function getMemoryNotes(): Promise<MemoryNote[]> {
  return (await load()).memoryNotes
}

export async function addMemoryNotes(notes: MemoryNote[]): Promise<MemoryNote[]> {
  const store = await load()
  const existing = new Set(store.memoryNotes.map((note) => note.text.trim().toLowerCase()))
  const fresh: MemoryNote[] = []
  for (const note of notes) {
    const text = note.text.trim().slice(0, 160)
    if (!text) continue
    const key = text.toLowerCase()
    if (existing.has(key)) continue
    existing.add(key)
    fresh.push({ ...note, text, sourceInput: note.sourceInput ?? null })
  }
  if (fresh.length === 0) return store.memoryNotes
  store.memoryNotes = [...fresh, ...store.memoryNotes].slice(0, MAX_MEMORY_NOTES)
  await flush()
  return store.memoryNotes
}

export async function setMemoryNoteStatus(
  id: string,
  status: MemoryNoteStatus
): Promise<MemoryNote[]> {
  const store = await load()
  let changed = false
  store.memoryNotes = store.memoryNotes.map((note) => {
    if (note.id !== id || note.status === status) return note
    changed = true
    return { ...note, status, updatedAt: Date.now() }
  })
  if (changed) await flush()
  return store.memoryNotes
}

export async function updateMemoryNoteText(id: string, text: string): Promise<MemoryNote[]> {
  const clean = text.trim().slice(0, 160)
  const store = await load()
  if (!clean) return store.memoryNotes
  let changed = false
  store.memoryNotes = store.memoryNotes.map((note) => {
    if (note.id !== id || note.text === clean) return note
    changed = true
    return { ...note, text: clean, updatedAt: Date.now() }
  })
  if (changed) await flush()
  return store.memoryNotes
}

export async function deleteMemoryNote(id: string): Promise<MemoryNote[]> {
  const store = await load()
  const next = store.memoryNotes.filter((note) => note.id !== id)
  if (next.length === store.memoryNotes.length) return store.memoryNotes
  store.memoryNotes = next
  await flush()
  return store.memoryNotes
}

export async function getSecret(name: string): Promise<StoredSecret | undefined> {
  return (await load()).secrets[name]
}

export async function setSecret(name: string, secret: StoredSecret): Promise<void> {
  const store = await load()
  store.secrets = { ...store.secrets, [name]: secret }
  await flush()
}

export async function deleteSecret(name: string): Promise<void> {
  const store = await load()
  if (!(name in store.secrets)) return
  const next = { ...store.secrets }
  delete next[name]
  store.secrets = next
  await flush()
}
