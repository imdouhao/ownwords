import {
  Bookmark,
  History as HistoryIcon,
  Monitor,
  Moon,
  Search,
  Settings2,
  Sun,
  UserRound
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAppStore, type View } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

const NAV: { id: View; label: string; icon: LucideIcon }[] = [
  { id: 'search', label: 'Look up', icon: Search },
  { id: 'history', label: 'History', icon: HistoryIcon },
  { id: 'saved', label: 'Saved', icon: Bookmark },
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'settings', label: 'Settings', icon: Settings2 }
]

const THEME_ORDER = ['dark', 'light', 'system'] as const

function ThemeIcon({ mode }: { mode: (typeof THEME_ORDER)[number] }): React.JSX.Element {
  if (mode === 'dark') return <Moon size={17} />
  if (mode === 'light') return <Sun size={17} />
  return <Monitor size={17} />
}

export function Sidebar(): React.JSX.Element {
  const view = useAppStore((state) => state.view)
  const setView = useAppStore((state) => state.setView)
  const theme = useAppStore((state) => state.settings.theme)
  const setTheme = useAppStore((state) => state.setTheme)

  const cycleTheme = (): void => {
    const index = THEME_ORDER.indexOf(theme)
    const next = THEME_ORDER[(index + 1) % THEME_ORDER.length]
    void setTheme(next)
  }

  return (
    <nav className="flex w-[68px] shrink-0 flex-col items-center border-r border-line/70 py-4">
      <div className="flex flex-col items-center gap-1.5">
        {NAV.map(({ id, label, icon: Icon }) => {
          const active = view === id
          return (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              onClick={() => setView(id)}
              className={cn(
                'relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                active
                  ? 'bg-elevated text-accent'
                  : 'text-faint hover:bg-elevated/60 hover:text-ink'
              )}
            >
              {active && (
                <span className="absolute -left-[14px] h-5 w-[2px] rounded-full bg-accent" />
              )}
              <Icon size={18} strokeWidth={1.9} />
            </button>
          )
        })}
      </div>

      <div className="mt-auto">
        <button
          type="button"
          onClick={cycleTheme}
          title={`Theme: ${theme}`}
          aria-label={`Theme: ${theme}. Click to change.`}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-faint transition-colors hover:bg-elevated/60 hover:text-ink"
        >
          <ThemeIcon mode={theme} />
        </button>
      </div>
    </nav>
  )
}
