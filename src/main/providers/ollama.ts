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

interface ChatStreamChunk {
  message?: { content?: string }
  error?: string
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

/**
 * One request body for `/api/chat`. Passing `null` leaves `think` out, which
 * is the fallback for Ollama builds that predate the field and reject it with
 * a 400.
 */
export function ollamaChatBody(
  model: string,
  messages: ChatMessage[],
  stream: boolean,
  temperature = 0.4,
  think: boolean | null = false
): Record<string, unknown> {
  return {
    model,
    messages,
    stream,
    format: 'json',
    keep_alive: KEEP_ALIVE,
    ...(think === null ? {} : { think }),
    // 4096 is ample: the prompt plus a full entry stays under ~1500
    // tokens. 8192 made small models spill layers onto the CPU, which
    // cost far more than the headroom was worth.
    options: { temperature, num_ctx: 4096, num_predict: 900 }
  }
}

/**
 * Load the model into memory before the first lookup needs it. A cold load is
 * several seconds on most machines and lands entirely on the reader's first
 * word; paying it in the background while the window paints hides it.
 * Best effort: an unreachable Ollama or a missing model is not an error here.
 */
export async function warmOllamaModel(baseUrlInput: string, modelInput: string): Promise<void> {
  const baseUrl = (baseUrlInput || 'http://localhost:11434').replace(/\/+$/, '')
  const model = normaliseOllamaModel(modelInput || 'qwen3:8b')
  const load = (think: boolean | null): Promise<Response> =>
    fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: '',
        stream: false,
        keep_alive: KEEP_ALIVE,
        ...(think === null ? {} : { think }),
        options: { num_predict: 1 }
      }),
      signal: AbortSignal.timeout(120_000)
    })
  try {
    const response = await load(false)
    if (response.status === 400) {
      await response.text().catch(() => '')
      await load(null)
    }
  } catch {
    // Warming is an optimisation; never surface a failure.
  }
}

export function createOllamaProvider(baseUrlInput: string, modelInput: string): ExplanationProvider {
  const baseUrl = (baseUrlInput || 'http://localhost:11434').replace(/\/+$/, '')
  const model = modelInput || 'qwen3:8b'

  async function openChat(
    messages: ChatMessage[],
    options: CompletionOptions | undefined,
    stream: boolean
  ): Promise<Response> {
    // Qwen 3 and other hybrid models reason by default since Ollama 0.12.5,
    // and `/no_think` in the prompt is ignored there. Left alone, a lookup
    // spends its 900-token budget — and the reader's patience — on a
    // reasoning trace before the JSON starts. Ask for no thinking, then
    // retry once without the field: Ollama builds that predate it answer 400.
    const bodies = [
      ollamaChatBody(model, messages, stream, options?.temperature, false),
      ollamaChatBody(model, messages, stream, options?.temperature, null)
    ]

    let response: Response | null = null
    for (const [index, requestBody] of bodies.entries()) {
      try {
        response = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT)
        })
      } catch (error) {
        throw new ProviderError(describeFetchFailure(error, baseUrl))
      }
      if (response.status !== 400 || index === bodies.length - 1) break
      await response.text().catch(() => '')
    }

    if (!response) throw new ProviderError('Ollama did not return a response.')
    if (!response.ok) {
      throw new ProviderError(`Ollama returned ${response.status}: ${await readErrorBody(response)}`)
    }
    return response
  }

  return {
    id: 'ollama',
    model,

    async complete(messages: ChatMessage[], options?: CompletionOptions): Promise<string> {
      const response = await openChat(messages, options, false)
      const payload = (await response.json().catch(() => null)) as ChatResponse | null
      const content = payload?.message?.content
      if (!content) throw new ProviderError('Ollama returned an empty answer.')
      return content
    },

    async stream(
      messages: ChatMessage[],
      onDelta: (delta: string) => void,
      options?: CompletionOptions
    ): Promise<string> {
      const response = await openChat(messages, options, true)
      if (!response.body) throw new ProviderError('Ollama returned an empty answer.')

      const decoder = new TextDecoder()
      let content = ''
      for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        // Ollama streams newline-delimited JSON objects, not SSE frames.
        for (const line of decoder.decode(chunk, { stream: true }).split('\n')) {
          const trimmed = line.trim()
          if (!trimmed) continue
          let payload: ChatStreamChunk
          try {
            payload = JSON.parse(trimmed) as ChatStreamChunk
          } catch {
            continue
          }
          if (payload.error) throw new ProviderError(`Ollama: ${payload.error}`)
          const delta = payload.message?.content
          if (!delta) continue
          content += delta
          onDelta(delta)
        }
      }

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
