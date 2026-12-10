import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Loader2,
  RefreshCw,
  Sparkles,
  SpellCheck
} from 'lucide-react'
import type { Entry } from '@shared/types'
import { SpeakButton } from '@/components/SpeakButton'
import { useAppStore } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

const KIND_LABEL: Record<Entry['kind'], string> = {
  word: 'Word',
  phrase: 'Phrase',
  sentence: 'Sentence'
}

const KIND_STYLE: Record<Entry['kind'], string> = {
  word: 'border-accent/30 bg-accent-soft text-accent',
  phrase: 'border-sky-400/30 bg-sky-400/10 text-sky-600 dark:text-sky-300',
  sentence: 'border-violet-400/30 bg-violet-400/10 text-violet-600 dark:text-violet-300'
}

const CONFIDENCE_STYLE: Record<string, string> = {
  low: 'bg-amber-400',
  medium: 'bg-sky-400',
  high: 'bg-emerald-400'
}

function SectionLabel({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <h3 className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-faint">{children}</h3>
  )
}

function LookupChip({
  word,
  note,
  disabled,
  onSelect
}: {
  word: string
  note?: string
  disabled?: boolean
  onSelect: (word: string) => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={() => onSelect(word)}
      disabled={disabled}
      title={`Look up “${word}”`}
      className="group inline-flex items-center gap-1.5 rounded-full border border-line/70 bg-elevated/40 px-2.5 py-1 text-[12px] transition-colors hover:border-accent/50 hover:bg-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-60"
    >
      <span className="text-ink transition-colors group-hover:text-accent">{word}</span>
      {note && <span className="text-[10px] text-faint">{note}</span>}
      <ArrowUpRight size={11} className="text-faint transition-colors group-hover:text-accent" />
    </button>
  )
}



