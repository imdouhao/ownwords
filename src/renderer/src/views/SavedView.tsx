import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Bookmark,
  Download,
  FileText,
  Layers,
  Loader2,
  SearchX,
  Table2,
  Trash2
} from 'lucide-react'
import type { EntryKind } from '@shared/types'
import type { ExportFormat } from '@shared/api'
import { EMPTY_FILTER, filterSaved, isFilterActive } from '@shared/collection'
import type { CollectionFilter } from '@shared/collection'
import { useAppStore } from '@/store/useAppStore'
import { CollectionFilterBar } from '@/components/CollectionFilterBar'
import { cn, relativeTime } from '@/lib/utils'

const KIND_STYLE: Record<EntryKind, string> = {
  word: 'bg-accent-soft text-accent',
  phrase: 'bg-sky-400/10 text-sky-600 dark:text-sky-300',
  sentence: 'bg-violet-400/10 text-violet-600 dark:text-violet-300'
}

const EXPORTS: { format: ExportFormat; label: string; icon: typeof FileText }[] = [
  { format: 'markdown', label: 'Markdown', icon: FileText },
  { format: 'json', label: 'JSON', icon: Download },
  { format: 'csv', label: 'CSV', icon: Table2 },
  { format: 'anki', label: 'Anki', icon: Layers }
]

export function SavedView(): React.JSX.Element {
  const saved = useAppStore((state) => state.saved)
  const openSaved = useAppStore((state) => state.openSaved)
  const removeSaved = useAppStore((state) => state.removeSaved)
  const exportSaved = useAppStore((state) => state.exportSaved)

  const [exporting, setExporting] = useState<ExportFormat | null>(null)
  const [filter, setFilter] = useState<CollectionFilter>(EMPTY_FILTER)

  const visible = useMemo(() => filterSaved(saved, filter), [saved, filter])
  const filtering = isFilterActive(filter)

  const runExport = async (format: ExportFormat): Promise<void> => {
    setExporting(format)
    try {
      await exportSaved(format)
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pb-24 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.2em] text-accent">Your collection</p>
          <h1 className="mt-1.5 font-display text-[30px] leading-none tracking-[-0.01em]">Saved</h1>
          <p className="mt-2 text-[11.5px] text-faint">
            {saved.length === 0
              ? 'Entries you bookmark live here.'
              : `${saved.length} saved ${saved.length === 1 ? 'entry' : 'entries'}`}
          </p>
        </div>

        {saved.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {EXPORTS.map(({ format, label, icon: Icon }) => (
              <button
                key={format}
                type="button"
                onClick={() => void runExport(format)}
                disabled={exporting !== null}
                title={`Export as ${label}`}
                className="flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[11.5px] text-muted transition-colors hover:text-ink disabled:opacity-50"
              >
                {exporting === format ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Icon size={12} />
                )}
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {saved.length > 0 && (
        <CollectionFilterBar
          filter={filter}
          onChange={(patch) => setFilter((current) => ({ ...current, ...patch }))}
          placeholder="Search saved words, or any word in a definition"
          shown={visible.length}
          total={saved.length}
        />
      )}

      <div className={cn(filtering ? 'mt-4' : 'mt-7')}>
        {saved.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line/80 p-10 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-elevated text-muted">
              <Bookmark size={20} />
            </span>
            <h2 className="mt-4 font-display text-[19px] text-ink">Nothing saved yet</h2>
            <p className="mx-auto mt-2 max-w-xs text-[12.5px] leading-relaxed text-muted">
              Use the bookmark button on any entry to keep it here. Saved entries work offline and
              can be exported.
            </p>
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line/80 p-9 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-elevated text-muted">
              <SearchX size={18} />
            </span>
            <p className="mt-3 text-[13px] text-ink">
              {filter.query.trim()
                ? `No saved entries match “${filter.query.trim()}”`
                : 'No saved entries of that kind'}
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
            {visible.map((item) => {
              const definition =
                item.entry.senses[0]?.definition ?? item.entry.sentence?.meaning ?? ''
              return (
                <li key={item.id} className="group flex items-center gap-2 py-3.5">
                  <button
                    type="button"
                    onClick={() => openSaved(item.id)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                  >
                    <span
                      className={cn(
                        'min-w-[56px] shrink-0 rounded-full px-2 py-0.5 text-center text-[9.5px] uppercase tracking-[0.08em]',
                        KIND_STYLE[item.entry.kind]
                      )}
                    >
                      {item.entry.kind}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] text-ink group-hover:text-accent">
                        {item.entry.headword}
                      </span>
                      {definition && (
                        <span className="mt-0.5 block truncate text-[11.5px] text-faint">
                          {definition}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-[11px] text-faint">
                      {relativeTime(item.savedAt)}
                    </span>
                    <ArrowUpRight
                      size={14}
                      className="shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeSaved(item.id)}
                    title="Remove from saved"
                    aria-label="Remove from saved"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-elevated hover:text-red-400"
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {saved.length > 0 && (
        <p className="mt-4 text-[10px] leading-relaxed text-faint">
          {filtering && 'Exports still include every saved entry, not only the ones shown. '}
          Exports use the saved snapshots, so they include the examples you saved. Markdown is
          human-readable, JSON keeps the full entry data, CSV is one row per entry, and Anki opens
          as a deck with one card per entry.
        </p>
      )}
    </div>
  )
}