import { app, BrowserWindow, ipcMain, nativeTheme } from 'electron'
import { randomUUID } from 'node:crypto'
import type { AppInfo, Entry, HistoryItem, Profile, Settings } from '@shared/types'
import { mockLookup } from './mock'
import * as store from './store'

const TITLEBAR_COLORS = {
  dark: { color: '#0b0c0f', symbolColor: '#8b93a7' },
  light: { color: '#f7f5f0', symbolColor: '#6f6a5f' }
} as const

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

  ipcMain.handle('lookup:run', async (_event, rawInput: string): Promise<Entry> => {
    const input = String(rawInput ?? '').trim().slice(0, 500)
    if (!input) throw new Error('Type a word, phrase, or sentence first.')
    const settings = await store.getSettings()
    // Milestone 1: every lookup is answered by the mock provider.
    if (settings.provider !== 'mock') {
      // Real providers land in milestone 2; fall back instead of failing the UI.
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
    await new Promise((resolve) => setTimeout(resolve, 320 + Math.random() * 220))
    const entry = mockLookup(input)
    const item: HistoryItem = {
      id: randomUUID(),
      input,
      kind: entry.kind,
      headword: entry.headword,
      viewedAt: Date.now()
    }
    void store.recordHistory(item)
    return entry
  })

  ipcMain.handle('settings:get', async (): Promise<Settings> => store.getSettings())

  ipcMain.handle('settings:save', async (_event, patch: Partial<Settings>): Promise<Settings> => {
    const next = await store.saveSettings(patch)
    if (next.theme === 'system') {
      applyTitleBar(getWindow(), nativeTheme.shouldUseDarkColors ? 'dark' : 'light')
    } else {
      applyTitleBar(getWindow(), next.theme)
    }
    return next
  })

  ipcMain.handle('profile:get', async (): Promise<Profile> => store.getProfile())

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
