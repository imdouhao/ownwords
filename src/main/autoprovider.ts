import * as store from './store'
import { openSecret } from './secrets'
import { warmOllamaModel } from './providers/ollama'

const PROBE_TIMEOUT = 2500

async function probeJson(
  url: string,
  headers?: Record<string, string>
): Promise<unknown | null> {
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(PROBE_TIMEOUT) })
    if (!response.ok) return null
    return await response.json().catch(() => null)
  } catch {
    return null
  }
}

/**
 * On an unconfigured install, prefer a reachable real provider over Preview.
 * Preview remains the safety net when nothing answers; we retry on next launch.
 * A provider the user picks by hand sets autoProvider=false and is never overridden.
 */
export async function autoConfigureProvider(): Promise<void> {
  const settings = await store.getSettings()
  if (!settings.autoProvider) return

  const ollamaBase = (settings.endpoints.ollama || 'http://localhost:11434').replace(/\/+$/, '')
  const tags = (await probeJson(`${ollamaBase}/api/tags`)) as {
    models?: { name?: string }[]
  } | null
  const models = (tags?.models ?? []).map((item) => item.name ?? '').filter(Boolean)
  if (models.length > 0) {
    const model = models.includes(settings.model) ? settings.model : models[0]
    await store.saveSettings({ provider: 'ollama', model, autoProvider: false })
    return
  }

  const key = await openSecret(await store.getSecret('openai'))
  if (key) {
    const openaiBase = (settings.endpoints.openai || 'https://api.openai.com/v1').replace(/\/+$/, '')
    const list = (await probeJson(`${openaiBase}/models`, {
      authorization: `Bearer ${key}`
    })) as { data?: unknown[] } | null
    if (list && Array.isArray(list.data)) {
      await store.saveSettings({ provider: 'openai', autoProvider: false })
      return
    }
  }
}

/**
 * Preload the configured Ollama model so the first lookup of the session does
 * not pay the cold-load cost. Fire-and-forget: no window blocks on it.
 */
export async function warmConfiguredProvider(): Promise<void> {
  try {
    const settings = await store.getSettings()
    if (settings.provider !== 'ollama') return
    await warmOllamaModel(settings.endpoints.ollama, settings.model)
  } catch {
    // Nothing to do: lookup will report a real failure if one exists.
  }
}