import type { ChatMessage } from '../lookup/prompt'
import {
  ProviderError,
  describeFetchFailure,
  readErrorBody,
  type CompletionOptions,
  type ExplanationProvider,
  type ProviderTestResult
} from './types'

const REQUEST_TIMEOUT = 180_000
const TEST_TIMEOUT = 8_000

interface TagsResponse {
  models?: { name?: string; model?: string }[]
}

interface ChatResponse {
  message?: { content?: string }
}

interface RunningModels {
  models?: { name?: string; model?: string }[]
}

interface InstalledModels {
  models?: { name?: string; model?: string }[]
}

const KEEP_ALIVE = '30m'

export function normaliseOllamaModel(name: string): string {
  return name.includes(':') ? name : `${name}:latest`
}

async function isInstalled(baseUrl: string, model: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(2500) })
    if (!response.ok) return false
    const body = (await response.json().catch(() => null)) as InstalledModels | null
    const target = normaliseOllamaModel(model)
    return (body?.models ?? []).some(
      (item) => normaliseOllamaModel(item.name ?? item.model ?? '') === target
    )
  } catch {
    return false
  }
}

/**
 * Unload every running model except `keepModel` (or all when it is empty).
 * Ollama happily keeps several models resident; with a small GPU the next one
 * then spills onto CPU, which is far slower. Best-effort only.
 */
export async function unloadOllamaModels(baseUrlInput: string, keepModel: string): Promise<void> {
  const baseUrl = (baseUrlInput || 'http://localhost:11434').replace(/\/+$/, '')
  const keep = keepModel ? normaliseOllamaModel(keepModel) : ''
  try {
    // Do not evict a working model for a tag the user is still typing.
    if (keep && !(await isInstalled(baseUrl, keepModel))) return

    const response = await fetch(`${baseUrl}/api/ps`, { signal: AbortSignal.timeout(2500) })
    if (!response.ok) return
    const body = (await response.json().catch(() => null)) as RunningModels | null
    const running = (body?.models ?? [])
      .map((item) => item.name ?? item.model ?? '')
      .filter(Boolean)
    await Promise.all(
      running
        .filter((name) => normaliseOllamaModel(name) !== keep)
        .map(async (name) => {
          try {
            await fetch(`${baseUrl}/api/generate`, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ model: name, prompt: '', stream: false, keep_alive: 0 }),
              signal: AbortSignal.timeout(2500)
            })
          } catch {
            // Best effort.
          }
        })
    )
  } catch {
    // Ollama may be stopped or too old for /api/ps; nothing to do.
  }
}

export function createOllamaProvider(baseUrlInput: string, modelInput: string): ExplanationProvider {
  const baseUrl = (baseUrlInput || 'http://localhost:11434').replace(/\/+$/, '')
  const model = modelInput || 'qwen2.5:7b'

  return {
    id: 'ollama',
    model,

    async complete(messages: ChatMessage[], options?: CompletionOptions): Promise<string> {
      const temperature = options?.temperature ?? 0.4
      let response: Response
      try {
        response = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            model,
            messages,
            stream: false,
            format: 'json',
            keep_alive: KEEP_ALIVE,
            options: { temperature, num_ctx: 8192, num_predict: 1400 }
          }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT)
        })
      } catch (error) {
        throw new ProviderError(describeFetchFailure(error, baseUrl))
      }

      if (!response.ok) {
        throw new ProviderError(`Ollama returned ${response.status}: ${await readErrorBody(response)}`)
      }

      const body = (await response.json().catch(() => null)) as ChatResponse | null
      const content = body?.message?.content
      if (!content) throw new ProviderError('Ollama returned an empty answer.')
      return content
    },

    async test(): Promise<ProviderTestResult> {
      try {
        const response = await fetch(`${baseUrl}/api/tags`, {
          signal: AbortSignal.timeout(TEST_TIMEOUT)
        })
        if (!response.ok) {
          return {
            ok: false,
            message: `Ollama answered ${response.status}: ${await readErrorBody(response)}`
          }
        }
        const body = (await response.json().catch(() => null)) as TagsResponse | null
        const models = (body?.models ?? [])
          .map((item) => item.name ?? item.model ?? '')
          .filter(Boolean)
        const known = models.includes(model) || models.some((name) => name.startsWith(`${model}:`))
        return {
          ok: true,
          models,
          message: known
            ? `Connected. ${model} is ready to answer.`
            : `Connected, but ${model} is not installed. Run: ollama pull ${model}`
        }
      } catch (error) {
        return { ok: false, message: describeFetchFailure(error, baseUrl) }
      }
    }
  }
}
