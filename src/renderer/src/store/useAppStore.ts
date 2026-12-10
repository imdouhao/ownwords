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
import type { ExportFormat, ExportResult, LookupOptions, LookupProgress, SecretStatus } from '@shared/api'
import type { UpdateStatus } from '@shared/update'
import { DEFAULT_SETTINGS } from '@shared/defaults'
import { partialEntry } from '@shared/partial-entry'
import { applyTheme } from '@/lib/theme'
import { friendlyError } from '@/lib/utils'

export type View = 'search' | 'history' | 'saved' | 'profile' | 'settings'

export interface ToastAction {
  label: string
  run: () => void
}

export interface ToastMessage {
  message: string
  action?: ToastAction
}

interface AppState {
  view: View
  settings: Settings
  profile: Profile | null
  appInfo: AppInfo | null
  secretStatus: SecretStatus
  update: UpdateStatus
  entry: Entry | null
  /** Half-written entry, shown while the model is still generating. */
  partial: Entry | null
  query: string
  loading: boolean
  regenerating: boolean
  error: string | null
  history: HistoryItem[]
  saved: SavedEntry[]
  toast: ToastMessage | null
  hydrated: boolean

  hydrate: () => Promise<void>
  setView: (view: View) => void
  setQuery: (query: string) => void
  lookup: (input?: string, options?: LookupOptions) => Promise<void>
  applyLookupProgress: (progress: LookupProgress) => void
  regenerate: () => Promise<void>
  saveProfile: (draft: ProfileDraft) => Promise<Profile>
  saveEntry: (input: string, entry: Entry) => Promise<SavedEntry[]>
  removeSaved: (id: string) => Promise<SavedEntry[]>
  removeHistory: (id: string) => Promise<HistoryItem[]>
  openSaved: (id: string) => void
  exportSaved: (format: ExportFormat) => Promise<ExportResult>
  clear: () => void
  setTheme: (theme: ThemeMode) => Promise<void>
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  refreshSecretStatus: () => Promise<void>
  checkUpdate: () => Promise<void>
  downloadUpdate: () => Promise<void>
  installUpdate: () => void
  showToast: (message: string, action?: ToastAction) => void
  dismissToast: () => void
}

let toastTimer: ReturnType<typeof setTimeout> | undefined
let activeRequestId = ''
let progressSubscribed = false
let updateSubscribed = false

export const useAppStore = create<AppState>((set, get) => ({
  view: 'search',
  settings: DEFAULT_SETTINGS,
  profile: null,
  appInfo: null,
  secretStatus: { openai: false },
  update: { state: 'idle', supported: false },
  entry: null,
  partial: null,
  query: '',
  loading: false,
  regenerating: false,
  error: null,
  history: [],
  saved: [],
  toast: null,
  hydrated: false,

  hydrate: async () => {
    if (!progressSubscribed) {
      progressSubscribed = true
      window.ownwords.onLookupProgress((progress) => get().applyLookupProgress(progress))
    }
    if (!updateSubscribed) {
      updateSubscribed = true
      window.ownwords.onUpdateStatus((next) => set({ update: next }))
    }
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

    // The startup check may have finished while the window was still loading.
    // Do not clobber a status that arrived by push in the meantime.
    const seen = get().update
    void window.ownwords.getUpdateStatus().then((update) => {
      if (get().update === seen) set({ update })
    })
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
    const removed = get().saved.find((item) => item.id === id)
    const saved = await window.ownwords.removeSaved(id)
    set({ saved })
    get().showToast(
      'Removed from saved',
      removed
        ? {
            label: 'Undo',
            run: () => {
              void get().saveEntry(removed.input, removed.entry)
            }
          }
        : undefined
    )
    return saved
  },

  removeHistory: async (id) => {
    const history = await window.ownwords.removeHistory(id)
    set({ history })
    return history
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
      regenerating: false,
      partial: null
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
    // A fresh id per lookup: progress from an abandoned stream must not paint
    // over the entry the reader is looking at now.
    activeRequestId = `lookup-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    set({
      query,
      view: 'search',
      loading: true,
      regenerating,
      partial: null,
      error: null
    })
    try {
      const entry = await window.ownwords.lookup(query, {
        ...options,
        requestId: activeRequestId
      })
      const history = await window.ownwords.getHistory()
      set({ entry, loading: false, regenerating: false, partial: null, history })
    } catch (error) {
      set({
        loading: false,
        regenerating: false,
        partial: null,
        error: friendlyError(error) || 'Something went wrong during the lookup.'
      })
    }
  },

  applyLookupProgress: (progress) => {
    if (progress.requestId !== activeRequestId) return
    // A late event can arrive after the invoke has already resolved; never let
    // it repaint a finished card.
    const { loading, regenerating, query } = get()
    if (!loading || regenerating) return
    const next = partialEntry(progress.partial, query)
    if (!next) return
    const current = get().partial
    // Skip renders when nothing new has completed since the last event.
    if (current && JSON.stringify(current) === JSON.stringify(next)) return
    set({ partial: next })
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

  clear: () => set({ query: '', entry: null, partial: null, error: null }),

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

  checkUpdate: async () => {
    set({ update: await window.ownwords.checkForUpdates() })
  },

  downloadUpdate: async () => {
    set({ update: await window.ownwords.downloadUpdate() })
  },

  installUpdate: () => {
    window.ownwords.installUpdate()
  },

  showToast: (message, action) => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: { message, action } })
    // An undo needs enough time to notice and reach for it.
    toastTimer = setTimeout(() => set({ toast: null }), action ? 6000 : 2800)
  },

  dismissToast: () => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: null })
  }
}))
