import { useAppStore } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

export function TitleBar({ onboarding = false }: { onboarding?: boolean }): React.JSX.Element {
  const appInfo = useAppStore((state) => state.appInfo)
  const settings = useAppStore((state) => state.settings)
  const setView = useAppStore((state) => state.setView)

  const isMac = appInfo?.platform === 'darwin'
  const isMock = settings.provider === 'mock'
  const unconfigured = isMock && settings.autoProvider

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
            className="flex items-center gap-1.5 rounded-full border border-line/70 bg-surface px-2.5 py-1 text-[10.5px] text-muted transition-colors hover:border-line hover:text-ink"
            title={
              unconfigured
                ? 'No model connected — open Settings to connect one'
                : isMock
                  ? 'Preview mode — nothing leaves this machine'
                  : `Using ${settings.model}`
            }
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                unconfigured ? 'bg-amber-400' : isMock ? 'bg-accent' : 'bg-emerald-400'
              )}
            />
            {unconfigured ? 'Connect a model' : isMock ? 'Preview mode' : settings.model}
          </button>
        </div>
      )}
    </header>
  )
}
