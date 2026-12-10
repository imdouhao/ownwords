import type { Profile, Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  provider: 'mock',
  model: 'qwen3:8b',
  modelByProvider: {
    mock: 'qwen3:8b',
    ollama: 'qwen3:8b',
    openai: 'gpt-4o-mini'
  },
  endpoints: {
    ollama: 'http://localhost:11434',
    openai: 'https://api.openai.com/v1'
  },
  voice: 'af_bella',
  speed: 1,
  autoProvider: true,
  onboarded: false
}

export const DEFAULT_PROFILE: Profile = {
  name: '',
  interests: [],
  background: '',
  goals: '',
  level: 'B2',
  version: 1
}
