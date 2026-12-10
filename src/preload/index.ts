import { contextBridge, ipcRenderer } from 'electron'
import type {
  CacheStats,
  ExportFormat,
  ExportResult,
  LookupOptions,
  LookupProgress,
  OwnwordsApi,
  ProviderTestResult,
  SaveSecretResult,
  SecretStatus,
  WindowState
} from '@shared/api'
import type {
  AppInfo,
  Entry,
  HistoryItem,
  Profile,
  ProfileDraft,
  SavedEntry,
  Settings
} from '@shared/types'
import type { UpdateStatus } from '@shared/update'

const api: OwnwordsApi = {
  lookup: (input: string, options?: LookupOptions) =>
    ipcRenderer.invoke('lookup:run', input, options) as Promise<Entry>,
  onLookupProgress: (listener: (progress: LookupProgress) => void) => {
    ipcRenderer.on('lookup:progress', (_event, progress: LookupProgress) => listener(progress))
  },
  regenerateExamples: (input: string, entry: Entry) =>
    ipcRenderer.invoke('lookup:examples', input, entry) as Promise<Entry>,
  getSettings: () => ipcRenderer.invoke('settings:get') as Promise<Settings>,
  saveSettings: (patch: Partial<Settings>) =>
    ipcRenderer.invoke('settings:save', patch) as Promise<Settings>,
  getProfile: () => ipcRenderer.invoke('profile:get') as Promise<Profile>,
  saveProfile: (draft: ProfileDraft) =>
    ipcRenderer.invoke('profile:save', draft) as Promise<Profile>,
  getSaved: () => ipcRenderer.invoke('saved:list') as Promise<SavedEntry[]>,
  saveEntry: (input: string, entry: Entry) =>
    ipcRenderer.invoke('saved:add', input, entry) as Promise<SavedEntry[]>,
  removeSaved: (id: string) =>
    ipcRenderer.invoke('saved:remove', id) as Promise<SavedEntry[]>,
  exportSaved: (format: ExportFormat) =>
    ipcRenderer.invoke('saved:export', format) as Promise<ExportResult>,
  getHistory: () => ipcRenderer.invoke('history:list') as Promise<HistoryItem[]>,
  clearHistory: () => ipcRenderer.invoke('history:clear') as Promise<void>,
  removeHistory: (id: string) =>
    ipcRenderer.invoke('history:remove', id) as Promise<HistoryItem[]>,
  getAppInfo: () => ipcRenderer.invoke('app:info') as Promise<AppInfo>,
  testProvider: () => ipcRenderer.invoke('provider:test') as Promise<ProviderTestResult>,
  saveApiKey: (value: string) =>
    ipcRenderer.invoke('secret:set', value) as Promise<SaveSecretResult>,
  getSecretStatus: () => ipcRenderer.invoke('secret:status') as Promise<SecretStatus>,
  getCacheStats: () => ipcRenderer.invoke('cache:stats') as Promise<CacheStats>,
  clearLookupCache: () => ipcRenderer.invoke('cache:clear') as Promise<CacheStats>,
  getUpdateStatus: () => ipcRenderer.invoke('update:status') as Promise<UpdateStatus>,
  checkForUpdates: () => ipcRenderer.invoke('update:check') as Promise<UpdateStatus>,
  downloadUpdate: () => ipcRenderer.invoke('update:download') as Promise<UpdateStatus>,
  installUpdate: () => {
    void ipcRenderer.invoke('update:install')
  },
  onUpdateStatus: (listener: (status: UpdateStatus) => void) => {
    ipcRenderer.on('update:status', (_event, status: UpdateStatus) => listener(status))
  },
  windowMinimize: () => ipcRenderer.send('window:minimize'),
  windowToggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
  windowClose: () => ipcRenderer.send('window:close'),
  getWindowState: () => ipcRenderer.invoke('window:state') as Promise<WindowState>,
  onWindowState: (listener: (state: WindowState) => void) => {
    ipcRenderer.on('window:state', (_event, state: WindowState) => listener(state))
  }
}

contextBridge.exposeInMainWorld('ownwords', api)
