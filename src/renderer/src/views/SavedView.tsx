import { Bookmark, Plus } from 'lucide-react'

export function SavedView(): React.JSX.Element {
  return (
    <div className="mx-auto w-full max-w-2xl px-6 pb-24 pt-8">
      <p className="text-[10.5px] uppercase tracking-[0.2em] text-accent">Your collection</p>
      <h1 className="mt-1.5 font-display text-[30px] leading-none tracking-[-0.01em]">Saved</h1>

      <div className="mt-8 rounded-2xl border border-dashed border-line/80 p-10 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-elevated text-muted">
          <Bookmark size={20} />
        </span>
        <h2 className="mt-4 font-display text-[19px] text-ink">Your word book lives here</h2>
        <p className="mx-auto mt-2 max-w-xs text-[12.5px] leading-relaxed text-muted">
          Saving entries and a light daily review are planned for milestone 5.
        </p>
        <button
          type="button"
          disabled
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] text-faint"
        >
          <Plus size={13} />
          Save a word
        </button>
      </div>
    </div>
  )
}
