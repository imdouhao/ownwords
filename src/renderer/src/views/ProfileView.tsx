import { useEffect, useState } from 'react'
import { Check, Loader2, Plus, RefreshCw, Sparkles, X } from 'lucide-react'
import type { Profile, ProfileDraft } from '@shared/types'
import { useAppStore } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const

const WEIGHT_LABEL: Record<number, string> = {
  1: 'Mild',
  2: 'Key',
  3: 'Core'
}

const inputClass =
  'w-full rounded-lg border border-line bg-elevated px-3 py-2 text-[12.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-accent/60'

function toDraft(profile: Profile): ProfileDraft {
  return {
    name: profile.name,
    interests: profile.interests.map((interest) => ({ ...interest })),
    background: profile.background,
    goals: profile.goals,
    level: profile.level
  }
}

function cleanDraft(draft: ProfileDraft): ProfileDraft {
  return {
    ...draft,
    name: draft.name.trim(),
    interests: draft.interests
      .map((interest) => ({ ...interest, label: interest.label.trim() }))
      .filter((interest) => interest.label.length > 0),
    background: draft.background.trim(),
    goals: draft.goals.trim()
  }
}

function draftKey(draft: ProfileDraft): string {
  return JSON.stringify(cleanDraft(draft))
}

function Card({
  title,
  description,
  children
}: {
  title: string
  description?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <h2 className="text-[13px] font-medium text-ink">{title}</h2>
      {description && <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  )
}

function Label({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span className="text-[11.5px] font-medium text-ink">{children}</span>
}

function Hint({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <p className="mt-1 text-[10.5px] leading-relaxed text-faint">{children}</p>
}

function friendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  return raw
    .replace(/^Error invoking remote method '[^']+':\s*/, '')
    .replace(/^Error:\s*/, '')
    .trim()
}

export function ProfileView(): React.JSX.Element {
  const profile = useAppStore((state) => state.profile)
  const entry = useAppStore((state) => state.entry)
  const saveProfile = useAppStore((state) => state.saveProfile)
  const regenerate = useAppStore((state) => state.regenerate)
  const setView = useAppStore((state) => state.setView)
  const showToast = useAppStore((state) => state.showToast)

  const [form, setForm] = useState<ProfileDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    setForm(toDraft(profile))
  }, [profile?.version])

  if (!profile || !form) {
    return (
      <div className="mx-auto w-full max-w-2xl px-6 pb-24 pt-8">
        <p className="text-[10.5px] uppercase tracking-[0.2em] text-accent">The personal part</p>
        <h1 className="mt-1.5 font-display text-[30px] leading-none tracking-[-0.01em]">Profile</h1>
        <div className="mt-7 flex items-center gap-2 rounded-2xl border border-line bg-surface p-6 text-[12px] text-muted">
          <Loader2 size={13} className="animate-spin" />
          Loading your profile…
        </div>
      </div>
    )
  }

  const initial = toDraft(profile)
  const dirty = draftKey(form) !== draftKey(initial)
  const tooManyInterests = form.interests.length >= 12

  const patchForm = (patch: Partial<ProfileDraft>): void => {
    setSaved(false)
    setError(null)
    setForm((current) => (current ? { ...current, ...patch } : current))
  }

  const patchInterest = (index: number, patch: Partial<ProfileDraft['interests'][number]>): void => {
    setSaved(false)
    setError(null)
    setForm((current) =>
      current
        ? {
            ...current,
            interests: current.interests.map((interest, itemIndex) =>
              itemIndex === index ? { ...interest, ...patch } : interest
            )
          }
        : current
    )
  }

  const addInterest = (): void => {
    if (tooManyInterests) return
    setSaved(false)
    setError(null)
    setForm((current) =>
      current
        ? { ...current, interests: [...current.interests, { label: '', weight: 2 }] }
        : current
    )
  }

  const removeInterest = (index: number): void => {
    setSaved(false)
    setError(null)
    setForm((current) =>
      current
        ? { ...current, interests: current.interests.filter((_, itemIndex) => itemIndex !== index) }
        : current
    )
  }

  const save = async (): Promise<void> => {
    if (saving) return
    const draft = cleanDraft(form)
    setSaving(true)
    setError(null)
    try {
      await saveProfile(draft)
      setSaved(true)
      showToast('Profile saved. New lookups will use it.')
    } catch (saveError) {
      setError(friendlyError(saveError) || 'Could not save the profile.')
    } finally {
      setSaving(false)
    }
  }

  const refreshExamples = (): void => {
    setView('search')
    void regenerate()
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pb-24 pt-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.2em] text-accent">The personal part</p>
          <h1 className="mt-1.5 font-display text-[30px] leading-none tracking-[-0.01em]">Profile</h1>
        </div>
        <span className="rounded-full border border-line/80 px-2.5 py-1 text-[10.5px] text-muted">
          version {profile.version}
        </span>
      </div>
      <p className="mt-3 max-w-xl text-[12.5px] leading-relaxed text-muted">
        These details shape the examples and explanations you get. Nothing is inferred silently:
        only what you write here, plus memory notes you approve, is used.
      </p>

      <div className="mt-7 space-y-4">
        <Card
          title="About you"
          description="The level tunes vocabulary and how much is explained."
        >
          <label className="block">
            <Label>Name (optional)</Label>
            <input
              className={cn(inputClass, 'mt-1.5')}
              value={form.name}
              onChange={(event) => patchForm({ name: event.target.value })}
              placeholder="What should the app call you?"
              maxLength={80}
            />
          </label>

          <div>
            <Label>English level</Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => patchForm({ level })}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-[11.5px] transition-colors',
                    form.level === level
                      ? 'bg-accent text-accent-ink'
                      : 'border border-line/70 text-muted hover:bg-elevated hover:text-ink'
                  )}
                >
                  {level}
                </button>
              ))}
            </div>
            <Hint>Unsure? B2 is a safe default for comfortable reading.</Hint>
          </div>
        </Card>

        <Card
          title="Interests"
          description="Examples draw on these. Weight them so the app knows what matters most."
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10.5px] text-faint">
              {form.interests.length === 0
                ? 'No interests yet — examples will use general situations.'
                : `${form.interests.length} of 12`}
            </span>
            <button
              type="button"
              onClick={addInterest}
              disabled={tooManyInterests}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:text-ink disabled:opacity-50"
            >
              <Plus size={12} />
              Add interest
            </button>
          </div>

          {form.interests.length > 0 && (
            <div className="space-y-2">
              {form.interests.map((interest, index) => (
                <div
                  key={index}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-line/70 bg-elevated/30 p-2"
                >
                  <input
                    className={cn(inputClass, 'min-w-[170px] flex-1')}
                    value={interest.label}
                    onChange={(event) => patchInterest(index, { label: event.target.value })}
                    placeholder="e.g. music production"
                    maxLength={60}
                  />
                  <div className="flex items-center gap-1 rounded-lg border border-line/60 bg-surface p-0.5">
                    {[1, 2, 3].map((weight) => (
                      <button
                        key={weight}
                        type="button"
                        onClick={() => patchInterest(index, { weight })}
                        title={`${WEIGHT_LABEL[weight]} interest`}
                        className={cn(
                          'rounded-md px-2 py-1 text-[10px] transition-colors',
                          interest.weight === weight
                            ? 'bg-accent text-accent-ink'
                            : 'text-faint hover:text-ink'
                        )}
                      >
                        {WEIGHT_LABEL[weight]}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeInterest(index)}
                    title="Remove interest"
                    aria-label="Remove interest"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-faint transition-colors hover:bg-elevated hover:text-red-400"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <Hint>
            “Core” interests shape more examples; “Mild” ones appear occasionally. Leave it empty
            and examples stay general.
          </Hint>
        </Card>

        <Card
          title="Context"
          description="Optional. A sentence or two is enough; these go into every explanation prompt."
        >
          <label className="block">
            <Label>Background</Label>
            <textarea
              className={cn(inputClass, 'mt-1.5 min-h-20 resize-y')}
              value={form.background}
              onChange={(event) => patchForm({ background: event.target.value })}
              placeholder="What you do, what you're studying, the kind of English you need…"
              maxLength={1200}
            />
          </label>
          <label className="block">
            <Label>Goals</Label>
            <textarea
              className={cn(inputClass, 'mt-1.5 min-h-20 resize-y')}
              value={form.goals}
              onChange={(event) => patchForm({ goals: event.target.value })}
              placeholder="e.g. read technical papers comfortably, speak in meetings…"
              maxLength={1200}
            />
          </label>
        </Card>

        <Card
          title="Memory notes"
          description="Coming next: short notes the app proposes after lookups. You approve or reject each one before it is used."
        >
          <div className="flex items-start gap-2 rounded-xl border border-dashed border-line/80 p-3 text-[11px] leading-relaxed text-muted">
            <Sparkles size={13} className="mt-0.5 shrink-0 text-accent" />
            No notes yet. This page will show proposals with Approve and Reject buttons.
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-[11px]">
            {dirty ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                <span className="text-muted">Unsaved changes</span>
              </>
            ) : saved ? (
              <>
                <Check size={13} className="text-emerald-400" />
                <span className="text-muted">Saved</span>
              </>
            ) : (
              <span className="text-faint">Up to date</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void save()}
            disabled={!dirty || saving}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-[12px] text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {saving && <Loader2 size={12} className="animate-spin" />}
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </div>

        {error && (
          <p className="rounded-xl border border-red-400/30 bg-red-400/5 px-4 py-3 text-[11.5px] leading-relaxed text-red-400/90">
            {error}
          </p>
        )}

        {saved && entry && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent-soft/40 p-4">
            <div>
              <p className="text-[12px] font-medium text-ink">The open entry is still the old one</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Refresh only its examples to use this profile now.
              </p>
            </div>
            <button
              type="button"
              onClick={refreshExamples}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] text-muted transition-colors hover:text-ink"
            >
              <RefreshCw size={12} />
              Refresh examples
            </button>
          </div>
        )}
      </div>
    </div>
  )
}