import type { Settings } from '@shared/types'
import { createOllamaProvider } from './ollama'
import { createOpenAiProvider } from './openai'
import { ProviderError, type ExplanationProvider } from './types'

export function createProvider(settings: Settings, apiKey?: string): ExplanationProvider | null {
  if (settings.provider === 'ollama') {
    return createOllamaProvider(settings.endpoints.ollama, settings.model)
  }
  if (settings.provider === 'openai') {
    if (!apiKey) throw new ProviderError('Add an API key in Settings before using this provider.')
    return createOpenAiProvider(settings.endpoints.openai, settings.model, apiKey)
  }
  return null
}

export type { ExplanationProvider, ProviderTestResult } from './types'
