import { env, KokoroTTS } from 'kokoro-js'

const MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX'
const AUDIO_CACHE = 'ownwords-audio-v1'
const AUDIO_INDEX_KEY = 'ownwords-audio-index-v1'
const READY_FLAG = 'ownwords-voice-ready'
const MAX_CACHE_BYTES = 500 * 1024 * 1024

// The bundled onnxruntime-web loads its WASM glue at runtime. Host the
// matching build locally so playback never needs the network after setup.
env.wasmPaths = new URL('ort/', document.baseURI).href

export type TtsDevice = 'wasm' | 'webgpu'
type KokoroVoice = keyof KokoroTTS['voices']

export interface TtsProgress {
  file: string
  percent: number
}

export interface SynthesisOptions {
  voice: string
  speed: number
  onProgress?: (progress: TtsProgress) => void
}

interface CacheEntry {
  key: string
  bytes: number
  at: number
}

let instance: Promise<KokoroTTS> | null = null
let activeDevice: TtsDevice | null = null
let modelLoaded = false

export function isModelLoaded(): boolean {
  return modelLoaded
}

export function getActiveDevice(): TtsDevice | null {
  return activeDevice
}

export function hasPreparedVoice(): boolean {
  try {
    return localStorage.getItem(READY_FLAG) === '1'
  } catch {
    return false
  }
}

export function markVoicePrepared(): void {
  try {
    localStorage.setItem(READY_FLAG, '1')
  } catch {
    // Storage can be unavailable; not fatal.
  }
}

export function clearVoicePrepared(): void {
  try {
    localStorage.removeItem(READY_FLAG)
  } catch {
    // Ignore.
  }
}

async function pickDevice(): Promise<TtsDevice> {
  try {
    const gpu = (navigator as unknown as {
      gpu?: { requestAdapter: () => Promise<unknown> }
    }).gpu
    if (!gpu) return 'wasm'

    const adapter = (await gpu.requestAdapter()) as {
      info?: { vendor?: string; architecture?: string; description?: string }
      isFallbackAdapter?: boolean
    } | null
    if (!adapter) return 'wasm'

    const info = adapter.info
    const vendor = (info?.vendor ?? '').toLowerCase()
    const architecture = (info?.architecture ?? '').toLowerCase()
    const description = (info?.description ?? '').toLowerCase()
    const software =
      vendor === 'google' ||
      architecture.includes('swiftshader') ||
      description.includes('swiftshader') ||
      description.includes('software')
    if (software || adapter.isFallbackAdapter) return 'wasm'
    return 'webgpu'
  } catch {
    // No usable hardware adapter.
  }
  return 'wasm'
}

function progressReporter(onProgress?: (progress: TtsProgress) => void) {
  let lastFile = ''
  let lastPercent = -10
  return (progress: { status?: string; file?: string; progress?: number }): void => {
    if (!onProgress) return
    const file = progress.file ?? ''
    if (progress.status === 'progress' && typeof progress.progress === 'number') {
      const percent = Math.max(0, Math.min(100, Math.round(progress.progress)))
      if (percent >= lastPercent + 2 || file !== lastFile) {
        lastFile = file
        lastPercent = percent
        onProgress({ file, percent })
      }
    } else if (progress.status === 'done' && file) {
      onProgress({ file, percent: 100 })
    }
  }
}

export async function ensureTts(
  onProgress?: (progress: TtsProgress) => void
): Promise<KokoroTTS> {
  if (instance) return instance

  instance = (async () => {
    const preferred = await pickDevice()
    const load = async (device: TtsDevice): Promise<KokoroTTS> => {
      activeDevice = device
      return KokoroTTS.from_pretrained(MODEL_ID, {
        dtype: device === 'webgpu' ? 'fp32' : 'q8',
        device,
        progress_callback: progressReporter(onProgress)
      })
    }

    try {
      const tts = await load(preferred)
      modelLoaded = true
      markVoicePrepared()
      return tts
    } catch (error) {
      if (preferred === 'webgpu') {
        const tts = await load('wasm')
        modelLoaded = true
        markVoicePrepared()
        return tts
      }
      throw error
    }
  })().catch((error) => {
    instance = null
    modelLoaded = false
    activeDevice = null
    throw error
  })

  return instance
}

