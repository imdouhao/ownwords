import { create } from 'zustand'
import type {
  AppInfo,
  Entry,
  HistoryItem,
  Profile,
  ProfileDraft,
  SavedEntry,
  Settings,
  ThemeMode
} from '@shared/types'
import type { ExportFormat, ExportResult, LookupOptions, SecretStatus } from '@shared/api'
import { DEFAULT_SETTINGS } from '@shared/defaults'
import { applyTheme } from '@/lib/theme'

export type View = 'search' | 'history' | 'saved' | 'profile' | 'settings'

interface AppState {
  view: View
  settings: Settings
  profile: Profile | null
  appInfo: AppInfo | null
  secretStatus: SecretStatus
  entry: Entry | null
  query: string
  loading: boolean
  regenerating: boolean
  error: string | null
  history: HistoryItem[]
  saved: SavedEntry[]
  toast: string | null
  hydrated: boolean

  hydrate: () => Promise<void>
  setView: (view: View) => void
  setQuery: (query: string) => void
  lookup: (input?: string, options?: LookupOptions) => Promise<void>
  regenerate: () => Promise<void>
  saveProfile: (draft: ProfileDraft) => Promise<Profile>
  saveEntry: (input: string, entry: Entry) => Promise<SavedEntry[]>
  removeSaved: (id: string) => Promise<SavedEntry[]>
  openSaved: (id: string) => void
  exportSaved: (format: ExportFormat) => Promise<ExportResult>
  clear: () => void
  setTheme: (theme: ThemeMode) => Promise<void>
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  refreshSecretStatus: () => Promise<void>
  showToast: (message: string) => void
}

let toastTimer: ReturnType<typeof setTimeout> | undefined

function friendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  return raw
    .replace(/^Error invoking remote method '[^']+':\s*/, '')
    .replace(/^Error:\s*/, '')
    .trim()
}

export const useAppStore = create<AppState>((set, get) => ({
  view: 'search',
  settings: DEFAULT_SETTINGS,
  profile: null,
  appInfo: null,
  secretStatus: { openai: false },
  entry: null,
  query: '',
  loading: false,
  regenerating: false,
  error: null,
  history: [],
  saved: [],
  toast: null,
  hydrated: false,

  hydrate: async () => {
    const [settings, profile, history, saved, appInfo, secretStatus] = await Promise.all([
      window.ownwords.getSettings(),
      window.ownwords.getProfile(),
      window.ownwords.getHistory(),
      window.ownwords.getSaved(),
      window.ownwords.getAppInfo(),
      window.ownwords.getSecretStatus()
    ])
    set({ settings, profile, history, saved, appInfo, secretStatus, hydrated: true })
    applyTheme(settings.theme)
  },

  setView: (view) => set({ view }),

  setQuery: (query) => set({ query }),

  saveProfile: async (draft) => {
    const profile = await window.ownwords.saveProfile(draft)
    set({ profile })
    return profile
  },

  saveEntry: async (input, entry) => {
    const saved = await window.ownwords.saveEntry(input, entry)
    set({ saved })
    get().showToast('Saved')
    return saved
  },

  removeSaved: async (id) => {
    const saved = await window.ownwords.removeSaved(id)
    set({ saved })
    get().showToast('Removed from saved')
    return saved
  },

  openSaved: (id) => {
    const item = get().saved.find((entry) => entry.id === id)
    if (!item) return
    set({
      entry: item.entry,
      query: item.input,
      view: 'search',
      error: null,
      loading: false,
      regenerating: false
    })
  },

  exportSaved: async (format) => {
    try {
      const result = await window.ownwords.exportSaved(format)
      if (result.ok && result.path) get().showToast(`Exported to ${result.path}`)
      return result
    } catch (error) {
      get().showToast(friendlyError(error) || 'Export failed.')
      return { ok: false }
    }
  },

  lookup: async (input, options) => {
    const query = (input ?? get().query).trim()
    if (!query || get().loading) return
    const regenerating = options?.force === true && get().entry !== null
    set({ query, view: 'search', loading: true, regenerating, error: null })
    try {
      const entry = await window.ownwords.lookup(query, options)
      const history = await window.ownwords.getHistory()
      set({ entry, loading: false, regenerating: false, history })
    } catch (error) {
      set({
        loading: false,
        regenerating: false,
        error: friendlyError(error) || 'Something went wrong during the lookup.'
      })
    }
  },

  regenerate: async () => {
    const { query, entry, loading } = get()
    const input = query.trim()
    if (!input || loading || !entry) return
    set({ loading: true, regenerating: true, error: null })
    try {
      const updated = await window.ownwords.regenerateExamples(input, entry)
      set({ entry: updated, loading: false, regenerating: false })
      get().showToast('Fresh examples generated')
    } catch (error) {
      set({ loading: false, regenerating: false })
      get().showToast(friendlyError(error) || 'Could not write new examples.')
    }
  },

  clear: () => set({ query: '', entry: null, error: null }),

  setTheme: async (theme) => {
    const settings = await window.ownwords.saveSettings({ theme })
    set({ settings })
    applyTheme(settings.theme)
  },

  updateSettings: async (patch) => {
    const settings = await window.ownwords.saveSettings(patch)
    set({ settings })
    if (patch.theme) applyTheme(settings.theme)
  },

  refreshSecretStatus: async () => {
    const secretStatus = await window.ownwords.getSecretStatus()
    set({ secretStatus })
  },

  showToast: (message) => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: message })
    toastTimer = setTimeout(() => set({ toast: null }), 2800)
  }
}))
