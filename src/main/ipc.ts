import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron'
import type {
  AppInfo,
  Entry,
  HistoryItem,
  Profile,
  ProfileDraft,
  Settings
} from '@shared/types'
import { EntrySchema, ProfileDraftSchema } from '@shared/types'
import type {
  ExportFormat,
  ExportResult,
  LookupOptions,
  ProviderTestResult,
  SaveSecretResult,
  SecretStatus
} from '@shared/api'
import { exportSaved } from './export'
import { runLookup, regenerateExamples } from './lookup/service'
import { createProvider } from './providers'
import { unloadOllamaModels } from './providers/ollama'
import { openSecret, sealSecret } from './secrets'
import * as store from './store'
import { checkForUpdates, downloadUpdate, getUpdateStatus, installUpdate } from './updater'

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
    async (event, rawInput: string, options?: LookupOptions): Promise<Entry> => {
      const requestId = typeof options?.requestId === 'string' ? options.requestId : ''
      return runLookup(
        rawInput,
        options,
        requestId
          ? (partial) => {
              // The window may already be gone; a broken pipe must not fail
              // the lookup that is still running.
              if (!event.sender.isDestroyed()) {
                event.sender.send('lookup:progress', { requestId, partial })
              }
            }
          : undefined
      )
    }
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

  ipcMain.handle('saved:list', async () => store.getSaved())

  ipcMain.handle('saved:add', async (_event, input: string, entry: Entry) => {
    const parsed = EntrySchema.safeParse(entry)
    if (!parsed.success) throw new Error('That entry could not be saved.')
    const display = String(input ?? '').trim().slice(0, 500) || parsed.data.headword
    if (!display) throw new Error('Nothing to save.')
    return store.saveEntry(display, parsed.data)
  })

  ipcMain.handle('saved:remove', async (_event, id: string) => {
    if (typeof id !== 'string' || !id) throw new Error('Unknown saved entry.')
    return store.removeSaved(id)
  })

  ipcMain.handle(
    'saved:export',
    async (_event, format: ExportFormat): Promise<ExportResult> => {
      if (format !== 'markdown' && format !== 'json') {
        throw new Error('Unknown export format.')
      }
      const saved = await store.getSaved()
      if (saved.length === 0) throw new Error('There is nothing saved to export.')
      return exportSaved(getWindow(), saved, format)
    }
  )

  ipcMain.handle('history:list', async (): Promise<HistoryItem[]> => store.getHistory())

  ipcMain.handle('history:clear', async (): Promise<void> => store.clearHistory())

  ipcMain.handle('theme:titlebar', async (_event, mode: 'dark' | 'light'): Promise<void> => {
    applyTitleBar(getWindow(), mode)
  })

  ipcMain.handle('update:status', async () => getUpdateStatus())
  ipcMain.handle('update:check', async () => checkForUpdates())
  ipcMain.handle('update:download', async () => downloadUpdate())
  ipcMain.handle('update:install', async (): Promise<void> => installUpdate())
}

export function applyInitialTitleBar(win: BrowserWindow, theme: Settings['theme']): void {
  const mode = theme === 'system' ? (nativeTheme.shouldUseDarkColors ? 'dark' : 'light') : theme
  applyTitleBar(win, mode)
}