function hashText(text: string): string {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return `${(hash >>> 0).toString(36)}-${text.length.toString(36)}`
}

function audioKey(text: string, voice: string, speed: number): string {
  // Cache Storage rejects file:// request keys, so use a synthetic https URL.
  return `https://ownwords.local/tts/${hashText(`${voice}|${speed.toFixed(2)}|${text}`)}`
}

function readIndex(): CacheEntry[] {
  try {
    const raw = localStorage.getItem(AUDIO_INDEX_KEY)
    const parsed = raw ? (JSON.parse(raw) as CacheEntry[]) : []
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item?.key === 'string') : []
  } catch {
    return []
  }
}

function writeIndex(entries: CacheEntry[]): void {
  try {
    localStorage.setItem(AUDIO_INDEX_KEY, JSON.stringify(entries))
  } catch {
    // Cache still works without the index; pruning just stops.
  }
}

async function pruneCache(cache: Cache, entries: CacheEntry[]): Promise<CacheEntry[]> {
  let total = entries.reduce((sum, entry) => sum + entry.bytes, 0)
  if (total <= MAX_CACHE_BYTES) return entries
  const sorted = [...entries].sort((a, b) => a.at - b.at)
  while (total > MAX_CACHE_BYTES && sorted.length > 1) {
    const oldest = sorted.shift()
    if (!oldest) break
    await cache.delete(oldest.key)
    total -= oldest.bytes
  }
  return sorted
}

async function readCachedAudio(key: string): Promise<Blob | null> {
  try {
    const cache = await caches.open(AUDIO_CACHE)
    const hit = await cache.match(key)
    return hit ? await hit.blob() : null
  } catch {
    return null
  }
}

async function writeCachedAudio(key: string, blob: Blob): Promise<void> {
  try {
    const cache = await caches.open(AUDIO_CACHE)
    await cache.put(key, new Response(blob, { headers: { 'content-type': 'audio/wav' } }))
    const entries = readIndex().filter((entry) => entry.key !== key)
    entries.push({ key, bytes: blob.size, at: Date.now() })
    writeIndex(await pruneCache(cache, entries))
  } catch {
    // Caching is best-effort; audio still plays.
  }
}

export async function synthesize(
  text: string,
  { voice, speed, onProgress }: SynthesisOptions
): Promise<Blob> {
  const key = audioKey(text, voice, speed)
  const cached = await readCachedAudio(key)
  if (cached) return cached

  const tts = await ensureTts(onProgress)
  const audio = await tts.generate(text, { voice: voice as KokoroVoice, speed })
  const blob = audio.toBlob()
  await writeCachedAudio(key, blob)
  return blob
}

/**
 * The index is written alongside the cache and pruned with it, so it is the
 * cheapest honest answer to "how much have I got stored".
 */
export function audioCacheStats(): { clips: number; bytes: number } {
  const entries = readIndex()
  return {
    clips: entries.length,
    bytes: entries.reduce((sum, entry) => sum + (Number.isFinite(entry.bytes) ? entry.bytes : 0), 0)
  }
}

/** Drops spoken audio only. The downloaded voice model stays, so nothing re-downloads. */
export async function clearAudioCache(): Promise<void> {
  try {
    await caches.delete(AUDIO_CACHE)
  } catch {
    // No Cache Storage in this context; nothing to delete.
  }
  try {
    localStorage.removeItem(AUDIO_INDEX_KEY)
  } catch {
    // Index removal is best-effort, like the rest of the cache.
  }
}