export function EntryCard({
  entry,
  streaming = false
}: {
  entry: Entry
  /** True while the model is still writing: the entry is a partial snapshot. */
  streaming?: boolean
}): React.JSX.Element {
  const regenerate = useAppStore((state) => state.regenerate)
  const lookup = useAppStore((state) => state.lookup)
  const loading = useAppStore((state) => state.loading)
  const saved = useAppStore((state) => state.saved)
  const saveEntry = useAppStore((state) => state.saveEntry)
  const removeSaved = useAppStore((state) => state.removeSaved)
  const query = useAppStore((state) => state.query)
  const showToast = useAppStore((state) => state.showToast)
  const isSentence = entry.kind === 'sentence' && entry.sentence

  const queryKey = (query.trim() || entry.headword).toLowerCase()
  const savedItem =
    saved.find((item) => item.id === queryKey) ??
    saved.find(
      (item) =>
        item.entry.headword.toLowerCase() === entry.headword.toLowerCase() &&
        item.entry.kind === entry.kind
    )

  const toggleSave = async (): Promise<void> => {
    try {
      if (savedItem) {
        await removeSaved(savedItem.id)
      } else {
        await saveEntry(query.trim() || entry.headword, entry)
      }
    } catch {
      showToast('Could not update saved words.')
    }
  }

  return (
    <article className="animate-fade-up rounded-3xl border border-line bg-surface p-7 shadow-[0_1px_0_rgba(255,255,255,0.03),0_18px_50px_-30px_rgba(0,0,0,0.8)]">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em]',
            KIND_STYLE[entry.kind]
          )}
        >
          {KIND_LABEL[entry.kind]}
        </span>
        {entry.cefr && (
          <span className="rounded-full border border-line/80 px-2 py-0.5 text-[10.5px] text-muted">
            {entry.cefr}
          </span>
        )}
        {entry.senses[0]?.register && (
          <span className="text-[11px] text-faint">{entry.senses[0].register}</span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {!streaming && (
            <button
              type="button"
              onClick={() => void toggleSave()}
              title={savedItem ? 'Saved — click to remove' : 'Save this entry'}
              aria-label={savedItem ? 'Remove from saved' : 'Save entry'}
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
                savedItem
                  ? 'border-accent/40 bg-accent-soft text-accent'
                  : 'border-line/80 text-muted hover:border-accent/50 hover:bg-accent-soft hover:text-accent'
              )}
            >
              {savedItem ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
            </button>
          )}
          <SpeakButton text={entry.headword} className="h-9 w-9" />
        </div>
      </div>

      <h1
        className={cn(
          'mt-3.5 break-words font-display leading-[1.08] tracking-[-0.015em] text-ink',
          entry.kind === 'sentence' ? 'text-[29px]' : 'text-[40px]'
        )}
      >
        {entry.headword}
      </h1>

      {entry.correction && (
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-accent/25 bg-accent-soft/50 px-3.5 py-2.5">
          <SpellCheck size={13} className="mt-[3px] shrink-0 text-accent" />
          <div className="min-w-0 text-[12px] leading-relaxed">
            <p className="text-[10px] uppercase tracking-[0.14em] text-accent">Corrected</p>
            <p className="mt-1 text-ink">{entry.correction.note}</p>
            <p className="mt-1 text-faint">You typed “{entry.correction.input}”</p>
          </div>
        </div>
      )}

      {(entry.ipa || entry.syllables) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
          {entry.ipa && <span className="font-mono">{entry.ipa}</span>}
          {entry.syllables && (
            <>
              <span className="text-faint/70">·</span>
              <span>{entry.syllables}</span>
            </>
          )}
        </div>
      )}

      {!isSentence && entry.senses.length > 0 && (
        <section className="mt-6 space-y-4">
          {entry.senses.map((sense, index) => (
            <div key={index} className="flex gap-3">
              <span className="mt-[3px] w-14 shrink-0 text-[10.5px] uppercase tracking-[0.12em] text-accent">
                {sense.pos}
              </span>
              <div className="min-w-0">
                <p className="text-[15.5px] leading-[1.65] text-ink">{sense.definition}</p>
                {sense.domain && (
                  <p className="mt-1 text-[11.5px] text-faint">{sense.domain}</p>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {isSentence && entry.sentence && (
        <section className="mt-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <SectionLabel>In plain words</SectionLabel>
              <SpeakButton
                text={entry.sentence.meaning}
                label="the meaning"
                className="h-7 w-7"
                iconSize={13}
              />
            </div>
            <p className="mt-2 text-[16px] leading-[1.6] text-ink">{entry.sentence.meaning}</p>
          </div>
          <div>
            <div className="flex items-center justify-between gap-2">
              <SectionLabel>Tone</SectionLabel>
              <SpeakButton
                text={entry.sentence.tone}
                label="the tone"
                className="h-7 w-7"
                iconSize={13}
              />
            </div>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{entry.sentence.tone}</p>
          </div>
          {entry.sentence.grammar.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <SectionLabel>Grammar</SectionLabel>
                <SpeakButton
                  text={entry.sentence.grammar.join('. ')}
                  label="the grammar notes"
                  className="h-7 w-7"
                  iconSize={13}
                />
              </div>
              <ul className="mt-2 space-y-2">
                {entry.sentence.grammar.map((point) => (
                  <li key={point} className="flex gap-2.5 text-[13.5px] leading-relaxed text-muted">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-accent/70" />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {entry.sentence.idioms.length > 0 && (
            <div>
              <SectionLabel>Idioms inside</SectionLabel>
              <div className="mt-2 flex flex-wrap gap-2">
                {entry.sentence.idioms.map((item) => (
                  <LookupChip
                    key={item}
                    word={item}
                    disabled={loading}
                    onSelect={(word) => void lookup(word)}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {entry.nuance && (
        <section className="mt-6 rounded-xl border border-line/70 bg-elevated/40 p-4">
          <SectionLabel>Nuance</SectionLabel>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{entry.nuance}</p>
        </section>
      )}

      {entry.examples.length > 0 && (
        <section className="mt-7">
          <div className="mb-3 flex items-center justify-between">
            <SectionLabel>Examples</SectionLabel>
            <span className="flex items-center gap-1 text-[10.5px] text-accent">
              <Sparkles size={11} />
              tailored to you
            </span>
          </div>
          <ul className="space-y-1">
            {entry.examples.map((example, index) => (
              <li
                key={example.text}
                className="group -mx-2 flex gap-3 rounded-xl border border-transparent p-2 transition-colors hover:border-line/60 hover:bg-elevated/30"
              >
                <span className="mt-0.5 select-none font-mono text-[10px] text-faint">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] leading-relaxed text-ink">{example.text}</p>
                  {example.why && (
                    <p className="mt-1 text-[11.5px] text-muted/80">{example.why}</p>
                  )}
                </div>
                <SpeakButton
                  text={example.text}
                  label={`example ${index + 1}`}
                  className="h-7 w-7"
                  iconSize={13}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {entry.collocations.length > 0 && (
        <section className="mt-7">
          <SectionLabel>Collocations</SectionLabel>
          <div className="mt-3 flex flex-wrap gap-2">
            {entry.collocations.map((item) => (
              <LookupChip
                key={item}
                word={item}
                disabled={loading}
                onSelect={(word) => void lookup(word)}
              />
            ))}
          </div>
        </section>
      )}

      {entry.etymology && (
        <details className="group mt-7 rounded-xl border border-line/60 bg-elevated/20">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[10.5px] uppercase tracking-[0.14em] text-faint [&::-webkit-details-marker]:hidden">
            <ChevronRight size={13} className="transition-transform group-open:rotate-90" />
            Etymology
            <span className="ml-auto flex items-center gap-1.5 text-[10px] normal-case tracking-normal">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  CONFIDENCE_STYLE[entry.etymology.confidence] ?? 'bg-faint'
                )}
              />
              {entry.etymology.confidence} confidence
            </span>
          </summary>
          <div className="px-4 pb-4 text-[13px] leading-relaxed text-muted">
            {entry.etymology.text}
          </div>
        </details>
      )}

      {entry.related.length > 0 && (
        <section className="mt-7">
          <SectionLabel>Related</SectionLabel>
          <div className="mt-3 flex flex-wrap gap-2">
            {entry.related.map((item) => (
              <LookupChip
                key={`${item.word}-${item.relation}`}
                word={item.word}
                note={item.relation}
                disabled={loading}
                onSelect={(word) => void lookup(word)}
              />
            ))}
          </div>
        </section>
      )}

      <footer className="mt-7 flex items-center justify-between border-t border-line/60 pt-4">
        <span className="flex items-center gap-1.5 text-[11px] text-faint">
          <Sparkles size={12} className="text-accent" />
          Tailored to your profile
        </span>
        {streaming ? (
          <span className="flex items-center gap-1.5 text-[11.5px] text-accent">
            <Loader2 size={12} className="animate-spin" />
            Still writing…
          </span>
        ) : (
          <button
            type="button"
            onClick={() => void regenerate()}
            disabled={loading}
            title="Generate new examples only"
            className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11.5px] text-muted transition-colors hover:bg-elevated hover:text-ink disabled:opacity-50"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : undefined} />
            {loading ? 'Generating…' : 'Regenerate'}
          </button>
        )}
      </footer>
    </article>
  )
}
