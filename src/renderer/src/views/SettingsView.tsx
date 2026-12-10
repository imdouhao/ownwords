import { useCallback, useEffect, useState } from 'react'
import {
  Check,
  Cloud,
  Database,
  Download,
  Gem,
  KeyRound,
  Loader2,
  PlugZap,
  RefreshCw,
  RotateCcw,
  Trash2,
  Volume2,
  Zap
} from 'lucide-react'
import type { ProviderId, ThemeMode } from '@shared/types'
import type { CacheStats } from '@shared/api'
import { countLabel, formatBytes } from '@shared/format'
import { useAppStore } from '@/store/useAppStore'
import { useTtsStore } from '@/store/useTtsStore'
import { VOICES } from '@/lib/voices'
import { audioCacheStats, clearAudioCache } from '@/lib/tts'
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

const OLLAMA_PRESETS = [
  {
    id: 'best',
    label: 'Best quality',
    model: 'qwen2.5:7b',
    hint: '7B · slower, most accurate'
  },
  {
    id: 'fast',
    label: 'Fast',
    model: 'qwen2.5:3b',
    hint: '3B · quicker, lighter'
  }
] as const

const DASHSCOPE_REGIONS = [
  {
    id: 'cn',
    label: 'Alibaba · China',
    endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1'
  },
  {
    id: 'intl',
    label: 'Alibaba · International',
    endpoint: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1'
  }
] as const

const QWEN_MODELS = [
  { id: 'qwen3.8-flash', label: 'Qwen 3.8 Flash', hint: 'fastest' },
  { id: 'qwen3.8-max', label: 'Qwen 3.8 Max', hint: 'best quality' },
  { id: 'qwen-plus', label: 'Qwen Plus', hint: 'balanced' },
  { id: 'qwen-turbo', label: 'Qwen Turbo', hint: 'fast' },
  { id: 'qwen-max', label: 'Qwen Max', hint: 'strong' }
] as const

type TestState =
  | { phase: 'idle' }
  | { phase: 'testing' }
  | { phase: 'done'; ok: boolean; message: string; models?: string[] }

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

/**
 * One cache row. The button label doubles as the accessible name, so the two
 * rows never read as the same control to a screen reader or a test.
 */
