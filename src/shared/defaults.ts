import type { Profile, Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  provider: 'mock',
  model: 'qwen2.5:7b',
  modelByProvider: {
    mock: 'qwen2.5:7b',
    ollama: 'qwen2.5:7b',
    openai: 'gpt-4o-mini'
  },
  endpoints: {
    ollama: 'http://localhost:11434',
    openai: 'https://api.openai.com/v1'
  },
  voice: 'af_bella',
  speed: 1,
  autoProvider: true
}

export const DEFAULT_PROFILE: Profile = {
  name: '',
  interests: [
    { label: 'music production', weight: 3 },
    { label: 'software', weight: 2 },
    { label: 'science', weight: 1 }
  ],
  background: '',
  goals: '',
  level: 'B2',
  version: 1
}
