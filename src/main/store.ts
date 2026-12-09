import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import {
  type HistoryItem,
  type Profile,
  type Settings
} from '@shared/types'
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '@shared/defaults'

interface StoreShape {
  settings: Settings
  profile: Profile
  history: HistoryItem[]
}

const MAX_HISTORY = 200

let cache: StoreShape | null = null

function filePath(): string {
  return join(app.getPath('userData'), 'ownwords.json')
}

function normalise(loaded: Partial<StoreShape> | null): StoreShape {
  return {
    settings: { ...DEFAULT_SETTINGS, ...(loaded?.settings ?? {}) },
    profile: { ...DEFAULT_PROFILE, ...(loaded?.profile ?? {}) },
    history: Array.isArray(loaded?.history) ? loaded!.history : []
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
  store.settings = { ...store.settings, ...patch }
  await flush()
  return store.settings
}

export async function getProfile(): Promise<Profile> {
  return (await load()).profile
}

export async function saveProfile(patch: Partial<Profile>): Promise<Profile> {
  const store = await load()
  store.profile = { ...store.profile, ...patch }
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
