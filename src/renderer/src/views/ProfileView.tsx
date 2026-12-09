import { Sparkles } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

export function ProfileView(): React.JSX.Element {
  const profile = useAppStore((state) => state.profile)

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pb-24 pt-8">
      <p className="text-[10.5px] uppercase tracking-[0.2em] text-accent">The personal part</p>
      <h1 className="mt-1.5 font-display text-[30px] leading-none tracking-[-0.01em]">Profile</h1>

      <div className="mt-7 rounded-2xl border border-line bg-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-medium text-ink">What explanations adapt to</h2>
          <span className="rounded-full border border-line/80 px-2 py-0.5 text-[10.5px] text-muted">
            level {profile?.level ?? '—'}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(profile?.interests ?? []).map((interest) => (
            <span
              key={interest.label}
              className="inline-flex items-center gap-2 rounded-full border border-line/70 bg-elevated/50 px-2.5 py-1 text-[12px] text-ink"
            >
              {interest.label}
              <span className="flex gap-0.5">
                {Array.from({ length: 3 }).map((_, index) => (
                  <span
                    key={index}
                    className={
                      index < interest.weight
                        ? 'h-1 w-1 rounded-full bg-accent'
                        : 'h-1 w-1 rounded-full bg-line'
                    }
                  />
                ))}
              </span>
            </span>
          ))}
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <h3 className="text-[10.5px] uppercase tracking-[0.14em] text-faint">Background</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
              {profile?.background || 'Not filled in yet.'}
            </p>
          </div>
          <div>
            <h3 className="text-[10.5px] uppercase tracking-[0.14em] text-faint">Goals</h3>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
              {profile?.goals || 'Not filled in yet.'}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-dashed border-line/80 p-5">
        <div className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
          <Sparkles size={13} className="text-accent" />
          Profile editing and memory notes arrive in milestone 4
        </div>
        <ol className="mt-3 space-y-2 text-[12px] leading-relaxed text-muted">
          <li>1. You write down what you care about, and how deep your English goes.</li>
          <li>2. As you look words up, the app proposes short notes about you.</li>
          <li>3. Only notes you approve are used, and you can delete any of them.</li>
        </ol>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {LEVELS.map((level) => (
          <span
            key={level}
            className={
              level === profile?.level
                ? 'rounded-md bg-accent px-2 py-1 text-[11px] text-accent-ink'
                : 'rounded-md border border-line/70 px-2 py-1 text-[11px] text-faint'
            }
          >
            {level}
          </span>
        ))}
      </div>
    </div>
  )
}
