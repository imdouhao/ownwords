import type {
  AppInfo,
  Entry,
  HistoryItem,
  Profile,
  ProfileDraft,
  SavedEntry,
  Settings
} from './types'
import type { UpdateStatus } from './update'

/** Every format the reader can export to. The main process validates requests against this. */
export const EXPORT_FORMATS = ['markdown', 'json', 'csv', 'anki'] as const

export type ExportFormat = (typeof EXPORT_FORMATS)[number]

export function isExportFormat(value: unknown): value is ExportFormat {
  return typeof value === 'string' && (EXPORT_FORMATS as readonly string[]).includes(value)
}

export interface ExportResult {
  ok: boolean
  canceled?: boolean
  path?: string
}

export interface ProviderTestResult {
  ok: boolean
  message: string
  models?: string[]
}

export interface SecretStatus {
  openai: boolean
}

export interface WindowState {
  maximized: boolean
}

export interface SaveSecretResult {
  ok: boolean
  encrypted: boolean
}

/** Size of the on-disk lookup cache, so Settings can report it honestly. */
export interface CacheStats {
  entries: number
  bytes: number
}

export interface LookupOptions {
  force?: boolean
  /** Example sentences already shown to the reader; regeneration must avoid them. */
  avoidExamples?: string[]
  /** Echoed back on every progress event so stale streams can be ignored. */
  requestId?: string
}

/** Raw model text received so far, streamed while a lookup is still running. */
export interface LookupProgress {
  requestId: string
  partial: string
}

export interface OwnwordsApi {
  lookup(input: string, options?: LookupOptions): Promise<Entry>
  /**
   * Subscribe to streamed lookup progress. Registered once per window; the
   * renderer ignores events from lookups it no longer cares about.
   */
  onLookupProgress(listener: (progress: LookupProgress) => void): void
  regenerateExamples(input: string, entry: Entry): Promise<Entry>
  getSettings(): Promise<Settings>
  saveSettings(patch: Partial<Settings>): Promise<Settings>
  getProfile(): Promise<Profile>
  saveProfile(draft: ProfileDraft): Promise<Profile>
  getSaved(): Promise<SavedEntry[]>
  saveEntry(input: string, entry: Entry): Promise<SavedEntry[]>
  removeSaved(id: string): Promise<SavedEntry[]>
  exportSaved(format: ExportFormat): Promise<ExportResult>
  getHistory(): Promise<HistoryItem[]>
  clearHistory(): Promise<void>
  removeHistory(id: string): Promise<HistoryItem[]>
  getAppInfo(): Promise<AppInfo>
  testProvider(): Promise<ProviderTestResult>
  saveApiKey(value: string): Promise<SaveSecretResult>
  getSecretStatus(): Promise<SecretStatus>
  getCacheStats(): Promise<CacheStats>
  clearLookupCache(): Promise<CacheStats>
  getUpdateStatus(): Promise<UpdateStatus>
  checkForUpdates(): Promise<UpdateStatus>
  downloadUpdate(): Promise<UpdateStatus>
  /** Hands over to the installer; the app quits, so nothing is awaited. */
  installUpdate(): void
  windowMinimize(): void
  windowToggleMaximize(): void
  windowClose(): void
  getWindowState(): Promise<WindowState>
  /**
   * Reports maximize/restore changes made outside the title bar. Registered
   * once, like the other push channels.
   */
  onWindowState(listener: (state: WindowState) => void): void
  /**
   * Subscribe to update progress. Registered once per window; later mounts
   * must not stack listeners.
   */
  onUpdateStatus(listener: (status: UpdateStatus) => void): void
}
