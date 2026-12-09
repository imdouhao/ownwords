import type { ProviderId } from '@shared/types'
import type { ProviderTestResult } from '@shared/api'
import type { ChatMessage } from '../lookup/prompt'

export type { ProviderTestResult }

export interface CompletionOptions {
  temperature?: number
}

export interface ExplanationProvider {
  readonly id: Exclude<ProviderId, 'mock'>
  readonly model: string
  complete(messages: ChatMessage[], options?: CompletionOptions): Promise<string>
  /**
   * Same answer as `complete`, but hands each token delta to `onDelta` as it
   * arrives. Optional: providers that cannot stream simply leave it out and
   * the lookup falls back to a single call.
   */
  stream?(
    messages: ChatMessage[],
    onDelta: (delta: string) => void,
    options?: CompletionOptions
  ): Promise<string>
  test(): Promise<ProviderTestResult>
}

export class ProviderError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProviderError'
  }
}

export async function readErrorBody(response: Response): Promise<string> {
  const text = await response.text().catch(() => '')
  try {
    const parsed = JSON.parse(text) as { error?: { message?: string } | string }
    if (typeof parsed.error === 'string') return parsed.error
    if (parsed.error?.message) return parsed.error.message
  } catch {
    // Not JSON; fall through to the raw text.
  }
  return text.slice(0, 300)
}

export function describeFetchFailure(error: unknown, endpoint: string): string {
  if (error instanceof Error && error.name === 'TimeoutError') {
    return `No answer in time from ${endpoint}. The model may be loading or too large for this machine.`
  }
  const message = error instanceof Error ? error.message : String(error)
  if (/ECONNREFUSED|fetch failed/i.test(message)) {
    return `Nothing is listening at ${endpoint}. Start the provider or fix the endpoint in Settings.`
  }
  return `Could not reach ${endpoint}: ${message}`
}
