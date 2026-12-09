import { useEffect } from 'react'
import { PlugZap, Settings2 } from 'lucide-react'
import { SearchBar } from '@/components/SearchBar'
import { EntryCard } from '@/components/EntryCard'
import { IdleState } from '@/components/IdleState'
import { SkeletonCard } from '@/components/SkeletonCard'
import { useAppStore } from '@/store/useAppStore'
import { useTtsStore } from '@/store/useTtsStore'
import { cn } from '@/lib/utils'

export function SearchView(): React.JSX.Element {
  const entry = useAppStore((state) => state.entry)
  const partial = useAppStore((state) => state.partial)
  const loading = useAppStore((state) => state.loading)
  const regenerating = useAppStore((state) => state.regenerating)
  const error = useAppStore((state) => state.error)
  const lookup = useAppStore((state) => state.lookup)
  const query = useAppStore((state) => state.query)
  const settings = useAppStore((state) => state.settings)
  const setView = useAppStore((state) => state.setView)
  const ttsStatus = useTtsStore((state) => state.status)

  // If the voice model is already downloaded, warm it while the reader is
  // looking at the entry, so the first play button doesn't pay init cost.
  useEffect(() => {
    if (entry && ttsStatus === 'ready' && !useTtsStore.getState().loaded) {
      void useTtsStore.getState().preload()
    }
  }, [entry, ttsStatus])

  // A lookup of a related word or collocation should land at the top of the
  // new entry, not wherever the reader had scrolled to.
  useEffect(() => {
    if (!entry) return
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [entry?.headword, query])

  // Jump to the top as soon as the streamed card replaces the skeleton too,
  // without a smooth scroll that would still be running while text streams in.
  useEffect(() => {
    if (!partial) return
    document.querySelector('main')?.scrollTo({ top: 0 })
  }, [partial?.headword])

  const loadingLabel =
    settings.provider === 'mock'
      ? 'Finding an example…'
      : `Asking ${settings.model}… the first answer can take a while.`

  // While a new lookup runs, the previous entry is stale: show the skeleton
  // until the first tokens land. On completion the partial is cleared and the
  // finished entry takes the slot without a remount.
  const displayEntry = partial ?? (loading && !regenerating ? null : entry)
  const streaming = partial !== null && !regenerating

  const unconfigured = settings.provider === 'mock' && settings.autoProvider

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pb-24">
      <div className="sticky top-0 z-10 -mx-6 bg-bg/85 px-6 pb-4 pt-5 backdrop-blur-md">
        <SearchBar />
      </div>

      {unconfigured && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-accent/30 bg-accent-soft/40 p-4">
          <PlugZap size={15} className="mt-0.5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-medium text-ink">You're viewing sample entries</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
              No model is connected yet, so lookups return preview samples. Connect Ollama or an
              OpenAI-compatible API for real explanations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView('settings')}
            className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-[11.5px] text-accent-ink transition-opacity hover:opacity-90"
          >
            Connect
          </button>
        </div>
      )}

      <div className="pt-2">
        {loading && !regenerating && !partial && (
          <>
            <p className="mb-3 text-center text-[11px] text-faint">{loadingLabel}</p>
            <SkeletonCard />
          </>
        )}

        {error && (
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

        {/*
          One card slot for both the streaming preview and the finished entry.
          Keeping it in a single position lets React reuse the DOM node, so the
          card never re-plays its entrance animation when the answer lands.
        */}
        {displayEntry && !error && (
          <div
            className={cn(
              'transition-opacity duration-200',
              regenerating && 'pointer-events-none opacity-50'
            )}
          >
            <EntryCard entry={displayEntry} streaming={streaming} />
          </div>
        )}
        {!loading && !error && !entry && <IdleState />}
      </div>
    </div>
  )
}
