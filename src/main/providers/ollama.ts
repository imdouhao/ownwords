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
 * Load the model into memory before the first lookup needs it. A cold load is
 * several seconds on most machines and lands entirely on the reader's first
 * word; paying it in the background while the window paints hides it.
 * Best effort: an unreachable Ollama or a missing model is not an error here.
 */
export async function warmOllamaModel(baseUrlInput: string, modelInput: string): Promise<void> {
  const baseUrl = (baseUrlInput || 'http://localhost:11434').replace(/\/+$/, '')
  const model = normaliseOllamaModel(modelInput || 'qwen2.5:7b')
  try {
    await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: '',
        stream: false,
        keep_alive: KEEP_ALIVE,
        options: { num_predict: 1 }
      }),
      signal: AbortSignal.timeout(120_000)
    })
  } catch {
    // Warming is an optimisation; never surface a failure.
  }
}

export function createOllamaProvider(baseUrlInput: string, modelInput: string): ExplanationProvider {
  const baseUrl = (baseUrlInput || 'http://localhost:11434').replace(/\/+$/, '')
  const model = modelInput || 'qwen2.5:7b'

  function body(messages: ChatMessage[], options: CompletionOptions | undefined, stream: boolean) {
    return {
      model,
      messages,
      stream,
      format: 'json',
      keep_alive: KEEP_ALIVE,
      // 4096 is ample: the prompt plus a full entry stays under ~1500
      // tokens. 8192 made small models spill layers onto the CPU, which
      // cost far more than the headroom was worth.
      options: { temperature: options?.temperature ?? 0.4, num_ctx: 4096, num_predict: 900 }
    }
  }

  async function openChat(
    messages: ChatMessage[],
    options: CompletionOptions | undefined,
    stream: boolean
  ): Promise<Response> {
    let response: Response
    try {
      response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body(messages, options, stream)),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT)
      })
    } catch (error) {
      throw new ProviderError(describeFetchFailure(error, baseUrl))
    }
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
