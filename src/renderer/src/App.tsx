import { useEffect } from 'react'
import { Sidebar } from '@/components/Sidebar'
import { TitleBar } from '@/components/TitleBar'
import { Toast } from '@/components/Toast'
import { HistoryView } from '@/views/HistoryView'
import { ProfileView } from '@/views/ProfileView'
import { SavedView } from '@/views/SavedView'
import { SearchView } from '@/views/SearchView'
import { SettingsView } from '@/views/SettingsView'
import { applyTheme, watchSystemTheme } from '@/lib/theme'
import { useAppStore } from '@/store/useAppStore'

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT' ||
    target.isContentEditable
  )
}

export default function App(): React.JSX.Element {
  const view = useAppStore((state) => state.view)
  const setView = useAppStore((state) => state.setView)
  const clear = useAppStore((state) => state.clear)
  const showToast = useAppStore((state) => state.showToast)
  const hydrate = useAppStore((state) => state.hydrate)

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
      const mod = event.metaKey || event.ctrlKey

      if (mod && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setView('search')
        requestAnimationFrame(() => window.dispatchEvent(new Event('ownwords:focus-search')))
        return
      }

      if (event.key === 'Escape') {
        const state = useAppStore.getState()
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

      if (event.code === 'Space' && !isEditable(event.target)) {
        const state = useAppStore.getState()
        if (state.entry) {
          event.preventDefault()
          showToast('Local voice arrives in milestone 3')
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setView, clear, showToast])

  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 overflow-y-auto">
          {view === 'search' && <SearchView />}
          {view === 'history' && <HistoryView />}
          {view === 'saved' && <SavedView />}
          {view === 'profile' && <ProfileView />}
          {view === 'settings' && <SettingsView />}
        </main>
      </div>
      <Toast />
    </div>
  )
}
