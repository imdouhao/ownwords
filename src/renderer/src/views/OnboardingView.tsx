import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Loader2,
  PlugZap,
  Plus,
  Volume2,
  X
} from 'lucide-react'
import type { ProfileDraft } from '@shared/types'
import { useAppStore } from '@/store/useAppStore'
import { useTtsStore } from '@/store/useTtsStore'
import { VOICES } from '@/lib/voices'
import { cn, friendlyError } from '@/lib/utils'

const STEPS = ['You', 'Engine', 'Voice', 'Ready']

const SUGGESTED_INTERESTS = [
  'music production',
  'software',
  'science',
  'language learning',
  'fitness',
  'finance',
  'travel',
  'cooking',
  'gaming',
  'design'
]

const WEIGHT_LABEL: Record<number, string> = {
  1: 'Mild',
  2: 'Key',
  3: 'Core'
}

const inputClass =
  'w-full rounded-lg border border-line bg-elevated px-3 py-2 text-[12.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-accent/60'

type TestState =
  | { phase: 'idle' }
  | { phase: 'testing' }
  | { phase: 'done'; ok: boolean; message: string }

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

function StepHead({
  title,
  body
}: {
  title: string
  body: string
}): React.JSX.Element {
  return (
    <div>
      <h1 className="font-display text-[27px] leading-tight tracking-[-0.01em] text-ink">
        {title}
      </h1>
      <p className="mt-2 max-w-lg text-[12.5px] leading-relaxed text-muted">{body}</p>
    </div>
  )
}

