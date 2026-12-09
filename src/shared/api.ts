import type { AppInfo, Entry, HistoryItem, Profile, Settings } from './types'

export interface ProviderTestResult {
  ok: boolean
  message: string
  models?: string[]
}

export interface SecretStatus {
  openai: boolean
}

export interface SaveSecretResult {
  ok: boolean
  encrypted: boolean
}

export interface OwnwordsApi {
  lookup(input: string, options?: { force?: boolean }): Promise<Entry>
  getSettings(): Promise<Settings>
  saveSettings(patch: Partial<Settings>): Promise<Settings>
  getProfile(): Promise<Profile>
  getHistory(): Promise<HistoryItem[]>
  clearHistory(): Promise<void>
  setTitleBarTheme(mode: 'dark' | 'light'): Promise<void>
  getAppInfo(): Promise<AppInfo>
  testProvider(): Promise<ProviderTestResult>
  saveApiKey(value: string): Promise<SaveSecretResult>
  getSecretStatus(): Promise<SecretStatus>
}
