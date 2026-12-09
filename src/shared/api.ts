import type { AppInfo, Entry, HistoryItem, Profile, Settings } from './types'

export interface OwnwordsApi {
  lookup(input: string): Promise<Entry>
  getSettings(): Promise<Settings>
  saveSettings(patch: Partial<Settings>): Promise<Settings>
  getProfile(): Promise<Profile>
  getHistory(): Promise<HistoryItem[]>
  clearHistory(): Promise<void>
  setTitleBarTheme(mode: 'dark' | 'light'): Promise<void>
  getAppInfo(): Promise<AppInfo>
}
