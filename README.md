# Ownwords

A personalised AI dictionary for the desktop. Search a word, phrase, or sentence and get a
detailed explanation whose examples are drawn from your own interests, read aloud by a natural
local voice.

The design plan, and where the build diverged from it, is in [`docs/plan.md`](docs/plan.md).

## Status

**Milestone 6 — packaging.** Lookups go through a local
[Ollama](https://ollama.com) model by default, or any OpenAI-compatible endpoint; every word,
example, and sentence explanation can be read aloud by Kokoro. Entries can be bookmarked and
exported, and the app now builds into desktop packages.

- Keyboard-first search (`Ctrl/Cmd+K` to focus, `Enter` to look up, `Esc` to clear)
- First-run onboarding for interests, level, engine, and voice — skippable and editable later
- Auto-detects a reachable model on first run; Preview is a labelled fallback, not the default face
- Best / Fast Ollama presets; the chosen model stays warm for 30 minutes
- Editable, versioned profile: weighted interests, background, goals, and English level
- Profile changes invalidate cached lookups and offer to refresh the open entry's examples
- Per-provider model memory, so switching Ollama ↔ cloud restores the last model
- Word, phrase, and sentence modes; sentences include short usage exchanges
- Answers stream in: the headword and IPA appear in about a second instead of waiting for the whole entry
- Personalised examples shaped by your profile
- Bookmark any entry; saved snapshots open instantly and work offline
- Filter saved entries and history by text — definitions and collocations included — or by kind
- Export the saved collection as Markdown or JSON
- Regenerate replaces only the examples, avoiding the ones already on screen, for every entry kind
- Related words, collocations, and idioms are clickable and open their own entry
- Local Kokoro voice with per-item playback and a 500 MB audio cache
- GPU-accelerated voice when WebGPU is available, with a WASM fallback
- JSON validation with one automatic repair retry, so sloppy model output still lands
- History persisted locally
- Light, dark, and system themes
- Installers for Linux (AppImage, deb) and Windows (NSIS) built by CI; DMG target configured
  for macOS
- Checks for a newer release after launch, and downloads one only when asked
- Settings reports what the lookup and speech caches hold, and can clear either

The v1 feature set is complete. Next: release polish such as code signing, and final UX passes.

## Download

Prebuilt installers are attached to every tagged release on the
[releases page](https://github.com/imdouhao/ownwords/releases):

| Platform | File |
| --- | --- |
| Windows | `Ownwords-<version>-x64.exe` |
| Linux | `Ownwords-<version>-x86_64.AppImage` or `Ownwords-<version>-amd64.deb` |

These builds are **not code-signed yet**. Windows shows a SmartScreen warning — choose *More
info*, then *Run anyway*. On Linux, `chmod +x` the AppImage before running it.

There are no macOS builds in the releases: the DMG target and CI job are in place, but GitHub
Free provides no macOS runners to private repositories, so that leg is skipped. On a Mac,
`npm run dist:mac` produces the DMG locally.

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
| Alibaba DashScope | `https://dashscope.aliyuncs.com/compatible-mode/v1` (China) or `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` (International) | Qwen models: `qwen3.8-flash`, `qwen3.8-max`, `qwen-plus`, `qwen-turbo`, `qwen-max`. |

For DashScope, choose **OpenAI-compatible**, then use the **Alibaba DashScope** quick setup in
Settings: pick China or International, pick a Qwen model, and paste your API key. `qwen3.8-flash`
is the fastest and works well for the entry schema; `qwen3.8-max` is stronger but slower.
`qwen-plus` is the balanced public model. A custom token-plan gateway can be used by pasting
its base URL into Endpoint.

- **Test connection** checks the endpoint and, for Ollama, whether the selected model is
  installed.
- **Best / Fast presets** (Ollama only): Best uses `qwen2.5:7b` (default); Fast uses
  `qwen2.5:3b`, which must be pulled first (`ollama pull qwen2.5:3b`). Custom tags can still
  be typed into the Model field.
- Ollama requests use `keep_alive: 30m`, so the model stays resident between lookups instead
  of paying the 4–6 s reload after a pause.
- The configured model is warmed in the background as the window opens, so the first lookup
  of a session does not sit behind a cold load (measured at ~10 s on a 7B model).
- Requests use a 4096-token context. That is enough for the prompt plus a full entry, and it
  keeps a 3B model entirely in VRAM; at 8192 the 3B model spilled layers onto the CPU and ran
  slower than the 7B.
- Answers are budgeted: 1–2 senses, 2 examples per word, up to 3 collocations and 4 related
  words, with word limits on definitions, nuance, and etymology. A full entry is ~350 tokens
  instead of ~450, which is roughly 2–3 s faster per lookup at local speeds. **Regenerate**
  still asks for 2–3 fresh examples when you want more.
- Switching models or providers unloads the previous Ollama model. Otherwise a small GPU can
  end up with both resident, pushing the new one partly onto CPU and making it much slower.
- Ollama answers stream. The card paints the headword and IPA in about a second, the first
  sense around three, then examples, collocations, and related words as they close. A partial
  JSON reader ignores any value that is still being written, and the finished answer still goes
  through the same validation and repair. Other providers fall back to a single request.
- For Qwen models, requests include `enable_thinking: false`. Without it, Qwen 3.8 spends
  thousands of reasoning tokens before producing the JSON. If an endpoint rejects the flag,
  the provider retries without it (and then without JSON mode) automatically.
- The API key is encrypted through your OS keyring when one is available (libsecret on
  Linux). Otherwise it is stored in the app config, and the interface says so.
- Keys live only in the Electron user-data folder (`~/.config/ownwords/` on Linux), never in
  the repository. The renderer can save a key but can only read whether one exists; it never
  receives the value back.
- Lookups are cached on disk, so a word you looked up yesterday opens instantly today instead
  of spending another ten seconds of inference. The cache key is provider, model, profile
  version, level, and the normalised input, so changing your model or profile never serves an
  answer written for the old one; answers for an older profile version are dropped. The file is
  `lookup-cache.json` in the app's user-data folder, capped at 300 entries (~300 KB) and deleted
  safely if damaged. **Regenerate** bypasses it and asks for new examples only, leaving the
  definition and everything else as it was.
- Each provider remembers its last model. Switching between Ollama and a cloud endpoint
  restores that provider's model instead of resetting it to a default.

## Personalisation

First launch shows a short, skippable setup: pick a few interests and your level, check the
engine, and choose a voice. Nothing is required, and every choice is editable in Profile and
Settings afterwards.

Edit your profile from the sidebar. Interests carry a weight — Mild, Key, or Core — and
background, goals, and English level all feed the prompt. Recent lookups are passed in as
context too. Saving increments the profile version, so cached lookups are not reused. If an
entry is already open, the app offers to refresh only its examples with the new profile.

Only the profile is used. Nothing is inferred silently.

## Saved and export

Use the bookmark button in an entry header to keep a full snapshot. The **Saved** view opens
snapshots instantly without another model call, and keeps working offline. Remove entries with
the trash button.

**Export** writes the saved collection through the native save dialog:

- **Markdown** — readable definitions, examples, nuance, collocations, etymology, related
  words, and sentence breakdowns.
- **JSON** — the full `SavedEntry` objects with timestamps and complete entry data.

Exports use the saved snapshots, not a fresh lookup.

Local models on modest hardware can take 15–40 seconds for the first answer while the model
loads. The interface shows which model is working.

## Voice

Kokoro runs inside the renderer through `kokoro-js` and `onnxruntime-web`. WebGPU (`fp32`) is
preferred when a hardware adapter is available; otherwise it falls back to WASM (`q8`).

- WebGPU is enabled explicitly on Linux (`--enable-unsafe-webgpu --enable-features=Vulkan`),
  where Chromium keeps it behind a flag. Software SwiftShader adapters are rejected, so a
  machine without real GPU support gets the (slower) WASM path instead.
- The voice model downloads once — on the first play, or from **Settings → Voice → Download
  voice** — with progress shown. The WebGPU `fp32` model is about 326 MB; the WASM `q8` model
  is about 92 MB.
- On the current NVIDIA GPU, fresh speech takes roughly 0.2–1.5 s depending on length, and
  cached replay is about 0.1 s. The first inference after launch pays a one-off shader
  warm-up; opening an entry preloads the model in the background to hide it. On the WASM
  fallback, expect several seconds per clip.
- Play buttons sit on the headword, every example, and each sentence explanation block.
  `Space` plays the current headword; `Esc` stops playback.
- Generated audio is cached in the app's storage, capped at 500 MB, so replays start instantly.
- After the first download everything works offline. The ONNX Runtime WASM assets are served
  locally (`src/renderer/public/ort`), and `scripts/copy-ort.mjs` keeps them in sync with
  `onnxruntime-web` before `dev`, `build`, `start`, and on `install`.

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
(`install-electron`) and copies the matching ONNX Runtime WASM assets for local voice. If the
step is skipped by your npm policy, run them by hand:

```bash
node node_modules/electron/install.js
node scripts/copy-ort.mjs
```

Other scripts:

```bash
npm run build      # typecheck + production build into out/
npm start          # preview the production build
npm run typecheck  # node + renderer type checks
npm test           # vitest, offline and hermetic
npm run test:watch # the same, re-running on save
npm run test:e2e   # builds, then drives the real window with Playwright

npm run pack       # unpacked app in release/ for a quick check
npm run dist:linux # AppImage + deb into release/
npm run dist:win   # NSIS installer (build on Windows)
npm run dist:mac   # DMG (build on macOS)
```

The vitest suite covers the parts that are pure logic: the streaming prefix reader
(`src/shared/partial-entry.ts`), the JSON repair path (`lookup/parse.ts`), prompt assembly
(`lookup/prompt.ts`), and the lookup cache (`main/lookup-cache.ts`, against a temporary
directory). Nothing in it needs Electron, a model, the network, or a display, so it runs in
under a second.

`npm run test:e2e` skips the pure logic and opens the real Electron window instead. It builds
the app, then drives `e2e/smoke.spec.ts` through Playwright against the offline Preview
provider: word, phrase, and sentence lookups, regenerating examples, following a related word,
saving and reopening from Saved, history, `Ctrl+K`/`Esc`, and the theme cycle. The suite runs
with `--user-data-dir` pointed at a throwaway directory, so it never reads or writes the real
profile, keyring, or voice model. It needs a display, so CI runs it under `xvfb-run`.

CI runs `typecheck`, `test`, and the smoke test on every push.

Artifacts land in `release/`, named `Ownwords-<version>-<arch>.<ext>`.

Packaging config and icons live in `electron-builder.yml` and `build/`. The packaged app
keeps the ONNX Runtime WASM assets unpacked from the asar so local voice still works offline.

`.github/workflows/release.yml` builds all three platforms in parallel: `v*` tags publish a
GitHub Release (plus the `latest*.yml` update metadata), while a manual run just attaches the
installers to the workflow run. A tag must match the version in `package.json`, and the workflow
fails the build if it doesn't. `ci.yml` separately runs typecheck and tests on every push.

The macOS leg needs a macOS runner, which GitHub Free only provides to public repositories. On a
private repo the job is skipped unless a `BUILD_MACOS=true` repository variable says one is
available, so a missing runner cannot turn the whole run red.

## Updates

A packaged build checks the GitHub release feed about eight seconds after launch. If a newer
version exists, Settings says so and offers a **Download** button; once the file is on disk the
button becomes **Restart and install**. Nothing downloads on its own — an installer is 100 MB or
more, so it waits to be asked. The startup check is silent unless it finds something; a check you
trigger yourself reports its failures, translated out of updater noise.

Only the AppImage and the NSIS installer can replace themselves. A `.deb` belongs to the system
package manager, and development runs have no feed at all, so both report that instead of
offering a button. Update metadata (`latest.yml`, `latest-linux.yml`) is uploaded by the release
workflow alongside the installers.

Two things stop this working today, both consequences of the repository being private: the feed
needs a token the app does not carry, so checks resolve to "no update feed", and there is no
macOS build to update in the first place.

## How it fits together

```
src/main/       Electron main process
  index.ts      window, lifecycle, maximize state
  ipc.ts        IPC handlers, including window controls
  store.ts      JSON store for settings, profile, history, saved entries, secrets
  export.ts     native save dialog + file writing
  export-format.ts  Markdown and JSON formatters
  secrets.ts    OS keyring encryption for API keys
  autoprovider.ts  first-run detection of a reachable model
  mock.ts       built-in sample entries
  lookup/       prompt assembly, JSON coercion/validation, lookup service
  providers/    Ollama and OpenAI-compatible clients

src/preload/    contextBridge API (the only bridge into the renderer)
src/renderer/   React + Tailwind interface
  lib/tts.ts    Kokoro loading, synthesis, audio cache
  store/useTtsStore.ts  playback state and progress
  public/ort/   local ONNX Runtime WASM assets (generated, gitignored)
src/shared/     zod schemas, types, defaults, API contract
build/          app icons for packaging
electron-builder.yml  Linux/Windows/macOS targets
```

- Explanations and storage happen in the main process; the renderer never sees API keys.
- Model output is coerced into the entry shape, validated with zod, repaired once when
  needed, and cleaned before it reaches the interface.
- TTS runs in the renderer, where WebGPU/Web Audio live. Settings, profile, history, saved
  entries, secrets, the downloaded voice model, and generated audio live in the Electron
  user-data folder (`~/.config/ownwords/` on Linux).

## Local data

Everything is local. Settings, profile, history, and saved entries live in one
`ownwords.json` file in the user-data folder; exports go wherever you choose. The JSON store
keeps v1 free of native modules and is small enough for the data involved; SQLite remains a
later migration. Removing `ownwords.json` resets settings, profile, history, saved entries, and
provider keys.
