import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import {
  SavedEntrySchema,
  type Entry,
  type HistoryItem,
  type Profile,
  type ProfileDraft,
  type SavedEntry,
  type Settings
} from '@shared/types'
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '@shared/defaults'
import { mergeHistory, normaliseHistory, removeHistoryItem } from '@shared/history'
import type { StoredSecret } from './secrets'

interface StoreShape {
  settings: Settings
  profile: Profile
  history: HistoryItem[]
  saved: SavedEntry[]
  secrets: Record<string, StoredSecret>
}

const MAX_HISTORY = 200
const MAX_SAVED = 500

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
  const settings = normaliseSettings(loaded?.settings)
  // Existing installations predate the onboarding flag; do not interrupt them.
  if (loaded?.settings && loaded.settings.onboarded === undefined) {
    settings.onboarded = true
  }
  return {
    settings,
    profile: { ...DEFAULT_PROFILE, ...(loaded?.profile ?? {}) },
    history: normaliseHistory(loaded?.history),
    saved: Array.isArray(loaded?.saved)
      ? loaded.saved.flatMap((item) => {
          const parsed = SavedEntrySchema.safeParse(item)
          return parsed.success ? [parsed.data] : []
        })
      : [],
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
  // History lists entries, not queries. A corrected lookup is stored under its
  // standard form, so “cats and lions” and “cats and dogs” are one row.
  store.history = mergeHistory(item, store.history).slice(0, MAX_HISTORY)
  await flush()
  return store.history
}

export async function clearHistory(): Promise<void> {
  const store = await load()
  store.history = []
  await flush()
}

export async function removeHistory(id: string): Promise<HistoryItem[]> {
  const store = await load()
  store.history = removeHistoryItem(store.history, id)
  await flush()
  return store.history
}

export async function getSaved(): Promise<SavedEntry[]> {
  return (await load()).saved
}

export async function saveEntry(input: string, entry: Entry): Promise<SavedEntry[]> {
  const store = await load()
  const display = input.trim() || entry.headword.trim()
  if (!display) return store.saved
  const id = display.toLowerCase()
  const item: SavedEntry = {
    id,
    input: display,
    entry,
    savedAt: Date.now()
  }
  store.saved = [item, ...store.saved.filter((saved) => saved.id !== id)].slice(0, MAX_SAVED)
  await flush()
  return store.saved
}

export async function removeSaved(id: string): Promise<SavedEntry[]> {
  const store = await load()
  const next = store.saved.filter((item) => item.id !== id)
  if (next.length === store.saved.length) return store.saved
  store.saved = next
  await flush()
  return store.saved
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
