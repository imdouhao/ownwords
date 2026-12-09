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
