import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron'
import { randomUUID } from 'node:crypto'
import type {
  AppInfo,
  Entry,
  HistoryItem,
  MemoryNoteStatus,
  Profile,
  ProfileDraft,
  Settings
} from '@shared/types'
import { MEMORY_STATUSES, ProfileDraftSchema } from '@shared/types'
import type {
  LookupOptions,
  ProviderTestResult,
  SaveSecretResult,
  SecretStatus
} from '@shared/api'
import { runLookup, regenerateExamples } from './lookup/service'
import { suggestMemoryNotes } from './memory/service'
import { createProvider } from './providers'
import { unloadOllamaModels } from './providers/ollama'
import { openSecret, sealSecret } from './secrets'
import * as store from './store'

const TITLEBAR_COLORS = {
  dark: { color: '#0b0c0f', symbolColor: '#8b93a7' },
  light: { color: '#f7f5f0', symbolColor: '#6f6a5f' }
} as const

const SECRET_NAME = 'openai'

function applyTitleBar(win: BrowserWindow | null, mode: 'dark' | 'light'): void {
  if (!win || process.platform === 'darwin') return
  try {
    win.setTitleBarOverlay({ ...TITLEBAR_COLORS[mode], height: 44 })
  } catch {
    // Overlay is best-effort; older window managers simply ignore it.
  }
}

export function registerIpc(getWindow: () => BrowserWindow | null): void {
  ipcMain.handle('app:info', async (): Promise<AppInfo> => {
    const settings = await store.getSettings()
    return {
      name: 'Ownwords',
      version: app.getVersion(),
      platform: process.platform,
      mock: settings.provider === 'mock'
    }
  })

  ipcMain.handle(
    'lookup:run',
    async (_event, rawInput: string, options?: LookupOptions): Promise<Entry> =>
      runLookup(rawInput, options)
  )

  ipcMain.handle(
    'lookup:examples',
    async (_event, rawInput: string, entry: Entry): Promise<Entry> =>
      regenerateExamples(rawInput, entry)
  )

  ipcMain.handle('provider:test', async (): Promise<ProviderTestResult> => {
    const settings = await store.getSettings()
    try {
      const apiKey =
        settings.provider === 'openai'
          ? await openSecret(await store.getSecret(SECRET_NAME))
          : undefined
      const provider = createProvider(settings, apiKey)
      if (!provider) {
        return { ok: true, message: 'The preview provider needs no connection.' }
      }
      return await provider.test()
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : 'Connection test failed.' }
    }
  })

  ipcMain.handle('secret:status', async (): Promise<SecretStatus> => {
    const stored = await store.getSecret(SECRET_NAME)
    return { openai: Boolean(stored?.value) }
  })

  ipcMain.handle('secret:set', async (_event, value: string): Promise<SaveSecretResult> => {
    const trimmed = String(value ?? '').trim()
    if (!trimmed) {
      await store.deleteSecret(SECRET_NAME)
      return { ok: true, encrypted: false }
    }
    const sealed = await sealSecret(trimmed)
    await store.setSecret(SECRET_NAME, sealed)
    return { ok: true, encrypted: sealed.scheme === 'safe' }
  })

  ipcMain.handle('settings:get', async (): Promise<Settings> => store.getSettings())

  ipcMain.handle('settings:save', async (_event, patch: Partial<Settings>): Promise<Settings> => {
    const before = await store.getSettings()
    const next = await store.saveSettings(patch)

    // Free the old model as soon as a different one is selected. Otherwise
    // Ollama keeps both resident and the new one spills onto CPU.
    if (before.provider === 'ollama' && next.provider !== 'ollama') {
      void unloadOllamaModels(before.endpoints.ollama, '')
    } else if (next.provider === 'ollama' && before.model !== next.model) {
      void unloadOllamaModels(next.endpoints.ollama, next.model)
    }

    if (next.theme === 'system') {
      applyTitleBar(getWindow(), nativeTheme.shouldUseDarkColors ? 'dark' : 'light')
    } else {
      applyTitleBar(getWindow(), next.theme)
    }
    return next
  })

  ipcMain.handle('profile:get', async (): Promise<Profile> => store.getProfile())

  ipcMain.handle('profile:save', async (_event, draft: ProfileDraft): Promise<Profile> => {
    const parsed = ProfileDraftSchema.safeParse(draft)
    if (!parsed.success) {
      throw new Error('Some profile fields are not valid. Check them and try again.')
    }
    return store.saveProfileDraft(parsed.data)
  })

  ipcMain.handle('memory:list', async () => store.getMemoryNotes())

  ipcMain.handle('memory:suggest', async () => suggestMemoryNotes())

  ipcMain.handle('memory:add', async (_event, text: string) => {
    const clean = String(text ?? '').trim().slice(0, 160)
    if (!clean) throw new Error('Write a note first.')
    const now = Date.now()
    return store.addMemoryNotes([
      {
        id: randomUUID(),
        text: clean,
        source: 'manual',
        sourceInput: null,
        status: 'approved',
        createdAt: now,
        updatedAt: now
      }
    ])
  })

  ipcMain.handle(
    'memory:status',
    async (_event, id: string, status: MemoryNoteStatus) => {
      if (typeof id !== 'string' || !id) throw new Error('Unknown memory note.')
      if (!MEMORY_STATUSES.includes(status)) throw new Error('Unknown note status.')
      return store.setMemoryNoteStatus(id, status)
    }
  )

  ipcMain.handle('memory:update', async (_event, id: string, text: string) => {
    if (typeof id !== 'string' || !id) throw new Error('Unknown memory note.')
    const clean = String(text ?? '').trim().slice(0, 160)
    if (!clean) throw new Error('Write a note first.')
    return store.updateMemoryNoteText(id, clean)
  })

  ipcMain.handle('memory:delete', async (_event, id: string) => {
    if (typeof id !== 'string' || !id) throw new Error('Unknown memory note.')
    return store.deleteMemoryNote(id)
  })

  ipcMain.handle('history:list', async (): Promise<HistoryItem[]> => store.getHistory())

  ipcMain.handle('history:clear', async (): Promise<void> => store.clearHistory())

  ipcMain.handle('theme:titlebar', async (_event, mode: 'dark' | 'light'): Promise<void> => {
    applyTitleBar(getWindow(), mode)
  })
}

export function applyInitialTitleBar(win: BrowserWindow, theme: Settings['theme']): void {
  const mode = theme === 'system' ? (nativeTheme.shouldUseDarkColors ? 'dark' : 'light') : theme
  applyTitleBar(win, mode)
}
