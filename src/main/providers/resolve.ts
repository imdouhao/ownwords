import type { Settings } from '@shared/types'
import { openSecret } from '../secrets'
import * as store from '../store'
import { createProvider } from './index'
import type { ExplanationProvider } from './types'

export async function resolveProvider(settings: Settings): Promise<ExplanationProvider | null> {
  const apiKey =
    settings.provider === 'openai'
      ? await openSecret(await store.getSecret('openai'))
      : undefined
  return createProvider(settings, apiKey)
}