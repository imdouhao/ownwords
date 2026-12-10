import { useEffect, useState } from 'react'
import { Copy, Minus, Square, X } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

function WindowControls(): React.JSX.Element {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    let active = true
    void window.ownwords.getWindowState().then((state) => {
      if (active) setMaximized(state.maximized)
    })
    // TitleBar lives for the whole app lifetime, so registering once is safe;
    // the preload subscription deliberately returns no unsubscriber.
    window.ownwords.onWindowState((state) => setMaximized(state.maximized))
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="no-drag absolute inset-y-0 right-0 flex">
      <button
        type="button"
        onClick={() => window.ownwords.windowMinimize()}
        title="Minimize"
        aria-label="Minimize"
        className="flex w-11 items-center justify-center text-muted transition-colors hover:bg-elevated hover:text-ink"
      >
        <Minus size={15} strokeWidth={1.8} />
      </button>
      <button
        type="button"
        onClick={() => window.ownwords.windowToggleMaximize()}
        title={maximized ? 'Restore' : 'Maximize'}
        aria-label={maximized ? 'Restore' : 'Maximize'}
        className="flex w-11 items-center justify-center text-muted transition-colors hover:bg-elevated hover:text-ink"
      >
        {maximized ? (
          <Copy size={12} strokeWidth={1.8} />
        ) : (
          <Square size={11} strokeWidth={1.8} />
        )}
      </button>
      <button
        type="button"
        onClick={() => window.ownwords.windowClose()}
        title="Close"
        aria-label="Close"
        className="flex w-11 items-center justify-center text-muted transition-colors hover:bg-red-500 hover:text-white"
      >
        <X size={15} strokeWidth={1.8} />
      </button>
    </div>
  )
}

export function TitleBar({ onboarding = false }: { onboarding?: boolean }): React.JSX.Element {
  const appInfo = useAppStore((state) => state.appInfo)
  const settings = useAppStore((state) => state.settings)
  const secretStatus = useAppStore((state) => state.secretStatus)
  const setView = useAppStore((state) => state.setView)

  // appInfo arrives after hydration; fall back to the user agent so the wrong
  // controls never flash on macOS for a frame.
  const isMac = appInfo
    ? appInfo.platform === 'darwin'
    : navigator.userAgent.includes('Macintosh')
  const isMock = settings.provider === 'mock'
  const unconfigured = isMock && settings.autoProvider
  const needsKey = settings.provider === 'openai' && !secretStatus.openai
  const attention = unconfigured || needsKey

  return (
    <header
      className={cn(
        'drag-region relative z-20 flex h-11 shrink-0 items-center border-b border-line/70',
        isMac ? 'pl-24 pr-4' : 'pl-4 pr-40'
      )}
    >
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-3 w-3 items-center justify-center">
          <span className="absolute h-3 w-3 rounded-full bg-accent/25" />
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
        </span>
        <span className="font-display text-[12px] uppercase tracking-[0.2em] text-muted">
          Ownwords
        </span>
      </div>

      {!onboarding && (
        <div className="no-drag ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView('settings')}
            className="flex max-w-[220px] items-center gap-1.5 rounded-full border border-line/70 bg-surface px-2.5 py-1 text-[10.5px] text-muted transition-colors hover:border-line hover:text-ink"
            title={
              unconfigured
                ? 'No model connected — open Settings to connect one'
                : needsKey
                  ? 'No API key saved — open Settings to add one'
                  : isMock
                    ? 'Preview mode — nothing leaves this machine'
                    : `Using ${settings.model}`
            }
          >
            <span
              className={cn(
                'h-1.5 w-1.5 shrink-0 rounded-full',
                attention ? 'bg-amber-400' : isMock ? 'bg-accent' : 'bg-emerald-400'
              )}
            />
            <span className="min-w-0 truncate">
              {unconfigured ? 'Connect a model' : isMock ? 'Preview mode' : settings.model}
            </span>
          </button>
        </div>
      )}

      {!isMac && <WindowControls />}
    </header>
  )
}
