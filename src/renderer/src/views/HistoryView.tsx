import { useState } from 'react'
import { ArrowUpRight, Trash2 } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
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
  const hydrate = useAppStore((state) => state.hydrate)

  const [confirmClear, setConfirmClear] = useState(false)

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

      <div className="mt-7">
        {history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line/80 p-8 text-center">
            <p className="text-[13px] text-muted">Nothing yet. Your lookups will collect here.</p>
          </div>
        ) : (
          <ul className="divide-y divide-line/60">
            {history.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => void lookup(item.input)}
                  className="group flex w-full items-center gap-3.5 py-3.5 text-left"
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
                    {item.input.toLowerCase() !== item.headword.toLowerCase() && (
                      <span className="mt-0.5 block truncate text-[11.5px] text-faint">
                        {item.input}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 text-[11px] text-faint">
                    {relativeTime(item.viewedAt)}
                  </span>
                  <ArrowUpRight
                    size={14}
                    className="shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
