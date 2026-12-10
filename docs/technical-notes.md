# Implementation notes

Detail that used to live in the README. It is about how the build behaves rather than how to use
it, so it sits here. Design reasoning — the plan, and where the build diverged from it — is in
[`plan.md`](plan.md).

## Providers

- Ollama requests use `keep_alive: 30m`, so the model stays resident between lookups instead of
  paying the 4–6 s reload after a pause.
- The configured model is warmed in the background as the window opens, so the first lookup of a
  session does not sit behind a cold load (measured at ~10 s on a 7B model).
- Requests use a 4096-token context. That is enough for the prompt plus a full entry, and it keeps
  a 3B model entirely in VRAM; at 8192 the 3B model spilled layers onto the CPU and ran slower than
  the 7B.
- Answers are budgeted: 1–2 senses, 2 examples per word, up to 3 collocations and 4 related words,
  with word limits on definitions, nuance, and etymology. A full entry is ~350 tokens instead of
  ~450, which is roughly 2–3 s faster per lookup at local speeds. **Regenerate** still asks for 2–3
  fresh examples when you want more.
- Switching models or providers unloads the previous Ollama model. Otherwise a small GPU can end up
  with both resident, pushing the new one partly onto CPU and making it much slower.
- For Qwen models, requests disable thinking: `enable_thinking: false` on OpenAI-compatible
  endpoints, and `think: false` on Ollama. Ollama 0.12.5 turns thinking on by default for hybrid
  models and ignores `/no_think` in the prompt, so without the field a Qwen 3 lookup spends its
  900-token budget on a reasoning trace before the JSON starts. If an endpoint rejects the flag,
  both providers retry without it — the OpenAI client then also retries without JSON mode.
- The default local model is `qwen3:8b`. On the same prompt and an 8 GB card it answered every
  entry in the smoke set, corrected “It's raining cats and lions” to “cats and dogs” where
  `qwen2.5:7b` defined the typo as if it were real, and averaged 6.2 s per lookup against 5.5 s —
  about a second for the corrections that matter. It holds 5.4 GB of VRAM at 4096 context.
- Each provider remembers its last model. Switching between Ollama and a cloud endpoint restores
  that provider's model instead of resetting it to a default.

## Streaming

Ollama answers stream. The card paints the headword and IPA in about a second, the first sense
around three, then examples, collocations, and related words as they close. A partial JSON reader
(`src/shared/partial-entry.ts`) ignores any value that is still being written, and the finished
answer still goes through the same validation and repair. Other providers fall back to a single
request.

## Corrections

A lookup is answered for the expression the reader meant, not always the one they typed. `Entry`
carries an optional `correction: {input, note}`: `input` is the query itself, filled by the main
process so no model can rewrite history, and `note` is the model's one-line explanation of the change.
`headword` is the standard form. The card shows the note above the headword, the saved list keeps
`headword`, and history stores only `headword`: a mistyped lookup and the corrected wording are one
row, with no trace of the typo and no correction note.

Four rules keep it honest:

- A correction is dropped when `headword` is the reader's wording up to case, punctuation, and
  spacing (`samePhrase` in `src/shared/phrase.ts`), so a lookup that changed nothing announces
  nothing.
- A model that changes the headword but writes no note gets no banner. Silent normalisation is
  common, and inventing a note for it would claim a correction that may not be one.
- The prompt says the same thing twice: once as a "step one" block ahead of the rules, once inside
  them. This is measured, not accidental. `qwen2.5:7b` knows “the whole nine yards” when asked
  directly, yet defines “the whole ten yards” as if it were real English with either half of the
  instruction alone; both together fix it. Removing the repetition brings the bug back.
- `FORMAT_VERSION` in `lookup-cache.ts` is 2. Answers cached under version 1 were written to the old
  instructions and would keep serving a definition for wording nobody uses.

A correction is only as good as the model behind it. `qwen2.5:3b` asked for the standard form of
“the whole ten yards” answers “the whole yard” — confidently wrong. That is why the banner always
repeats the wording the reader typed: a bad correction is visible as a claim about two strings
rather than a silent rewrite of the question.

## Lookup cache

Lookups are cached on disk, so a word looked up yesterday opens instantly today instead of spending
another ten seconds of inference. The key is provider, model, profile version, level, and the
normalised input, so changing your model or profile never serves an answer written for the old one;
answers for an older profile version are dropped on startup. The file is `lookup-cache.json` in the
app's user-data folder, capped at 300 entries (~300 KB) and deleted safely if damaged — a broken
cache can never take settings, history, or saved words with it. **Regenerate** bypasses the cache and
asks for new examples only.

Preview answers are kept in memory for the session but never written, so Settings reports only what
is on disk: the count there is what clearing would actually reclaim.

## Voice

Kokoro runs inside the renderer through `kokoro-js` and `onnxruntime-web`. WebGPU (`fp32`) is
preferred when a hardware adapter is available; otherwise it falls back to WASM (`q8`).