function StorageRow({
  icon,
  title,
  detail,
  action,
  clearing,
  disabled,
  onClear
}: {
  icon: React.ReactNode
  title: string
  detail: string
  action: string
  clearing: boolean
  disabled: boolean
  onClear: () => void
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line/60 bg-elevated text-muted">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] text-ink">{title}</span>
        <span className="block truncate text-[10.5px] text-faint">{detail}</span>
      </span>
      <button
        type="button"
        onClick={onClear}
        disabled={disabled || clearing}
        aria-label={action}
        className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:text-ink disabled:opacity-40"
      >
        {clearing ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
        {clearing ? 'Clearing…' : 'Clear'}
      </button>
    </div>
  )
}

export function SettingsView(): React.JSX.Element {
  const settings = useAppStore((state) => state.settings)
  const appInfo = useAppStore((state) => state.appInfo)
  const secretStatus = useAppStore((state) => state.secretStatus)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const setTheme = useAppStore((state) => state.setTheme)
  const refreshSecretStatus = useAppStore((state) => state.refreshSecretStatus)
  const showToast = useAppStore((state) => state.showToast)
  const update = useAppStore((state) => state.update)
  const checkUpdate = useAppStore((state) => state.checkUpdate)
  const downloadUpdate = useAppStore((state) => state.downloadUpdate)
  const installUpdate = useAppStore((state) => state.installUpdate)

  const ttsStatus = useTtsStore((state) => state.status)
  const ttsProgress = useTtsStore((state) => state.progress)
  const ttsFile = useTtsStore((state) => state.progressFile)
  const ttsDevice = useTtsStore((state) => state.device)
  const ttsError = useTtsStore((state) => state.error)
  const preloadVoice = useTtsStore((state) => state.preload)
  const playVoice = useTtsStore((state) => state.play)

  const [test, setTest] = useState<TestState>({ phase: 'idle' })
  const [keyInput, setKeyInput] = useState('')
  const [encrypted, setEncrypted] = useState<boolean | null>(null)
  const [lookupCache, setLookupCache] = useState<CacheStats | null>(null)
  const [audio, setAudio] = useState<{ clips: number; bytes: number } | null>(null)
  const [clearing, setClearing] = useState<'lookups' | 'audio' | null>(null)

  // Both caches live in different places — one in userData, one in the
  // renderer's Cache Storage — so neither is part of the hydrated store.
  const refreshStorage = useCallback(async () => {
    setAudio(audioCacheStats())
    try {
      setLookupCache(await window.ownwords.getCacheStats())
    } catch {
      // A failed probe leaves the row saying "Checking…" rather than lying.
    }
  }, [])

  useEffect(() => {
    void refreshStorage()
  }, [refreshStorage])

  const clearLookups = async (): Promise<void> => {
    setClearing('lookups')
    try {
      setLookupCache(await window.ownwords.clearLookupCache())
      showToast('Cached explanations cleared')
    } finally {
      setClearing(null)
    }
  }

  const clearAudio = async (): Promise<void> => {
    setClearing('audio')
    try {
      await clearAudioCache()
      setAudio(audioCacheStats())
      showToast('Cached speech cleared')
    } finally {
      setClearing(null)
    }
  }

  const isMock = settings.provider === 'mock'
  const usingCloud = settings.provider === 'openai'
  const endpointKey = usingCloud ? 'openai' : 'ollama'
  const endpoint = settings.endpoints[endpointKey]

  const version = appInfo?.version ?? '—'
  const updating = update.state === 'checking' || update.state === 'downloading'

  const updateTitle =
    update.state === 'checking'
      ? 'Checking for updates…'
      : update.state === 'downloading'
        ? `Downloading ${update.version ?? 'the new version'} · ${update.percent ?? 0}%`
        : update.state === 'available'
          ? `Version ${update.version} is available`
          : update.state === 'ready'
            ? `Version ${update.version} is ready to install`
            : update.state === 'current'
              ? `Version ${version} is the latest`
              : update.state === 'error'
                ? 'The update check did not finish'
                : `Version ${version}`

  const updateHint =
    update.message ??
    (update.state === 'available'
      ? 'Nothing changes until you restart, so you can keep looking words up.'
      : update.state === 'ready'
        ? 'Restarting closes Ownwords and reopens the new version. Saved words and history are kept.'
        : update.state === 'downloading'
          ? 'You can keep using the app while it downloads.'
          : update.supported
            ? 'Checked against the GitHub release feed shortly after launch.'
            : 'Install a newer build from the releases page when one appears.')

  const updateEndpoint = (value: string): void => {
    void updateSettings({ endpoints: { ...settings.endpoints, [endpointKey]: value } })
  }

  const runTest = async (): Promise<void> => {
    setTest({ phase: 'testing' })
    if (usingCloud && keyInput.trim()) {
      const saved = await window.ownwords.saveApiKey(keyInput.trim())
      setEncrypted(saved.encrypted)
      setKeyInput('')
      await refreshSecretStatus()
    }
    const result = await window.ownwords.testProvider()
    setTest({ phase: 'done', ok: result.ok, message: result.message, models: result.models })
  }

  const saveKey = async (): Promise<void> => {
    if (!keyInput.trim()) return
    const saved = await window.ownwords.saveApiKey(keyInput.trim())
    setEncrypted(saved.encrypted)
    setKeyInput('')
    await refreshSecretStatus()
    showToast(saved.encrypted ? 'Key saved to your OS keyring' : 'Key saved in the app config')
  }

  const removeKey = async (): Promise<void> => {
    await window.ownwords.saveApiKey('')
    await refreshSecretStatus()
    setEncrypted(null)
    showToast('API key removed')
  }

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
          description="Preview uses built-in entries. Connect a local or cloud model for real explanations."
        >
          <div className="grid gap-2 sm:grid-cols-3">
            {PROVIDERS.map((provider) => (
              <button
                key={provider.id}
                type="button"
                onClick={() => {
                  setTest({ phase: 'idle' })
                  if (settings.provider === provider.id) return
                  void updateSettings({ provider: provider.id })
                }}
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

          {!isMock && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void runTest()}
                disabled={test.phase === 'testing'}
                className="flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-[11.5px] text-muted transition-colors hover:text-ink disabled:opacity-60"
              >
                {test.phase === 'testing' ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <PlugZap size={12} />
                )}
                {test.phase === 'testing' ? 'Testing…' : 'Test connection'}
              </button>

              {test.phase === 'done' && (
                <span className="flex items-center gap-1.5 text-[11px]">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      test.ok ? 'bg-emerald-400' : 'bg-red-400'
                    )}
                  />
                  <span className={test.ok ? 'text-muted' : 'text-red-400/90'}>
                    {test.message}
                  </span>
                </span>
              )}
            </div>
          )}

          {settings.provider === 'ollama' && (
            <div>
              <Label>Model preset</Label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {OLLAMA_PRESETS.map((preset) => {
                  const active = settings.model === preset.model
                  const Icon = preset.id === 'fast' ? Zap : Gem
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => void updateSettings({ model: preset.model })}
                      className={cn(
                        'flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors',
                        active
                          ? 'border-accent/50 bg-accent-soft'
                          : 'border-line/70 hover:border-line hover:bg-elevated/40'
                      )}
                    >
                      <Icon size={13} className={active ? 'text-accent' : 'text-faint'} />
                      <span className="min-w-0">
                        <span className="block text-[12px] text-ink">{preset.label}</span>
                        <span className="block text-[10px] text-faint">{preset.hint}</span>
                      </span>
                      {active && <Check size={11} className="ml-auto text-accent" />}
                    </button>
                  )
                })}
              </div>
              <Hint>
                Fast uses qwen2.5:3b — install it with `ollama pull qwen2.5:3b`. Custom tags
                can still be typed below.
              </Hint>
            </div>
          )}

          {!isMock && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <Label>Model</Label>
                <input
                  className={cn(inputClass, 'mt-1.5')}
                  value={settings.model}
                  list="provider-models"
                  onChange={(event) => void updateSettings({ model: event.target.value })}
                  spellCheck={false}
                />
                {test.phase === 'done' && test.models && test.models.length > 0 && (
                  <datalist id="provider-models">
                    {test.models.map((model) => (
                      <option key={model} value={model} />
                    ))}
                  </datalist>
                )}
                <Hint>
                  {settings.provider === 'ollama'
                    ? 'For Ollama, this is the tag shown by `ollama list`.'
                    : 'The model name your endpoint expects.'}
                </Hint>
              </label>
              <label className="block">
                <Label>Endpoint</Label>
                <input
                  className={cn(inputClass, 'mt-1.5')}
                  value={endpoint}
                  onChange={(event) => updateEndpoint(event.target.value)}
                  spellCheck={false}
                />
                <Hint>
                  {usingCloud
                    ? 'Base URL ending in /v1 for an OpenAI-compatible API.'
                    : 'Ollama defaults to localhost:11434.'}
                </Hint>
              </label>
            </div>
          )}

          {usingCloud && (
            <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
              <div className="flex items-center gap-1.5">
                <Cloud size={12} className="text-accent" />
                <Label>Alibaba DashScope</Label>
                <span className="ml-auto text-[9.5px] text-faint">OpenAI-compatible</span>
              </div>
              <p className="mt-1 text-[10.5px] leading-relaxed text-faint">
                Pick a region and a Qwen model, then paste your DashScope API key below.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {DASHSCOPE_REGIONS.map((region) => {
                  const active = settings.endpoints.openai === region.endpoint
                  return (
                    <button
                      key={region.id}
                      type="button"
                      onClick={() =>
                        void updateSettings({
                          endpoints: { ...settings.endpoints, openai: region.endpoint },
                          model: settings.model === 'gpt-4o-mini' ? 'qwen-plus' : settings.model
                        })
                      }
                      className={cn(
                        'rounded-xl border px-3 py-2 text-left transition-colors',
                        active
                          ? 'border-accent/50 bg-accent-soft'
                          : 'border-line/70 hover:border-line hover:bg-elevated/40'
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-[11.5px] text-ink">
                        {region.label}
                        {active && <Check size={10} className="text-accent" />}
                      </span>
                      <span className="mt-0.5 block truncate text-[9.5px] text-faint">
                        {region.endpoint}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {QWEN_MODELS.map((model) => {
                  const active = settings.model === model.id
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => void updateSettings({ model: model.id })}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                        active
                          ? 'border-accent/50 bg-accent-soft text-accent'
                          : 'border-line/70 bg-elevated/40 text-muted hover:text-ink'
                      )}
                    >
                      {model.label}{' '}
                      <span className={cn('text-[9.5px]', active ? 'text-accent/80' : 'text-faint')}>
                        {model.hint}
                      </span>
                    </button>
                  )
                })}
              </div>
              <Hint>
                China uses dashscope.aliyuncs.com; International uses dashscope-intl.aliyuncs.com.
                Test connection lists every model your key can use.
              </Hint>
            </div>
          )}

          {usingCloud && (
            <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
              <div className="flex items-center gap-1.5">
                <KeyRound size={12} className="text-accent" />
                <Label>API key</Label>
                {secretStatus.openai && (
                  <span className="ml-auto rounded-full bg-emerald-400/10 px-2 py-0.5 text-[9.5px] text-emerald-500">
                    saved
                  </span>
                )}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="password"
                  className={inputClass}
                  value={keyInput}
                  onChange={(event) => setKeyInput(event.target.value)}
                  placeholder={secretStatus.openai ? '••••••••••••••••  (replace)' : 'sk-…'}
                  spellCheck={false}
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={() => void saveKey()}
                  disabled={!keyInput.trim()}
                  className="shrink-0 rounded-lg bg-accent px-3 py-2 text-[11.5px] text-accent-ink transition-opacity disabled:opacity-40"
                >
                  Save
                </button>
                {secretStatus.openai && (
                  <button
                    type="button"
                    onClick={() => void removeKey()}
                    title="Remove key"
                    className="shrink-0 rounded-lg border border-line px-2.5 text-muted transition-colors hover:text-red-400"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
              <Hint>
                {encrypted === false
                  ? 'No OS keyring was available, so the key is stored in the app config.'
                  : 'Encrypted with your OS keyring when one is available. It never reaches the interface again.'}
              </Hint>
            </div>
          )}

          <div
            className={cn(
              'flex items-center gap-2 rounded-lg border px-3 py-2 text-[10.5px]',
              isMock
                ? 'border-line/60 bg-elevated/30 text-faint'
                : 'border-emerald-400/20 bg-emerald-400/5 text-emerald-600 dark:text-emerald-300'
            )}
          >
            <span
              className={cn('h-1.5 w-1.5 rounded-full', isMock ? 'bg-amber-400' : 'bg-emerald-400')}
            />
            {isMock
              ? 'Preview mode. Every lookup is answered by the built-in sample provider.'
              : `Explanations come from ${settings.model} via ${settings.provider === 'ollama' ? 'Ollama' : endpoint}.`}
          </div>
        </Card>

        <Card
          title="Voice"
          description="Kokoro runs locally on your machine. Download it once; after that it works offline."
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
              <Hint>Used by every play button in the app.</Hint>
            </label>

            <label className="block">
              <Label>Speed · {settings.speed.toFixed(2)}×</Label>
              <input
                type="range"
                min={0.7}
                max={1.3}
                step={0.05}
                value={settings.speed}
                onChange={(event) => void updateSettings({ speed: Number(event.target.value) })}
                className="mt-3 w-full accent-[var(--accent)]"
              />
              <Hint>0.70× is a useful practice speed for new words.</Hint>
            </label>
          </div>

          <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[12px] text-ink">
                  <Volume2 size={12} className="text-accent" />
                  Local voice
                </p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-faint">
                  {ttsStatus === 'downloading'
                    ? `Downloading ${ttsFile?.includes('model_quantized') ? 'voice model' : (ttsFile ?? 'voice model')} · ${ttsProgress}%`
                    : ttsStatus === 'ready'
                      ? `Ready${ttsDevice ? ` · ${ttsDevice === 'webgpu' ? 'WebGPU' : 'WASM (CPU)'}` : ''}`
                      : ttsStatus === 'error'
                        ? 'Could not prepare the voice model.'
                        : 'Not downloaded yet · about 92–326 MB, depending on the device.'}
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
                className="flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-[11.5px] text-muted transition-colors hover:text-ink disabled:opacity-60"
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
                  className="h-full rounded-full bg-accent transition-[width] duration-150"
                  style={{ width: `${Math.max(2, ttsProgress)}%` }}
                />
              </div>
            )}
            {ttsStatus === 'error' && ttsError && (
              <p className="mt-2 text-[10.5px] leading-relaxed text-red-400/90">{ttsError}</p>
            )}
            <p className="mt-2 text-[10px] leading-relaxed text-faint">
              Cached in this app after the first download. Playback needs no network afterwards.
            </p>
          </div>
        </Card>

        <Card
          title="Storage"
          description="Both caches are derived data. Clearing one costs a single regeneration, never a saved word."
        >
          <div className="divide-y divide-line/60 rounded-xl border border-line/70 bg-elevated/30 px-4">
            <StorageRow
              icon={<Database size={12} />}
              title="Cached explanations"
              detail={
                lookupCache
                  ? `${countLabel(lookupCache.entries, 'lookup')} · ${formatBytes(lookupCache.bytes)}`
                  : 'Checking…'
              }
              action="Clear cached explanations"
              clearing={clearing === 'lookups'}
              disabled={!lookupCache || lookupCache.entries === 0}
              onClear={() => void clearLookups()}
            />
            <StorageRow
              icon={<Volume2 size={12} />}
              title="Spoken audio"
              detail={
                audio
                  ? `${countLabel(audio.clips, 'clip')} · ${formatBytes(audio.bytes)}`
                  : 'Checking…'
              }
              action="Clear spoken audio"
              clearing={clearing === 'audio'}
              disabled={!audio || audio.clips === 0}
              onClear={() => void clearAudio()}
            />
          </div>
          <Hint>
            Clearing explanations makes the next lookup a full inference again — several seconds on
            a local model. Your saved words, history, and the downloaded voice model all stay.
          </Hint>
        </Card>

        <Card
          title="Updates"
          description="Ownwords looks for a newer build shortly after launch. Downloading is always your call."
        >
          <div className="rounded-xl border border-line/70 bg-elevated/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[12px] text-ink">
                  <RefreshCw size={12} className="text-accent" />
                  {updateTitle}
                </p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-faint">{updateHint}</p>
              </div>

              {update.state === 'available' && (
                <button
                  type="button"
                  onClick={() => void downloadUpdate()}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-[11.5px] text-muted transition-colors hover:text-ink"
                >
                  <Download size={12} />
                  Download
                </button>
              )}

              {update.state === 'ready' && (
                <button
                  type="button"
                  onClick={installUpdate}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[11.5px] text-accent-ink transition-opacity hover:opacity-90"
                >
                  <RotateCcw size={12} />
                  Restart and install
                </button>
              )}

              {updating && (
                <button
                  type="button"
                  disabled
                  className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-[11.5px] text-muted opacity-60"
                >
                  <Loader2 size={12} className="animate-spin" />
                  {update.state === 'checking' ? 'Checking…' : 'Downloading…'}
                </button>
              )}

              {update.supported &&
                !updating &&
                update.state !== 'available' &&
                update.state !== 'ready' && (
                  <button
                    type="button"
                    onClick={() => void checkUpdate()}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-elevated px-3 py-1.5 text-[11.5px] text-muted transition-colors hover:text-ink"
                  >
                    <RefreshCw size={12} />
                    {update.state === 'current' ? 'Check again' : 'Check for updates'}
                  </button>
                )}
            </div>

            {update.state === 'downloading' && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line/60">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-150"
                  style={{ width: `${Math.max(2, update.percent ?? 0)}%` }}
                />
              </div>
            )}
          </div>
        </Card>

        <Card title="About">
          <dl className="grid grid-cols-2 gap-y-2 text-[11.5px]">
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
