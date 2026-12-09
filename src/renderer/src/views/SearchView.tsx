import { Settings2 } from 'lucide-react'
import { SearchBar } from '@/components/SearchBar'
import { EntryCard } from '@/components/EntryCard'
import { IdleState } from '@/components/IdleState'
import { SkeletonCard } from '@/components/SkeletonCard'
import { useAppStore } from '@/store/useAppStore'

export function SearchView(): React.JSX.Element {
  const entry = useAppStore((state) => state.entry)
  const loading = useAppStore((state) => state.loading)
  const error = useAppStore((state) => state.error)
  const lookup = useAppStore((state) => state.lookup)
  const query = useAppStore((state) => state.query)
  const settings = useAppStore((state) => state.settings)
  const setView = useAppStore((state) => state.setView)

  const loadingLabel =
    settings.provider === 'mock'
      ? 'Finding an example…'
      : `Asking ${settings.model}… the first answer can take a while.`

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pb-24">
      <div className="sticky top-0 z-10 -mx-6 bg-bg/85 px-6 pb-4 pt-5 backdrop-blur-md">
        <SearchBar />
      </div>

      <div className="pt-2">
        {loading && (
          <>
            <p className="mb-3 text-center text-[11px] text-faint">{loadingLabel}</p>
            <SkeletonCard />
          </>
        )}

        {!loading && error && (
          <div className="animate-fade-up rounded-2xl border border-red-400/30 bg-red-400/5 p-5">
            <p className="text-[10.5px] uppercase tracking-[0.14em] text-red-400/90">Lookup failed</p>
            <p className="mt-2 text-[13px] leading-relaxed text-ink">{error}</p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void lookup(query)}
                className="rounded-lg border border-line bg-elevated px-3 py-1.5 text-[12px] text-muted transition-colors hover:text-ink"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={() => setView('settings')}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] text-muted transition-colors hover:bg-elevated hover:text-ink"
              >
                <Settings2 size={12} />
                Open settings
              </button>
            </div>
          </div>
        )}

        {!loading && !error && entry && <EntryCard entry={entry} />}
        {!loading && !error && !entry && <IdleState />}
      </div>
    </div>
  )
}
