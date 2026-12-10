import { useMemo, useState } from 'react'
import { ArrowUpRight, SearchX, Trash2 } from 'lucide-react'
import { EMPTY_FILTER, filterHistory, isFilterActive } from '@shared/collection'
import type { CollectionFilter } from '@shared/collection'
import { useAppStore } from '@/store/useAppStore'
import { CollectionFilterBar } from '@/components/CollectionFilterBar'
import { cn, relativeTime } from '@/lib/utils'
import type { EntryKind } from '@shared/types'

const KIND_STYLE: Record<EntryKind, string> = {
  word: 'bg-accent-soft text-accent',
  phrase: 'bg-sky-400/10 text-sky-600 dark:text-sky-300',
  sentence: 'bg-violet-400/10 text-violet-600 dark:text-violet-300'
}

export function HistoryView(): React.JSX.Element {
  const history = useAppStore((state) => state.history)
  const lookup = useAppStore((state) => state.lookup)
  const removeHistory = useAppStore((state) => state.removeHistory)
  const hydrate = useAppStore((state) => state.hydrate)

  const [confirmClear, setConfirmClear] = useState(false)
  const [filter, setFilter] = useState<CollectionFilter>(EMPTY_FILTER)

  const visible = useMemo(() => filterHistory(history, filter), [history, filter])
  const filtering = isFilterActive(filter)

  const clearAll = async (): Promise<void> => {
    setConfirmClear(false)
    await window.ownwords.clearHistory()
    await hydrate()
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pb-24 pt-8">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.2em] text-accent">Your trail</p>
          <h1 className="mt-1.5 font-display text-[30px] leading-none tracking-[-0.01em]">History</h1>
        </div>
        {history.length > 0 &&
          (confirmClear ? (
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <span className="text-[11px] text-faint">Clear all history?</span>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg px-2.5 py-1.5 text-[11.5px] text-muted transition-colors hover:bg-elevated hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void clearAll()}
                className="rounded-lg bg-red-400/10 px-2.5 py-1.5 text-[11.5px] text-red-500 transition-colors hover:bg-red-400/20 dark:text-red-300"
              >
                Clear
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] text-faint transition-colors hover:bg-elevated hover:text-ink"
            >
              <Trash2 size={12} />
              Clear all
            </button>
          ))}
      </div>

      {history.length > 0 && (
        <CollectionFilterBar
          filter={filter}
          onChange={(patch) => setFilter((current) => ({ ...current, ...patch }))}
          placeholder="Search what you looked up"
          shown={visible.length}
          total={history.length}
        />
      )}

      <div className={cn(filtering ? 'mt-4' : 'mt-7')}>
        {history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line/80 p-8 text-center">
            <p className="text-[13px] text-muted">Nothing yet. Your lookups will collect here.</p>
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line/80 p-9 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-elevated text-muted">
              <SearchX size={18} />
            </span>
            <p className="mt-3 text-[13px] text-ink">
              {filter.query.trim()
                ? `Nothing you looked up matches “${filter.query.trim()}”`
                : 'Nothing of that kind in your history'}
            </p>
            <button
              type="button"
              onClick={() => setFilter(EMPTY_FILTER)}
              className="mt-2.5 rounded-lg px-2.5 py-1.5 text-[11.5px] text-accent transition-colors hover:bg-accent-soft"
            >
              Clear filter
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-line/60">
            {visible.map((item) => (
              <li key={item.id} className="group flex items-center gap-2 py-3.5">
                <button
                  type="button"
                  onClick={() => void lookup(item.headword)}
                  className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                >
                  <span
                    className={cn(
                      'min-w-[56px] shrink-0 rounded-full px-2 py-0.5 text-center text-[9.5px] uppercase tracking-[0.08em]',
                      KIND_STYLE[item.kind]
                    )}
                  >
                    {item.kind}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] text-ink group-hover:text-accent">
                      {item.headword}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] text-faint">
                    {relativeTime(item.viewedAt)}
                  </span>
                  <ArrowUpRight
                    size={14}
                    className="shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => void removeHistory(item.id)}
                  title="Remove from history"
                  aria-label="Remove from history"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-elevated hover:text-red-400"
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
