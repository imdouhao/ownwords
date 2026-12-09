import type {
  AppInfo,
  Entry,
  HistoryItem,
  MemoryNote,
  MemoryNoteStatus,
  Profile,
  ProfileDraft,
  Settings
} from './types'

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

export interface LookupOptions {
  force?: boolean
  /** Example sentences already shown to the reader; regeneration must avoid them. */
  avoidExamples?: string[]
}

export interface OwnwordsApi {
  lookup(input: string, options?: LookupOptions): Promise<Entry>
  regenerateExamples(input: string, entry: Entry): Promise<Entry>
  getSettings(): Promise<Settings>
  saveSettings(patch: Partial<Settings>): Promise<Settings>
  getProfile(): Promise<Profile>
  saveProfile(draft: ProfileDraft): Promise<Profile>
  getMemoryNotes(): Promise<MemoryNote[]>
  suggestMemoryNotes(): Promise<MemoryNote[]>
  addMemoryNote(text: string): Promise<MemoryNote[]>
  setMemoryNoteStatus(id: string, status: MemoryNoteStatus): Promise<MemoryNote[]>
  updateMemoryNote(id: string, text: string): Promise<MemoryNote[]>
  deleteMemoryNote(id: string): Promise<MemoryNote[]>
  getHistory(): Promise<HistoryItem[]>
  clearHistory(): Promise<void>
  setTitleBarTheme(mode: 'dark' | 'light'): Promise<void>
  getAppInfo(): Promise<AppInfo>
  testProvider(): Promise<ProviderTestResult>
  saveApiKey(value: string): Promise<SaveSecretResult>
  getSecretStatus(): Promise<SecretStatus>
}