- WebGPU is enabled explicitly on Linux (`--enable-unsafe-webgpu --enable-features=Vulkan`), where
  Chromium keeps it behind a flag. Software SwiftShader adapters are rejected, so a machine without
  real GPU support gets the (slower) WASM path instead.
- The voice model downloads once — on the first play, or from **Settings → Voice → Download voice** —
  with progress shown. The WebGPU `fp32` model is about 326 MB; the WASM `q8` model is about 92 MB.
- On the current NVIDIA GPU, fresh speech takes roughly 0.2–1.5 s depending on length, and cached
  replay is about 0.1 s. The first inference after launch pays a one-off shader warm-up; opening an
  entry preloads the model in the background to hide it. On the WASM fallback, expect several
  seconds per clip.
- Generated audio is cached in the app's storage, capped at 500 MB, so replays start instantly.
- After the first download everything works offline. The ONNX Runtime WASM assets are served locally
  (`src/renderer/public/ort`), and `scripts/copy-ort.mjs` keeps them in sync with `onnxruntime-web`
  before `dev`, `build`, `start`, and on `install`.

## Layout

```
src/main/       Electron main process
  index.ts      window, lifecycle, maximize state
  ipc.ts        IPC handlers, including window controls
  store.ts      JSON store for settings, profile, history, saved entries, secrets
  export.ts     native save dialog + file writing
  export-format.ts  Markdown, JSON, CSV, and Anki formatters
  secrets.ts    OS keyring encryption for API keys
  autoprovider.ts  first-run detection of a reachable model
  mock.ts       built-in sample entries
  lookup/       prompt assembly, JSON coercion/validation, lookup service
  providers/    Ollama and OpenAI-compatible clients
  lookup-cache.ts  on-disk answer cache
  updater.ts    release feed wiring

src/preload/    contextBridge API (the only bridge into the renderer)
src/renderer/   React + Tailwind interface
  lib/tts.ts    Kokoro loading, synthesis, audio cache
  store/useTtsStore.ts  playback state and progress
  public/ort/   local ONNX Runtime WASM assets (generated, gitignored)
src/shared/     zod schemas, types, defaults, API contract, filtering, update rules
build/          app icons for packaging
electron-builder.yml  Linux/Windows/macOS targets
```

Explanations and storage happen in the main process; the renderer never sees API keys. Model output
is coerced into the entry shape, validated with zod, repaired once when needed, and cleaned before
it reaches the interface. TTS runs in the renderer, where WebGPU and Web Audio live.

## Tests and CI

- `npm test` covers the pure logic: the streaming prefix reader (`src/shared/partial-entry.ts`), the
  JSON repair path (`lookup/parse.ts`), prompt assembly (`lookup/prompt.ts`), collection filtering
  (`src/shared/collection.ts`), and the lookup cache (`main/lookup-cache.ts`, against a temporary
  directory). Nothing in it needs Electron, a model, the network, or a display, so it runs in under
  a second.
- `npm run test:e2e` builds the app and drives the real Electron window with Playwright against the
  offline Preview provider: word, phrase, and sentence lookups, regenerating examples, following a
  related word, saving and reopening from Saved, filtering both lists, history, `Ctrl+K`/`Esc`, the
  window controls, and the theme cycle. It runs with `--user-data-dir` pointed at a throwaway
  directory, so it never reads or writes the real profile, keyring, or voice model. It needs a
  display, so CI runs it under `xvfb-run`.
- `.github/workflows/ci.yml` runs typecheck, unit tests, and the smoke test on every push.

## Packaging and releases

Artifacts land in `release/`, named `Ownwords-<version>-<arch>.<ext>`. Packaging config and icons
live in `electron-builder.yml` and `build/`. The packaged app keeps the ONNX Runtime WASM assets
unpacked from the asar so local voice still works offline.

`.github/workflows/release.yml` builds all three platforms in parallel: `v*` tags publish a GitHub
Release (plus the `latest*.yml` update metadata), while a manual run just attaches the installers to
the workflow run. A tag must match the version in `package.json`, and the workflow fails the build
if it doesn't. A `plan` job assembles the matrix so the macOS leg is left out unless a
`BUILD_MACOS=true` repository variable opts in. It is opt-in because a runner that never appears
*cancels* its job rather than failing it, which turns the whole run red and skips the release
notes with it. That happens on accounts without macOS runners, public repository or not.

## Updates

A packaged build checks the GitHub release feed about eight seconds after launch. If a newer version
exists, Settings says so and offers a **Download** button; once the file is on disk the button
becomes **Restart and install**. Nothing downloads on its own — an installer is 100 MB or more, so it
waits to be asked. The startup check is silent unless it finds something; a check you trigger
yourself reports its failures, translated out of updater noise.

Only the AppImage and the NSIS installer can replace themselves. A `.deb` belongs to the system
package manager, and development runs have no feed at all, so both report that instead of offering a
button.

The feed is the repository's own GitHub releases. A private repository serves those only to an
authenticated client, and the app carries no token, so a check against a private fork reports
"no update feed" rather than failing obscurely — expected there, not a defect.
