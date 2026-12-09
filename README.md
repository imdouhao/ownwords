# Ownwords

A personalised AI dictionary for the desktop. Search a word, phrase, or sentence and get a
detailed explanation whose examples are drawn from your own interests, read aloud by a natural
local voice.

The plan lives in `~/.opencode/plan/ownwords-plan.md`.

## Status

**Milestone 2 — real explanation engines.** Lookups now go through a local
[Ollama](https://ollama.com) model by default, or any OpenAI-compatible endpoint, while the
built-in preview provider stays available for trying the interface with no setup.

- Keyboard-first search (`Ctrl/Cmd+K` to focus, `Enter` to look up, `Esc` to clear)
- Auto-detects a reachable model on first run; Preview is a labelled fallback, not the default face
- Word, phrase, and sentence modes; sentences include short usage exchanges
- Personalised examples shaped by your profile
- Regenerate replaces only the examples, avoiding the ones already on screen, for every entry kind
- JSON validation with one automatic repair retry, so sloppy model output still lands
- History persisted locally
- Light, dark, and system themes

Next: milestone 3 adds local Kokoro pronunciation.

## Providers

On first launch Ownwords probes for a reachable Ollama (or a configured OpenAI-compatible
endpoint) and switches to it automatically. Preview is only the safety net when nothing
answers, and the interface says so with a "Connect a model" notice. A provider you pick by
hand in Settings is never overridden.

Pick one in **Settings → Explanation engine**:

| Provider | Default endpoint | Notes |
| --- | --- | --- |
| Preview | none | Built-in sample entries, no network or model. |
| Ollama | `http://localhost:11434` | Local models. Pull one first, e.g. `ollama pull qwen2.5:7b`. |
| OpenAI-compatible | `https://api.openai.com/v1` | OpenAI, OpenRouter, Groq, LM Studio, and friends. |

- **Test connection** checks the endpoint and, for Ollama, whether the selected model is
  installed.
- The API key is encrypted through your OS keyring when one is available (libsecret on
  Linux). Otherwise it is stored in the app config, and the interface says so.
- Keys never reach the renderer; all model calls run in the main process.
- Lookups are cached in memory. **Regenerate** asks for new examples only and updates that
  cached entry, leaving the definition and everything else as it was.

Local models on modest hardware can take 15–40 seconds for the first answer while the model
loads. The interface shows which model is working.

## Requirements

- Node.js 22 or newer
- npm
- Linux (primary), macOS, or Windows

## Run

```bash
npm install
npm run dev
```

`npm install` also downloads the Electron binary through the `postinstall` hook
(`install-electron`). If that step is skipped by your npm policy, run it by hand:

```bash
node node_modules/electron/install.js
```

Other scripts:

```bash
npm run build      # typecheck + production build into out/
npm start          # preview the production build
npm run typecheck  # node + renderer type checks
```

## How it fits together

```
src/main/       Electron main process
  index.ts      window, lifecycle, title bar
  ipc.ts        IPC handlers and title bar theming
  store.ts      JSON store for settings, profile, history, secrets
  secrets.ts    OS keyring encryption for API keys
  mock.ts       built-in sample entries
  lookup/       prompt assembly, JSON coercion/validation, lookup service
  providers/    Ollama and OpenAI-compatible clients

src/preload/    contextBridge API (the only bridge into the renderer)
src/renderer/   React + Tailwind interface
src/shared/     zod schemas, types, defaults, API contract
```

- Explanations and storage happen in the main process; the renderer never sees API keys.
- Model output is coerced into the entry shape, validated with zod, repaired once when
  needed, and cleaned before it reaches the interface.
- Settings, profile, history, and secrets live in the Electron user-data folder
  (`~/.config/ownwords/ownwords.json` on Linux).

## Local data

Everything is local. Removing `ownwords.json` resets settings, profile, history, and saved
provider keys.
