import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { EntrySchema, type Entry } from '@shared/types'

/**
 * Lookups are expensive (seconds of local inference), so answers are kept
 * across restarts instead of only for the life of the process. The key is the
 * same one the lookup service uses: provider, model, profile version, level,
 * and the normalised input. Anything personalised therefore invalidates on its
 * own — a cached entry is never served for a model or profile it was not
 * written for.
 *
 * Kept in its own file rather than in `ownwords.json` so a damaged cache can
 * never take settings, history, or saved words down with it.
 */

const CACHE_FILE = 'lookup-cache.json'
/**
 * Bumped when the instructions change what a correct answer looks like, so the
 * app does not keep serving answers written to the old rules.
 *
 * 2: the prompt learned about corrections. Answers generated before it defined
 *    a mangled phrase (“the whole ten yards”) as if it were real English.
 */
const FORMAT_VERSION = 2
/** ~1 KB per entry, so this stays well under a megabyte on disk. */
const MAX_ENTRIES = 300

interface CachedEntry {
  key: string
  at: number
  entry: Entry
}

interface CacheFile {
  version: number
  entries: CachedEntry[]
}

const entries = new Map<string, CachedEntry>()
let loaded: Promise<void> | null = null
/** Serialised so two lookups finishing together cannot interleave writes. */
let writeChain: Promise<void> = Promise.resolve()

function filePath(): string {
  return join(app.getPath('userData'), CACHE_FILE)
}

function readFromDisk(): Promise<CachedEntry[]> {
  return fs
    .readFile(filePath(), 'utf8')
    .then((raw) => {
      const parsed = JSON.parse(raw) as Partial<CacheFile>
      if (parsed.version !== FORMAT_VERSION || !Array.isArray(parsed.entries)) return []
      const valid: CachedEntry[] = []
      for (const item of parsed.entries) {
        if (!item || typeof item.key !== 'string' || typeof item.at !== 'number') continue
        const entry = EntrySchema.safeParse(item.entry)
        // A cache written by an older release can miss fields; drop it instead
        // of failing the lookup that reads it.
        if (entry.success) valid.push({ key: item.key, at: item.at, entry: entry.data })
      }
      return valid
    })
    .catch(() => [])
}

/** Read the cache once per process. A missing or corrupt file is not an error. */
export async function load(): Promise<void> {
  if (!loaded) {
    loaded = readFromDisk().then((rows) => {
      // Oldest first, so the map's insertion order doubles as LRU order.
      for (const row of rows.sort((a, b) => a.at - b.at)) {
        entries.set(row.key, row)
      }
      prune()
    })
  }
  await loaded
}

export function get(key: string): Entry | undefined {
  const hit = entries.get(key)
  if (!hit) return undefined
  // Re-inserting moves the key to the end of the map, keeping recency order.
  entries.delete(key)
  entries.set(key, { ...hit, at: Date.now() })
  return hit.entry
}

export function set(key: string, entry: Entry, persist = true): void {
  entries.delete(key)
  entries.set(key, { key, at: Date.now(), entry })
  prune()
  if (persist) void write()
}

export function clear(): void {
  entries.clear()
  void write()
}

/**
 * What is on disk right now, for the Settings card. It reads the file rather
 * than counting the in-memory map, because the two disagree: Preview answers
 * are cached for the session but never written, and a count that cannot be
 * reclaimed is the wrong number for a card offering to clear something.
 */
export async function stats(): Promise<{ entries: number; bytes: number }> {
  try {
    const raw = await fs.readFile(filePath(), 'utf8')
    const parsed = JSON.parse(raw) as Partial<CacheFile>
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries.length : 0,
      bytes: Buffer.byteLength(raw, 'utf8')
    }
  } catch {
    // No cache file yet, or it is mid-rename.
    return { entries: 0, bytes: 0 }
  }
}

/**
 * Answers written for an older profile version can never be served again — the
 * version only increases — so drop them instead of letting them hold slots
 * until LRU eviction pushes them out.
 */
export function dropOlderProfileVersions(current: number): void {
  let removed = 0
  for (const key of [...entries.keys()]) {
    // key = provider | model | profileVersion | level | input
    const version = Number(key.split('|')[2])
    if (Number.isFinite(version) && version < current) {
      entries.delete(key)
      removed += 1
    }
  }
  if (removed > 0) void write()
}

function prune(): void {
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value
    if (oldest === undefined) return
    entries.delete(oldest)
  }
}

function write(): Promise<void> {
  const payload = JSON.stringify({
    version: FORMAT_VERSION,
    entries: [...entries.values()]
  } satisfies CacheFile)
  const target = filePath()
  writeChain = writeChain
    .then(async () => {
      const tmp = `${target}.tmp`
      await fs.writeFile(tmp, payload, 'utf8')
      await fs.rename(tmp, target)
    })
    .catch(() => {
      // A cache that cannot be written is a missed optimisation, never a
      // failed lookup. Keep the in-memory copy and try again on the next one.
    })
  return writeChain
}

/** Let a pending write finish before the process exits. */
export async function flush(): Promise<void> {
  await writeChain
}
