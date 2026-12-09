import { Check } from 'lucide-react'
import type { ProviderId, ThemeMode } from '@shared/types'
import { useAppStore } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

const THEMES: { id: ThemeMode; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'system', label: 'System' }
]

const PROVIDERS: { id: ProviderId; label: string; hint: string }[] = [
  { id: 'mock', label: 'Preview', hint: 'Built-in sample entries. No network.' },
  { id: 'ollama', label: 'Ollama', hint: 'Local models on this machine.' },
  { id: 'openai', label: 'OpenAI-compatible', hint: 'OpenAI, OpenRouter, Groq, …' }
]

const DEFAULT_MODEL: Record<ProviderId, string> = {
  mock: 'qwen2.5:7b',
  ollama: 'qwen2.5:7b',
  openai: 'gpt-4o-mini'
}

const VOICES = [
  { id: 'af_bella', label: 'Bella · American, female' },
  { id: 'af_heart', label: 'Heart · American, female' },
  { id: 'am_michael', label: 'Michael · American, male' },
  { id: 'bf_emma', label: 'Emma · British, female' },
  { id: 'bm_george', label: 'George · British, male' }
]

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

const inputClass =
  'w-full rounded-lg border border-line bg-elevated px-3 py-2 text-[12.5px] text-ink outline-none transition-colors placeholder:text-faint focus:border-accent/60'

export function SettingsView(): React.JSX.Element {
  const settings = useAppStore((state) => state.settings)
  const appInfo = useAppStore((state) => state.appInfo)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const setTheme = useAppStore((state) => state.setTheme)

  return (
    <div className="mx-auto w-full max-w-2xl px-6 pb-24 pt-8">
      <p className="text-[10.5px] uppercase tracking-[0.2em] text-accent">Make it yours</p>
      <h1 className="mt-1.5 font-display text-[30px] leading-none tracking-[-0.01em]">Settings</h1>

      <div className="mt-7 space-y-4">
        <Card title="Appearance" description="Ownwords follows your system theme unless you pick one.">
          <div className="flex gap-1 rounded-xl border border-line/70 bg-elevated/50 p-1">
            {THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => void setTheme(theme.id)}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] transition-colors',
                  settings.theme === theme.id
                    ? 'bg-surface text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                )}
              >
                {settings.theme === theme.id && <Check size={11} className="text-accent" />}
                {theme.label}
              </button>
            ))}
          </div>
        </Card>

        <Card
          title="Explanation engine"
          description="Preview uses built-in entries. Connecting a model switches to real explanations in milestone 2."
        >
          <div className="grid gap-2 sm:grid-cols-3">
            {PROVIDERS.map((provider) => (
              <button
                key={provider.id}
                type="button"
                onClick={() =>
                  void updateSettings({
                    provider: provider.id,
                    model: DEFAULT_MODEL[provider.id]
                  })
                }
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left transition-colors',
                  settings.provider === provider.id
                    ? 'border-accent/50 bg-accent-soft'
                    : 'border-line/70 hover:border-line hover:bg-elevated/40'
                )}
              >
                <span className="flex items-center gap-1.5 text-[12px] text-ink">
                  {settings.provider === provider.id && (
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  )}
                  {provider.label}
                </span>
                <span className="mt-1 block text-[10px] leading-relaxed text-faint">
                  {provider.hint}
                </span>
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <Label>Model</Label>
              <input
                className={cn(inputClass, 'mt-1.5')}
                value={settings.model}
                onChange={(event) => void updateSettings({ model: event.target.value })}
                spellCheck={false}
              />
              <Hint>For Ollama, this is the tag shown by `ollama list`.</Hint>
            </label>
            <label className="block">
              <Label>Endpoint</Label>
              <input
                className={cn(inputClass, 'mt-1.5')}
                value={settings.baseUrl}
                onChange={(event) => void updateSettings({ baseUrl: event.target.value })}
                spellCheck={false}
              />
              <Hint>Ollama defaults to localhost:11434.</Hint>
            </label>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-line/60 bg-elevated/30 px-3 py-2 text-[10.5px] text-faint">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            Providers are wired up in milestone 2. Every lookup is currently answered by the sample
            provider.
          </div>
        </Card>

        <Card
          title="Voice"
          description="Kokoro runs locally on your machine. The model downloads once, on first play."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <Label>Voice</Label>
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
              <Hint>Preview only for now — playback lands in milestone 3.</Hint>
            </label>

            <label className="block">
              <Label>Speed · {settings.speed.toFixed(2)}×</Label>
              <input
                type="range"
                min={0.7}
                max={1.3}
                step={0.05}
                value={settings.speed}
                onChange={(event) =>
                  void updateSettings({ speed: Number(event.target.value) })
                }
                className="mt-3 w-full accent-[var(--accent)]"
              />
              <Hint>0.70× is a useful practice speed for new words.</Hint>
            </label>
          </div>
        </Card>

        <Card title="About">
          <dl className="grid grid-cols-2 gap-y-2 text-[11.5px]">
            <dt className="text-faint">Build</dt>
            <dd className="text-muted">Milestone 1 · preview</dd>
            <dt className="text-faint">Version</dt>
            <dd className="text-muted">{appInfo?.version ?? '0.1.0'}</dd>
            <dt className="text-faint">Platform</dt>
            <dd className="text-muted">{appInfo?.platform ?? '—'}</dd>
            <dt className="text-faint">Data</dt>
            <dd className="text-muted">Stored locally in your user data folder</dd>
          </dl>
        </Card>
      </div>
    </div>
  )
}
