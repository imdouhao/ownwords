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

function isAlibabaEndpoint(url: string): boolean {
  try {
    return /(^|\.)aliyuncs\.com$/i.test(new URL(url).host)
  } catch {
    return false
  }
}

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
      const attempts: Record<string, unknown>[] = []

      // Alibaba's Qwen models accept a thinking toggle. Without it, Qwen 3.8
      // burns thousands of reasoning tokens before producing the JSON. Match
      // by model name so custom token-plan gateways also get the fast path.
      const disablesThinking = isAlibabaEndpoint(baseUrl) || /^qwen/i.test(model)
      if (disablesThinking) {
        attempts.push({
          ...base,
          response_format: { type: 'json_object' },
          enable_thinking: false
        })
      }
      // Other compatible endpoints may reject response_format or thinking flags.
      attempts.push({ ...base, response_format: { type: 'json_object' } })
      attempts.push(base)

      let response: Response | null = null
      for (const body of attempts) {
        response = await request(body, REQUEST_TIMEOUT)
        if (response.status !== 400) break
        await response.text().catch(() => '')
      }
      if (!response) throw new ProviderError('The provider did not return a response.')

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
