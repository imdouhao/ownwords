import { useEffect, useRef } from 'react'
import { Loader2, Search, X } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

export function SearchBar(): React.JSX.Element {
  const query = useAppStore((state) => state.query)
  const setQuery = useAppStore((state) => state.setQuery)
  const lookup = useAppStore((state) => state.lookup)
  const clear = useAppStore((state) => state.clear)
  const loading = useAppStore((state) => state.loading)
  const platform = useAppStore((state) => state.appInfo?.platform)

  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const focus = (): void => {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
    window.addEventListener('ownwords:focus-search', focus)
    return () => window.removeEventListener('ownwords:focus-search', focus)
  }, [])

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void lookup()
      }}
    >
      <div
        className={cn(
          'flex h-14 items-center gap-3 rounded-2xl border border-line bg-surface px-4',
          'shadow-[0_1px_0_rgba(255,255,255,0.03),0_8px_24px_-16px_rgba(0,0,0,0.6)]',
          'transition-[border-color,box-shadow] focus-within:border-accent/60 focus-within:ring-4 focus-within:ring-accent-soft'
        )}
      >
        <Search size={18} className="shrink-0 text-faint" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a word, phrase, or sentence…"
          spellCheck={false}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          aria-label="Search a word, phrase, or sentence"
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
        />

        {loading && <Loader2 size={16} className="shrink-0 animate-spin text-accent" />}

        {query.length > 0 && !loading && (
          <button
            type="button"
            onClick={() => {
              clear()
              inputRef.current?.focus()
            }}
            aria-label="Clear search"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-faint transition-colors hover:bg-elevated hover:text-ink"
          >
            <X size={14} />
          </button>
        )}

        <kbd className="shrink-0 rounded-md border border-line bg-elevated px-1.5 py-0.5 font-sans text-[10px] text-faint">
          {platform === 'darwin' ? '⌘ K' : 'Ctrl K'}
        </kbd>
      </div>
    </form>
  )
}
