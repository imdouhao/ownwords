import { Search, X } from 'lucide-react'
import type { CollectionFilter, CollectionFilterKind } from '@shared/collection'
import { COLLECTION_FILTERS } from '@shared/collection'
import { cn } from '@/lib/utils'

const KIND_LABELS: Record<CollectionFilterKind, string> = {
  all: 'All',
  word: 'Words',
  phrase: 'Phrases',
  sentence: 'Sentences'
}

/**
 * One filter bar for Saved and History. Both lists are searched the same way,
 * so they share the control rather than each growing its own variant.
 */
export function CollectionFilterBar({
  filter,
  onChange,
  placeholder,
  shown,
  total
}: {
  filter: CollectionFilter
  onChange: (patch: Partial<CollectionFilter>) => void
  placeholder: string
  shown: number
  total: number
}): React.JSX.Element {
  const filtering = filter.query.trim().length > 0 || filter.kind !== 'all'

  return (
    <div className="mt-6 space-y-2.5">
      <div className="relative">
        <Search
          size={13}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
        />
        <input
          type="text"
          aria-label={placeholder}
          placeholder={placeholder}
          value={filter.query}
          onChange={(event) => onChange({ query: event.target.value })}
          spellCheck={false}
          autoComplete="off"
          className="w-full rounded-xl border border-line bg-elevated py-2 pl-9 pr-9 text-[12.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-accent/60"
        />
        {filter.query.length > 0 && (
          <button
            type="button"
            onClick={() => onChange({ query: '' })}
            title="Clear search"
            aria-label="Clear search"
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-faint transition-colors hover:bg-surface hover:text-ink"
          >
            <X size={12} />
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {COLLECTION_FILTERS.map((kind) => {
          const active = filter.kind === kind
          return (
            <button
              key={kind}
              type="button"
              onClick={() => onChange({ kind })}
              aria-pressed={active}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[10.5px] transition-colors',
                active
                  ? 'border-accent/50 bg-accent-soft text-accent'
                  : 'border-line/70 text-muted hover:border-line hover:text-ink'
              )}
            >
              {KIND_LABELS[kind]}
            </button>
          )
        })}

        {filtering && (
          <span className="ml-auto text-[10.5px] text-faint">
            {shown} of {total}
          </span>
        )}
      </div>
    </div>
  )
}
