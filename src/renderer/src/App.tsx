import { useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Sidebar } from '@/components/Sidebar'
import { TitleBar } from '@/components/TitleBar'
import { Toast } from '@/components/Toast'
import { HistoryView } from '@/views/HistoryView'
import { OnboardingView } from '@/views/OnboardingView'
import { ProfileView } from '@/views/ProfileView'
import { SavedView } from '@/views/SavedView'
import { SearchView } from '@/views/SearchView'
import { SettingsView } from '@/views/SettingsView'
import { applyTheme, watchSystemTheme } from '@/lib/theme'
import { useAppStore } from '@/store/useAppStore'
import { useTtsStore } from '@/store/useTtsStore'

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  )
}

/** Space activates whatever has keyboard focus, so it must not also play audio. */
function isInteractive(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return Boolean(
    target.closest(
      'button, a, input, textarea, select, summary, [contenteditable="true"], [role="button"]'
    )
  )
}

export default function App(): React.JSX.Element {
  const view = useAppStore((state) => state.view)
  const setView = useAppStore((state) => state.setView)
  const clear = useAppStore((state) => state.clear)
  const hydrate = useAppStore((state) => state.hydrate)
  const hydrated = useAppStore((state) => state.hydrated)
  const settings = useAppStore((state) => state.settings)

  const showOnboarding = hydrated && !settings.onboarded

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    return watchSystemTheme(() => {
      const { settings } = useAppStore.getState()
      if (settings.theme === 'system') applyTheme('system')
    })
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const appState = useAppStore.getState()
      if (!appState.hydrated || !appState.settings.onboarded) return

      const mod = event.metaKey || event.ctrlKey

      if (mod && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setView('search')
        requestAnimationFrame(() => window.dispatchEvent(new Event('ownwords:focus-search')))
        return
      }

      if (event.key === 'Escape') {
        const state = useAppStore.getState()
        useTtsStore.getState().stop()
        if (state.query) {
          clear()
          return
        }
        if (state.entry) {
          useAppStore.setState({ entry: null })
          return
        }
        if (isEditable(event.target)) (event.target as HTMLElement).blur()
        return
      }

      if (event.code === 'Space' && !isInteractive(event.target)) {
        const state = useAppStore.getState()
        if (state.entry) {
          event.preventDefault()
          void useTtsStore.getState().play(state.entry.headword)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setView, clear])

  if (!hydrated) {
    return (
      <div className="flex h-full flex-col">
        <TitleBar onboarding={!settings.onboarded} />
        <main className="flex min-h-0 flex-1 items-center justify-center text-faint">
          <Loader2 size={18} className="animate-spin" />
        </main>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <TitleBar onboarding={showOnboarding} />
      <div className="flex min-h-0 flex-1">
        {showOnboarding ? (
          <main className="min-w-0 flex-1 overflow-y-auto">
            <OnboardingView />
          </main>
        ) : (
          <>
            <Sidebar />
            <main className="min-w-0 flex-1 overflow-y-auto">
              {view === 'search' && <SearchView />}
              {view === 'history' && <HistoryView />}
              {view === 'saved' && <SavedView />}
              {view === 'profile' && <ProfileView />}
              {view === 'settings' && <SettingsView />}
            </main>
          </>
        )}
      </div>
      <Toast />
    </div>
  )
}
