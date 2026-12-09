import { create } from 'zustand'
import type {
  AppInfo,
  Entry,
  HistoryItem,
  Profile,
  Settings,
  ThemeMode
} from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/defaults'
import { applyTheme } from '@/lib/theme'

export type View = 'search' | 'history' | 'saved' | 'profile' | 'settings'

interface AppState {
  view: View
  settings: Settings
  profile: Profile | null
  appInfo: AppInfo | null
  entry: Entry | null
  query: string
  loading: boolean
  error: string | null
  history: HistoryItem[]
  toast: string | null
  hydrated: boolean

  hydrate: () => Promise<void>
  setView: (view: View) => void
  setQuery: (query: string) => void
  lookup: (input?: string) => Promise<void>
  clear: () => void
  setTheme: (theme: ThemeMode) => Promise<void>
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  showToast: (message: string) => void
}

let toastTimer: ReturnType<typeof setTimeout> | undefined

export const useAppStore = create<AppState>((set, get) => ({
  view: 'search',
  settings: DEFAULT_SETTINGS,
  profile: null,
  appInfo: null,
  entry: null,
  query: '',
  loading: false,
  error: null,
  history: [],
  toast: null,
  hydrated: false,

  hydrate: async () => {
    const [settings, profile, history, appInfo] = await Promise.all([
      window.ownwords.getSettings(),
      window.ownwords.getProfile(),
      window.ownwords.getHistory(),
      window.ownwords.getAppInfo()
    ])
    set({ settings, profile, history, appInfo, hydrated: true })
    applyTheme(settings.theme)
  },

  setView: (view) => set({ view }),

  setQuery: (query) => set({ query }),

  lookup: async (input) => {
    const query = (input ?? get().query).trim()
    if (!query || get().loading) return
    set({ query, view: 'search', loading: true, error: null })
    try {
      const entry = await window.ownwords.lookup(query)
      const history = await window.ownwords.getHistory()
      set({ entry, loading: false, history })
    } catch (error) {
      set({
        loading: false,
        error: error instanceof Error ? error.message : 'Something went wrong during the lookup.'
      })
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

  showToast: (message) => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: message })
    toastTimer = setTimeout(() => set({ toast: null }), 2800)
  }
}))
