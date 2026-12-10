import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeEntry } from './fixtures'

const { state } = vi.hoisted(() => ({ state: { dir: '' } }))
vi.mock('electron', () => ({ app: { getPath: () => state.dir } }))

const CACHE_FILE = 'lookup-cache.json'

/** A module instance that has never read the disk: a fresh app launch. */
async function launch() {
  vi.resetModules()
  return import('../src/main/lookup-cache')
}

const cachePath = (): string => join(state.dir, CACHE_FILE)

function writeCacheFile(value: unknown): void {
  writeFileSync(cachePath(), JSON.stringify(value), 'utf8')
}

beforeEach(() => {
  state.dir = mkdtempSync(join(tmpdir(), 'ownwords-cache-'))
})

afterEach(() => {
  rmSync(state.dir, { recursive: true, force: true })
})

describe('lookup cache', () => {
  it('finds nothing for a key it has never seen', async () => {
    const cache = await launch()
    await cache.load()
    expect(cache.get('nope')).toBeUndefined()
  })

  it('serves an answer written by a previous launch', async () => {
    const entry = makeEntry('lucid')

    const first = await launch()
    first.set('ollama|qwen2.5:7b|1|B2|lucid', entry)
    await first.flush()

    const second = await launch()
    await second.load()
    expect(second.get('ollama|qwen2.5:7b|1|B2|lucid')).toEqual(entry)
  })

  it('keeps an entry in memory when asked not to persist it', async () => {
    const first = await launch()
    first.set('mock||1|B2|lucid', makeEntry('lucid'), false)
    expect(first.get('mock||1|B2|lucid')?.headword).toBe('lucid')
    await first.flush()

    const second = await launch()
    await second.load()
    expect(second.get('mock||1|B2|lucid')).toBeUndefined()
  })

  it('writes to its own file, never into the main store', async () => {
    const cache = await launch()
    cache.set('k', makeEntry('lucid'))
    await cache.flush()

    expect(existsSync(cachePath())).toBe(true)
    expect(existsSync(join(state.dir, 'ownwords.json'))).toBe(false)
    // Keep in step with FORMAT_VERSION in lookup-cache.ts.
    expect(JSON.parse(readFileSync(cachePath(), 'utf8')).version).toBe(2)
  })

  it('caps itself and evicts the oldest entries first', async () => {
    const cache = await launch()
    for (let index = 0; index < 305; index += 1) {
      // Memory-only inserts keep the test fast; one real write follows.
      cache.set(`k${index}`, makeEntry(`word ${index}`), false)
    }
    expect(cache.get('k0')).toBeUndefined()
    expect(cache.get('k4')).toBeUndefined()
    expect(cache.get('k5')?.headword).toBe('word 5')

    cache.set('k304', makeEntry('word 304'))
    await cache.flush()

    const reloaded = await launch()
    await reloaded.load()
    expect(reloaded.get('k0')).toBeUndefined()
    expect(reloaded.get('k304')?.headword).toBe('word 304')
    expect(reloaded.get('k5')?.headword).toBe('word 5')
  })

  it('drops answers written for an older profile version', async () => {
    const entry = makeEntry('lucid')
    const cache = await launch()
    cache.set('ollama|7b|1|B2|lucid', entry, false)
    cache.set('ollama|7b|3|B2|lucid', entry, false)
    cache.set('ollama|7b|4|B2|lucid', entry, false)

    cache.dropOlderProfileVersions(3)

    expect(cache.get('ollama|7b|1|B2|lucid')).toBeUndefined()
    expect(cache.get('ollama|7b|3|B2|lucid')).toBeDefined()
    expect(cache.get('ollama|7b|4|B2|lucid')).toBeDefined()

    await cache.flush()
    const reloaded = await launch()
    await reloaded.load()
    expect(reloaded.get('ollama|7b|1|B2|lucid')).toBeUndefined()
  })

  it('survives a corrupt file and rewrites it', async () => {
    writeFileSync(cachePath(), '{"version":1,"entries":[{', 'utf8')

    const cache = await launch()
    await cache.load()
    expect(cache.get('anything')).toBeUndefined()

    cache.set('k', makeEntry('lucid'))
    await cache.flush()

    const written = JSON.parse(readFileSync(cachePath(), 'utf8'))
    expect(written.entries).toHaveLength(1)
    expect(written.entries[0].key).toBe('k')
  })

  it('ignores a cache written by a different format version', async () => {
    writeCacheFile({ version: 99, entries: [{ key: 'k', at: 1, entry: makeEntry('lucid') }] })

    const cache = await launch()
    await cache.load()
    expect(cache.get('k')).toBeUndefined()
  })

  it('drops entries that no longer satisfy the schema', async () => {
    writeCacheFile({
      version: 2,
      entries: [
        { key: 'good', at: 2, entry: makeEntry('lucid') },
        { key: 'stale', at: 1, entry: { kind: 'word' } }
      ]
    })

    const cache = await launch()
    await cache.load()
    expect(cache.get('stale')).toBeUndefined()
    expect(cache.get('good')?.headword).toBe('lucid')
  })

  it('loads only once, however many lookups ask for it', async () => {
    const cache = await launch()
    const entry = makeEntry('lucid')
    cache.set('k', entry)
    await cache.flush()

    // A second load must not discard entries already added in this process.
    cache.set('later', makeEntry('later'))
    await cache.load()
    expect(cache.get('later')?.headword).toBe('later')
    expect(cache.get('k')?.headword).toBe('lucid')
  })

  it('clears both memory and disk', async () => {
    const cache = await launch()
    cache.set('k', makeEntry('lucid'))
    await cache.flush()

    cache.clear()
    await cache.flush()

    expect(cache.get('k')).toBeUndefined()
    expect(JSON.parse(readFileSync(cachePath(), 'utf8')).entries).toEqual([])
  })

  it('reports what is stored, and reports zero when there is no file yet', async () => {
    const cache = await launch()
    await cache.load()
    // Before anything is written the file does not exist; the card must not
    // claim a cache it cannot see.
    expect(await cache.stats()).toEqual({ entries: 0, bytes: 0 })

    cache.set('k', makeEntry('lucid'))
    await cache.flush()

    const stats = await cache.stats()
    expect(stats.entries).toBe(1)
    expect(stats.bytes).toBeGreaterThan(0)
    expect(stats.bytes).toBe(readFileSync(cachePath(), 'utf8').length)
  })

  it('reports disk rather than the session cache, so Preview shows nothing to reclaim', async () => {
    const cache = await launch()
    await cache.load()
    // What the mock provider does: useful in memory, never written.
    cache.set('k', makeEntry('lucid'), false)

    expect(cache.get('k')?.headword).toBe('lucid')
    expect(await cache.stats()).toEqual({ entries: 0, bytes: 0 })
  })
})
