import { app, BrowserWindow, ipcMain } from 'electron'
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
  CacheStats,
  ExportResult,
  LookupOptions,
  ProviderTestResult,
  SaveSecretResult,
  SecretStatus
} from '@shared/api'
import { isExportFormat } from '@shared/api'
import { exportSaved } from './export'
import { runLookup, regenerateExamples } from './lookup/service'
import * as lookupCache from './lookup-cache'
import { createProvider } from './providers'
import { unloadOllamaModels } from './providers/ollama'
import { openSecret, sealSecret } from './secrets'
import * as store from './store'
import { checkForUpdates, downloadUpdate, getUpdateStatus, installUpdate } from './updater'

const SECRET_NAME = 'openai'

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
    async (_event, format: unknown): Promise<ExportResult> => {
      if (!isExportFormat(format)) {
        throw new Error('Unknown export format.')
      }
      const saved = await store.getSaved()
      if (saved.length === 0) throw new Error('There is nothing saved to export.')
      return exportSaved(getWindow(), saved, format)
    }
  )

  ipcMain.handle('history:list', async (): Promise<HistoryItem[]> => store.getHistory())

  ipcMain.handle('history:clear', async (): Promise<void> => store.clearHistory())

  ipcMain.handle('history:remove', async (_event, id: string): Promise<HistoryItem[]> => {
    if (typeof id !== 'string' || !id) throw new Error('Unknown history entry.')
    return store.removeHistory(id)
  })

  ipcMain.handle('update:status', async () => getUpdateStatus())
  ipcMain.handle('update:check', async () => checkForUpdates())
  ipcMain.handle('update:download', async () => downloadUpdate())
  ipcMain.handle('update:install', async (): Promise<void> => installUpdate())

  // Cached answers are an optimisation, never data the reader authored, so
  // clearing them needs no confirmation and cannot lose a lookup — it only
  // costs the next request a full inference.
  ipcMain.handle('cache:stats', async (): Promise<CacheStats> => lookupCache.stats())

  ipcMain.handle('cache:clear', async (): Promise<CacheStats> => {
    lookupCache.clear()
    await lookupCache.flush()
    return lookupCache.stats()
  })

  // The window is frameless on Linux and Windows, so the title bar draws its
  // own controls and these are the only things keeping them functional.
  ipcMain.on('window:minimize', () => getWindow()?.minimize())
  ipcMain.on('window:toggle-maximize', () => {
    const win = getWindow()
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.on('window:close', () => getWindow()?.close())
  ipcMain.handle('window:state', async () => ({
    maximized: getWindow()?.isMaximized() ?? false
  }))
}