export function OnboardingView(): React.JSX.Element {
  const profile = useAppStore((state) => state.profile)
  const settings = useAppStore((state) => state.settings)
  const saveProfile = useAppStore((state) => state.saveProfile)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const showToast = useAppStore((state) => state.showToast)

  const ttsStatus = useTtsStore((state) => state.status)
  const ttsProgress = useTtsStore((state) => state.progress)
  const ttsDevice = useTtsStore((state) => state.device)
  const ttsError = useTtsStore((state) => state.error)
  const preloadVoice = useTtsStore((state) => state.preload)
  const playVoice = useTtsStore((state) => state.play)

  const [step, setStep] = useState(0)
  const [form, setForm] = useState<ProfileDraft | null>(null)
  const [test, setTest] = useState<TestState>({ phase: 'idle' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    setForm({
      name: profile.name,
      interests: profile.interests.map((interest) => ({ ...interest })),
      background: profile.background,
      goals: profile.goals,
      level: profile.level
    })
  }, [profile?.version])

  if (!form) {
    return (
      <div className="flex min-h-full items-center justify-center px-6 py-10">
        <div className="flex items-center gap-2 text-[12px] text-muted">
          <Loader2 size={14} className="animate-spin" />
          Preparing setup…
        </div>
      </div>
    )
  }

  const patchForm = (patch: Partial<ProfileDraft>): void => {
    setError(null)
    setForm((current) => (current ? { ...current, ...patch } : current))
  }

  const patchInterest = (
    index: number,
    patch: Partial<ProfileDraft['interests'][number]>
  ): void => {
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

  const toggleSuggested = (label: string): void => {
    setError(null)
    const exists = form.interests.some(
      (interest) => interest.label.trim().toLowerCase() === label.toLowerCase()
    )
    if (exists) {
      patchForm({
        interests: form.interests.filter(
          (interest) => interest.label.trim().toLowerCase() !== label.toLowerCase()
        )
      })
      return
    }
    if (form.interests.length >= 12) return
    patchForm({ interests: [...form.interests, { label, weight: 2 }] })
  }

  const addInterest = (): void => {
    if (form.interests.length >= 12) return
    patchForm({ interests: [...form.interests, { label: '', weight: 2 }] })
  }

  const removeInterest = (index: number): void => {
    patchForm({ interests: form.interests.filter((_, itemIndex) => itemIndex !== index) })
  }

  const runTest = async (): Promise<void> => {
    setTest({ phase: 'testing' })
    const result = await window.ownwords.testProvider()
    setTest({ phase: 'done', ok: result.ok, message: result.message })
  }

  const finish = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await saveProfile(cleanDraft(form))
      await updateSettings({ onboarded: true })
      showToast('Welcome to Ownwords')
    } catch (finishError) {
      setError(friendlyError(finishError) || 'Could not finish setup.')
    } finally {
      setBusy(false)
    }
  }

  const skip = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await updateSettings({ onboarded: true })
    } catch (skipError) {
      setError(friendlyError(skipError) || 'Could not close setup.')
    } finally {
      setBusy(false)
    }
  }

  const providerLabel =
    settings.provider === 'ollama'
      ? 'Ollama'
      : settings.provider === 'openai'
        ? 'OpenAI-compatible'
        : 'Preview'
  const providerReady = settings.provider !== 'mock'
  const voiceLabel = VOICES.find((voice) => voice.id === settings.voice)?.label ?? settings.voice
  const interestCount = cleanDraft(form).interests.length
  const deviceLabel = ttsDevice === 'webgpu' ? 'WebGPU' : 'WASM (CPU)'

  const stepBody = (): React.JSX.Element => {
    if (step === 0) {
      return (
        <div>
          <StepHead
            title="Make it yours"
            body="Examples and definitions adapt to what you already know and care about. Change any of this later in Profile."
          />

          <div className="mt-6">
            <span className="text-[11.5px] font-medium text-ink">Interests</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SUGGESTED_INTERESTS.map((label) => {
                const active = form.interests.some(
                  (interest) => interest.label.trim().toLowerCase() === label.toLowerCase()
                )
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleSuggested(label)}
                    className={cn(
                      'flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                      active
                        ? 'border-accent/50 bg-accent-soft text-accent'
                        : 'border-line/70 bg-elevated/40 text-muted hover:text-ink'
                    )}
                  >
                    {active && <Check size={10} />}
                    {label}
                  </button>
                )
              })}
            </div>

            {form.interests.length > 0 && (
              <div className="mt-3 space-y-2">
                {form.interests.map((interest, index) => (
                  <div
                    key={index}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-line/70 bg-elevated/30 p-2"
                  >
                    <input
                      className={cn(inputClass, 'min-w-[160px] flex-1')}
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
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-faint hover:bg-elevated hover:text-red-400"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={addInterest}
              disabled={form.interests.length >= 12}
              className="mt-2 flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:text-ink disabled:opacity-50"
            >
              <Plus size={12} />
              Add your own
            </button>
            <p className="mt-2 text-[10px] leading-relaxed text-faint">
              Leave this empty and examples stay general. “Core” interests shape more examples.
            </p>
          </div>

          <div className="mt-6">
            <span className="text-[11.5px] font-medium text-ink">English level</span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => patchForm({ level: level as ProfileDraft['level'] })}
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
            <p className="mt-2 text-[10px] leading-relaxed text-faint">
              B2 is a safe default for comfortable reading.
            </p>
          </div>

          <details className="mt-6 rounded-xl border border-line/60 bg-elevated/20 p-3">
            <summary className="cursor-pointer text-[11px] text-muted">
              Add background and goals (optional)
            </summary>
            <div className="mt-3 space-y-3">
              <textarea
                className={cn(inputClass, 'min-h-16 resize-y')}
                value={form.background}
                onChange={(event) => patchForm({ background: event.target.value })}
                placeholder="What you do, what you're studying, the kind of English you need…"
                maxLength={1200}
              />
              <textarea
                className={cn(inputClass, 'min-h-16 resize-y')}
                value={form.goals}
                onChange={(event) => patchForm({ goals: event.target.value })}
                placeholder="e.g. read technical papers comfortably, speak in meetings…"
                maxLength={1200}
              />
            </div>
          </details>
        </div>
      )
    }

    if (step === 1) {
      return (
        <div>
          <StepHead
            title="Pick your engine"
            body="Ownwords uses a local Ollama model by default. You can also connect an OpenAI-compatible API later."
          />
          <div className="mt-6 rounded-xl border border-line/70 bg-elevated/30 p-4">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  providerReady ? 'bg-emerald-400' : 'bg-amber-400'
                )}
              />
              <p className="text-[12.5px] font-medium text-ink">{providerLabel}</p>
              <span className="ml-auto text-[10.5px] text-faint">{settings.model}</span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              {settings.provider === 'mock'
                ? 'Preview mode uses built-in sample entries. Start Ollama or connect a provider in Settings after setup.'
                : settings.provider === 'ollama'
                  ? 'Local models stay on this machine. The first lookup loads the model.'
                  : 'Your cloud endpoint is configured. Keys stay in the local user-data folder.'}
            </p>
            <button
              type="button"
              onClick={() => void runTest()}
              disabled={test.phase === 'testing'}
              className="mt-3 flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] text-muted transition-colors hover:text-ink disabled:opacity-60"
            >
              {test.phase === 'testing' ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <PlugZap size={12} />
              )}
              {test.phase === 'testing' ? 'Testing…' : 'Test connection'}
            </button>
            {test.phase === 'done' && (
              <span className="mt-3 flex items-center gap-1.5 text-[11px]">
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    test.ok ? 'bg-emerald-400' : 'bg-red-400'
                  )}
                />
                <span className={test.ok ? 'text-muted' : 'text-red-400/90'}>{test.message}</span>
              </span>
            )}
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-faint">
            You can change the provider, model, and endpoint anytime in Settings.
          </p>
        </div>
      )
    }

    if (step === 2) {
      return (
        <div>
          <StepHead
            title="Choose a voice"
            body="Kokoro reads headwords, examples, and sentence explanations aloud. It runs locally and works offline after the model downloads."
          />
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11.5px] font-medium text-ink">Voice</span>
              <select
                className={cn(inputClass, 'mt-1.5')}
                value={settings.voice}
                onChange={(event) => void updateSettings({ voice: event.target.value })}
              >
                {VOICES.map((voice) => (
                  <option key={voice.id} value={voice.id}>
                    {voice.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[11.5px] font-medium text-ink">
                Speed · {settings.speed.toFixed(2)}×
              </span>
              <input
                type="range"
                min={0.7}
                max={1.3}
                step={0.05}
                value={settings.speed}
                onChange={(event) =>
                  void updateSettings({ speed: Number(event.target.value) })
                }
                className="mt-4 w-full accent-[var(--accent)]"
              />
              <p className="mt-2 text-[10px] leading-relaxed text-faint">
                0.70× is useful for new words.
              </p>
            </label>
          </div>

          <div className="mt-4 rounded-xl border border-line/70 bg-elevated/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-[12px] text-ink">
                  <Volume2 size={12} className="text-accent" />
                  Voice model
                </p>
                <p className="mt-1 text-[10.5px] text-faint">
                  {ttsStatus === 'downloading'
                    ? `Downloading · ${ttsProgress}%`
                    : ttsStatus === 'ready'
                      ? `Ready · ${deviceLabel}`
                      : ttsStatus === 'error'
                        ? 'Could not prepare the model.'
                        : 'Not downloaded yet · about 92–326 MB.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  ttsStatus === 'ready'
                    ? void playVoice('Ownwords is ready to read to you.')
                    : void preloadVoice()
                }
                disabled={ttsStatus === 'downloading'}
                className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11px] text-muted transition-colors hover:text-ink disabled:opacity-60"
              >
                {ttsStatus === 'downloading' ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : ttsStatus === 'ready' ? (
                  <Volume2 size={12} />
                ) : (
                  <Download size={12} />
                )}
                {ttsStatus === 'downloading'
                  ? 'Downloading…'
                  : ttsStatus === 'ready'
                    ? 'Test voice'
                    : 'Download voice'}
              </button>
            </div>
            {ttsStatus === 'downloading' && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line/60">
                <div
                  className="h-full rounded-full bg-accent transition-[width]"
                  style={{ width: `${Math.max(2, ttsProgress)}%` }}
                />
              </div>
            )}
            {ttsStatus === 'error' && ttsError && (
              <p className="mt-2 text-[10.5px] leading-relaxed text-red-400/90">{ttsError}</p>
            )}
            <p className="mt-2 text-[10px] leading-relaxed text-faint">
              {ttsStatus === 'ready'
                ? 'Cached locally. Playback needs no network.'
                : 'Downloads once and is cached locally. You can start it later in Settings.'}
            </p>
          </div>
        </div>
      )
    }

    return (
      <div>
        <StepHead
          title="You're set"
          body="Everything here can be changed later. Open the sidebar for Profile, History, and Settings."
        />
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-faint">Profile</p>
            <p className="mt-1 text-[12.5px] text-ink">
              {interestCount > 0
                ? `${interestCount} interest${interestCount === 1 ? '' : 's'}`
                : 'General examples'}
            </p>
            <p className="mt-0.5 text-[10.5px] text-muted">Level {form.level}</p>
          </div>
          <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-faint">Engine</p>
            <p className="mt-1 text-[12.5px] text-ink">{providerLabel}</p>
            <p className="mt-0.5 truncate text-[10.5px] text-muted">{settings.model}</p>
          </div>
          <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-faint">Voice</p>
            <p className="mt-1 text-[12.5px] text-ink">{voiceLabel}</p>
            <p className="mt-0.5 text-[10.5px] text-muted">{settings.speed.toFixed(2)}×</p>
          </div>
          <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
            <p className="text-[10px] uppercase tracking-[0.14em] text-faint">Shortcuts</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
              Ctrl/Cmd K search · Enter look up · Space play · Esc clear
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex h-full w-full max-w-2xl flex-col justify-center px-6 py-6">
      <div className="flex max-h-full min-h-0 flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_1px_0_rgba(255,255,255,0.03),0_18px_50px_-30px_rgba(0,0,0,0.8)]">
        <div className="shrink-0 px-7 pt-7">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              <span className="font-display text-[11px] uppercase tracking-[0.2em] text-muted">
                Ownwords setup
              </span>
            </div>
            <span className="text-[10.5px] text-faint">
              Step {step + 1} of {STEPS.length}
            </span>
          </div>

          <div className="mt-4 flex gap-1.5">
            {STEPS.map((label, index) => (
              <div key={label} className="flex-1">
                <div
                  className={cn(
                    'h-1 rounded-full transition-colors',
                    index <= step ? 'bg-accent' : 'bg-line/70'
                  )}
                />
                <p
                  className={cn(
                    'mt-1.5 hidden text-[9px] uppercase tracking-[0.1em] sm:block',
                    index === step ? 'text-accent' : 'text-faint'
                  )}
                >
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-7 py-6">{stepBody()}</div>

        {error && (
          <p className="mx-7 mb-3 shrink-0 rounded-xl border border-red-400/30 bg-red-400/5 px-3 py-2 text-[11px] leading-relaxed text-red-400/90">
            {error}
          </p>
        )}

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line/70 px-7 py-4">
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => void skip()}
              disabled={busy}
              className="text-[11px] text-faint transition-colors hover:text-ink disabled:opacity-50"
            >
              Skip setup
            </button>
          ) : (
            <span className="text-[10.5px] text-faint">Ready when you are.</span>
          )}

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setStep((current) => current - 1)
                }}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-2 text-[11.5px] text-muted transition-colors hover:text-ink disabled:opacity-50"
              >
                <ArrowLeft size={12} />
                Back
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null)
                  setStep((current) => current + 1)
                }}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-[11.5px] text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                Continue
                <ArrowRight size={12} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void finish()}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-[11.5px] text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                {busy ? 'Saving…' : 'Start looking up'}
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-[10px] leading-relaxed text-faint">
        Everything stays on this machine. You can change all of it later.
      </p>
    </div>
  )
}