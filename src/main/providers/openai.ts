import type { ChatMessage } from '../lookup/prompt'
import {
  ProviderError,
  describeFetchFailure,
  readErrorBody,
  type CompletionOptions,
  type ExplanationProvider,
  type ProviderTestResult
} from './types'

const REQUEST_TIMEOUT = 120_000
const TEST_TIMEOUT = 15_000

interface ChatResponse {
  choices?: { message?: { content?: string } }[]
}

interface ModelsResponse {
  data?: { id?: string }[]
}

export function createOpenAiProvider(
  baseUrlInput: string,
  modelInput: string,
  apiKey: string
): ExplanationProvider {
  const baseUrl = (baseUrlInput || 'https://api.openai.com/v1').replace(/\/+$/, '')
  const model = modelInput || 'gpt-4o-mini'

  const headers: Record<string, string> = {
    'content-type': 'application/json',
    authorization: `Bearer ${apiKey}`
  }

  async function request(body: Record<string, unknown>, timeout: number): Promise<Response> {
    try {
      return await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeout)
      })
    } catch (error) {
      throw new ProviderError(describeFetchFailure(error, baseUrl))
    }
  }

  return {
    id: 'openai',
    model,

    async complete(messages: ChatMessage[], options?: CompletionOptions): Promise<string> {
      const base = { model, messages, temperature: options?.temperature ?? 0.4 }
      let response = await request({ ...base, response_format: { type: 'json_object' } }, REQUEST_TIMEOUT)

      // Some compatible endpoints reject response_format; retry without it.
      if (response.status === 400) {
        await response.text().catch(() => '')
        response = await request(base, REQUEST_TIMEOUT)
      }

      if (!response.ok) {
        const detail = await readErrorBody(response)
        if (response.status === 401) {
          throw new ProviderError('The API key was rejected. Check it in Settings.')
        }
        throw new ProviderError(`The provider returned ${response.status}: ${detail}`)
      }

      const body = (await response.json().catch(() => null)) as ChatResponse | null
      const content = body?.choices?.[0]?.message?.content
      if (!content) throw new ProviderError('The provider returned an empty answer.')
      return content
    },

    async test(): Promise<ProviderTestResult> {
      try {
        const response = await fetch(`${baseUrl}/models`, {
          headers,
          signal: AbortSignal.timeout(TEST_TIMEOUT)
        })
        if (!response.ok) {
          const detail = await readErrorBody(response)
          return {
            ok: false,
            message:
              response.status === 401
                ? 'The API key was rejected.'
                : `The provider answered ${response.status}: ${detail}`
          }
        }
        const body = (await response.json().catch(() => null)) as ModelsResponse | null
        const models = (body?.data ?? []).map((item) => item.id ?? '').filter(Boolean)
        return {
          ok: true,
          models,
          message: models.includes(model)
            ? `Connected. ${model} is available.`
            : `Connected. ${models.length} models available; ${model} was not listed.`
        }
      } catch (error) {
        return { ok: false, message: describeFetchFailure(error, baseUrl) }
      }
    }
  }
}
