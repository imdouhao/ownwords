# Ownwords

A personalised AI dictionary for the desktop. Search a word, phrase, or sentence and get a
detailed explanation whose examples are drawn from your own interests, read aloud by a natural
local voice.

The plan lives in `~/.opencode/plan/ownwords-plan.md`.

## Status

**Milestone 1 — scaffold and mock provider.** The full interface is in place and every lookup is
answered by a built-in sample provider, so it runs with no model, no network, and no API key.

- Keyboard-first search (`Ctrl/Cmd+K` to focus, `Enter` to look up, `Esc` to clear)
- Word, phrase, and sentence modes
- Personalised-example layout with play controls
- History persisted locally
- Light, dark, and system themes
- Typed IPC between renderer and main, with the API surface in `src/shared/api.ts`

Next: milestone 2 wires real providers (Ollama first, then any OpenAI-compatible endpoint).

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
  ipc.ts        IPC handlers, mock lookup, title bar theming
  store.ts      JSON store for settings, profile, history
  mock.ts       built-in sample entries

src/preload/    contextBridge API (the only bridge into the renderer)
src/renderer/   React + Tailwind interface
src/shared/     zod schemas, types, defaults, API contract
```

- Explanations and storage happen in the main process; the renderer never sees API keys.
- The renderer owns nothing yet that needs native modules, which keeps the build simple.
- Settings, profile, and history live in the Electron user-data folder
  (`~/.config/ownwords/ownwords.json` on Linux).

## Local data

Everything is local in this milestone. Removing `ownwords.json` resets settings, profile, and
history.
