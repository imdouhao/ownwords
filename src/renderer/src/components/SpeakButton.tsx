import { Loader2, Pause, Volume2 } from 'lucide-react'
import { useTtsStore } from '@/store/useTtsStore'
import { cn } from '@/lib/utils'

export function SpeakButton({
  text,
  label,
  className,
  iconSize = 15
}: {
  text: string
  label?: string
  className?: string
  iconSize?: number
}): React.JSX.Element {
  const play = useTtsStore((state) => state.play)
  const activeText = useTtsStore((state) => state.activeText)
  const phase = useTtsStore((state) => state.phase)

  const trimmed = text.trim()
  const isActive = activeText === trimmed
  const generating = isActive && phase === 'generating'
  const playing = isActive && phase === 'playing'
  const title = generating
    ? 'Generating audio…'
    : playing
      ? `Stop “${label ?? trimmed}”`
      : `Play “${label ?? trimmed}”`

  return (
    <button
      type="button"
      onClick={() => void play(text)}
      title={title}
      aria-label={title}
      aria-busy={generating}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full border border-line/80 text-muted',
        'transition-colors hover:border-accent/50 hover:bg-accent-soft hover:text-accent',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
        (generating || playing) && 'border-accent/40 bg-accent-soft text-accent',
        className
      )}
    >
      {generating ? (
        <Loader2 size={iconSize} className="animate-spin" />
      ) : playing ? (
        <Pause size={iconSize} />
      ) : (
        <Volume2 size={iconSize} />
      )}
    </button>
  )
}