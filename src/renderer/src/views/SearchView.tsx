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

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pb-24">
      <div className="sticky top-0 z-10 -mx-6 bg-bg/85 px-6 pb-4 pt-5 backdrop-blur-md">
        <SearchBar />
      </div>

      <div className="pt-2">
        {loading && <SkeletonCard />}

        {!loading && error && (
          <div className="animate-fade-up rounded-2xl border border-red-400/30 bg-red-400/5 p-5">
            <p className="text-[13px] text-ink">{error}</p>
            <button
              type="button"
              onClick={() => void lookup(query)}
              className="mt-3 rounded-lg border border-line bg-elevated px-3 py-1.5 text-[12px] text-muted transition-colors hover:text-ink"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && entry && <EntryCard entry={entry} />}
        {!loading && !error && !entry && <IdleState />}
      </div>
    </div>
  )
}
