import { contextBridge, ipcRenderer } from 'electron'
import type {
  LookupOptions,
  OwnwordsApi,
  ProviderTestResult,
  SaveSecretResult,
  SecretStatus
} from '@shared/api'
import type {
  AppInfo,
  Entry,
  HistoryItem,
  MemoryNote,
  MemoryNoteStatus,
  Profile,
  ProfileDraft,
  Settings
} from '@shared/types'

const api: OwnwordsApi = {
  lookup: (input: string, options?: LookupOptions) =>
    ipcRenderer.invoke('lookup:run', input, options) as Promise<Entry>,
  regenerateExamples: (input: string, entry: Entry) =>
    ipcRenderer.invoke('lookup:examples', input, entry) as Promise<Entry>,
  getSettings: () => ipcRenderer.invoke('settings:get') as Promise<Settings>,
  saveSettings: (patch: Partial<Settings>) =>
    ipcRenderer.invoke('settings:save', patch) as Promise<Settings>,
  getProfile: () => ipcRenderer.invoke('profile:get') as Promise<Profile>,
  saveProfile: (draft: ProfileDraft) =>
    ipcRenderer.invoke('profile:save', draft) as Promise<Profile>,
  getMemoryNotes: () => ipcRenderer.invoke('memory:list') as Promise<MemoryNote[]>,
  suggestMemoryNotes: () => ipcRenderer.invoke('memory:suggest') as Promise<MemoryNote[]>,
  addMemoryNote: (text: string) =>
    ipcRenderer.invoke('memory:add', text) as Promise<MemoryNote[]>,
  setMemoryNoteStatus: (id: string, status: MemoryNoteStatus) =>
    ipcRenderer.invoke('memory:status', id, status) as Promise<MemoryNote[]>,
  updateMemoryNote: (id: string, text: string) =>
    ipcRenderer.invoke('memory:update', id, text) as Promise<MemoryNote[]>,
  deleteMemoryNote: (id: string) =>
    ipcRenderer.invoke('memory:delete', id) as Promise<MemoryNote[]>,
  getHistory: () => ipcRenderer.invoke('history:list') as Promise<HistoryItem[]>,
  clearHistory: () => ipcRenderer.invoke('history:clear') as Promise<void>,
  setTitleBarTheme: (mode: 'dark' | 'light') =>
    ipcRenderer.invoke('theme:titlebar', mode) as Promise<void>,
  getAppInfo: () => ipcRenderer.invoke('app:info') as Promise<AppInfo>,
  testProvider: () => ipcRenderer.invoke('provider:test') as Promise<ProviderTestResult>,
  saveApiKey: (value: string) =>
    ipcRenderer.invoke('secret:set', value) as Promise<SaveSecretResult>,
  getSecretStatus: () => ipcRenderer.invoke('secret:status') as Promise<SecretStatus>
}

contextBridge.exposeInMainWorld('ownwords', api)
