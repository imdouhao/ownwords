import { ArrowUpRight, ShieldCheck, Sparkles, Volume2 } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'

const SUGGESTIONS = ['serendipity', 'break the ice', 'attenuate', 'That ship has sailed.']

const FEATURES = [
  { icon: Sparkles, title: 'Examples from your world', body: 'Sentences shaped by your interests, not generic filler.' },
  { icon: Volume2, title: 'Read aloud, locally', body: 'A natural voice on your machine. No account, no upload.' },
  { icon: ShieldCheck, title: 'Private by default', body: 'Lookups stay on this computer unless you connect a cloud model.' }
]

export function IdleState(): React.JSX.Element {
  const lookup = useAppStore((state) => state.lookup)

  return (
    <div className="animate-fade-up pt-10">
      <p className="text-[10.5px] uppercase tracking-[0.2em] text-accent">A dictionary for your life</p>
      <h2 className="mt-3 font-display text-[38px] leading-[1.08] tracking-[-0.02em] text-ink">
        Words, explained
        <br />
        in your terms.
      </h2>
      <p className="mt-3 max-w-md text-[13.5px] leading-relaxed text-muted">
        Search a word, phrase, or sentence. Explanations adapt to what you already know, and every
        entry can be read aloud.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[11px] text-faint">Try</span>
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => void lookup(suggestion)}
            className="group flex items-center gap-1 rounded-full border border-line/70 bg-surface px-3 py-1.5 text-[12px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
          >
            {suggestion}
            <ArrowUpRight
              size={12}
              className="text-faint transition-colors group-hover:text-accent"
            />
          </button>
        ))}
      </div>

      <div className="mt-10 grid gap-3 sm:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-xl border border-line/60 bg-surface/60 p-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-elevated text-accent">
              <Icon size={15} />
            </span>
            <h3 className="mt-3 text-[12.5px] font-medium text-ink">{title}</h3>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
