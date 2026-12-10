# Ownwords — design plan

A cross-platform desktop dictionary. Search a word, phrase, or sentence; get a detailed,
level-appropriate explanation whose examples are drawn from the user's interests, and hear it
read aloud in a natural local voice.

> This is the original design plan, written before implementation started. It is kept for the
> reasoning behind the big choices. Where the shipped app differs, see
> [Where the build diverged](#where-the-build-diverged) at the end — the rest is left as written.

## Locked decisions

| Area | Choice |
|---|---|
| Shell | Electron + Vite + React + TypeScript (`electron-vite`) |
| UI | Tailwind CSS + shadcn/ui, own theme tokens, light/dark |
| State | Zustand |
| AI | Pluggable: Ollama (`qwen2.5:7b`) default; any OpenAI-compatible endpoint optional |
| TTS | `kokoro-js` in the renderer (WebGPU, WASM fallback) |
| Storage | SQLite via `better-sqlite3` (with `electron-rebuild`) + on-disk audio cache |
| Language | English explanations, English UI |
| Personalisation | Editable, versioned profile + memory notes proposed for approval |
| Distribution | `electron-builder`: AppImage/deb (Linux), dmg, nsis |
| App name | Ownwords |

### Why Electron rather than Tauri

TTS is a core feature and the primary machine is Linux. Electron's bundled Chromium has
consistent WebGPU on Linux, Windows, and macOS, so Kokoro runs fast and native. Tauri's Linux
WebKitGTK has patchy WebGPU and would need a Node sidecar for Kokoro anyway, negating its size
advantage. The renderer is a plain React app, so a Tauri wrap remains possible later.

## Product behaviour

### Input handling

1. Accept a word, phrase, or full sentence.
2. Classify: `word` / `phrase` / `sentence` (heuristics first, LLM for ambiguous cases).
3. Sentence mode returns compact-text explanation: plain meaning, tone, grammar breakdown,
   and any idioms or phrasal verbs embedded in it.
4. Word/phrase mode returns the full entry.

### Entry schema (zod-validated on both sides)

```jsonc
{
  "kind": "word | phrase | sentence",
  "headword": "attenuate",
  "ipa": "/əˈtɛnjueɪt/",
  "syllables": "at·ten·u·ate",
  "cefr": "B2",
  "senses": [{ "pos": "verb", "definition": "…", "register": "technical", "domain": "audio" }],
  "nuance": "Compared with 'dampen', it implies…",
  "collocations": ["attenuate the signal", "attenuated vaccine"],
  "etymology": { "text": "…", "confidence": "low | medium | high" },
  "examples": [{ "text": "…", "why": "uses your synth interest", "translation": null }],
  "related": [{ "word": "dampen", "relation": "near-synonym" }],
  "sentence": { "meaning": "…", "tone": "…", "grammar": ["…"], "idioms": ["…"] }
}
```

- Model is asked for strict JSON. Invalid output → one repair retry including the validator error.
- `etymology.confidence` must be `low` when unsure; UI renders a subtle "uncertain" tag.
- IPA optionally cross-checked against a free dictionary API when available.

### UI

Keyboard-first single window: `Ctrl/Cmd+K` focus, `Enter` lookup, `Esc` clear, `Space` play.

- Left rail: History · Saved · Profile · Settings.
- Main area: search bar plus the entry card, which is the whole product.
- Entry card: headword, IPA, play button, CEFR + part of speech, definitions, nuance,
  examples (each with play and a "regenerate examples" action), collocations, collapsible
  etymology, related words.
- Sentence mode: meaning, tone, grammar, idioms, with play per paragraph.

### First run

Onboarding asks: interests with weights, background, learning goals, English level; picks a voice;
checks the AI provider; starts the Kokoro download with progress. Everything skippable and
re-editable.

## Personalisation

Three visible, editable layers — no hidden profiling:

1. **Profile**: interests with weights, background, languages, goals, level. Versioned; edits
   increment `profile_version`.
2. **Memory notes**: short facts the app proposes after lookups ("works with audio gear",
   "studying for IELTS"). States: `proposed`, `approved`, `rejected`. Only approved notes are
   injected into prompts.
3. **Prompt injection**: system rules + profile + top relevant approved notes + 2–3 recent
   lookups, instructed to vary example domains and not force every interest.

Cache key: `(normalised_input, provider, model, profile_version, level)`. Changing the profile
offers "refresh examples" rather than serving stale personalised content.

## Architecture

```
renderer (React)            main (Node)                    external
────────────────            ───────────                    ────────
Search UI ──────IPC────────► Lookup service ──────────────► Ollama :11434
Entry card                  ├─ prompt builder               or OpenAI-compatible
Profile editor              ├─ JSON validate / repair
History / Saved ◄───────────┤ SQLite (profile, memories,
Settings                    │   entries cache, history, saved)
TTS player ────────┐        └─ provider + model settings
Kokoro (WebGPU) ───┘ audio cache on disk
```

- Renderer owns TTS (WebGPU access). Audio is generated once, cached, replayed instantly.
- Main owns AI calls and SQLite, keeping API keys out of the renderer.
- `contextIsolation: true`, `nodeIntegration: false`, no remote module; typed `contextBridge` API only.

### Providers

- `OllamaProvider`: `POST /api/chat`, `format: json`, configurable model.
- `OpenAICompatibleProvider`: base URL + key (+ optional org); covers OpenAI, OpenRouter, Groq.
- Settings UI with model list and "Test connection".
- Anthropic native API can be added later via adapter or through OpenRouter.

### TTS details

- `kokoro-js` in the renderer: prefer `fp32` + WebGPU, fall back to `q8` + WASM.
- Weights downloaded on first run via Transformers.js (q8 ≈ 92 MB, fp32 ≈ 326 MB), cached in the
  app's userData; fully offline afterwards.
- Voices: `af_bella`, `bf_emma`, `am_michael`, `bm_george` by default; full voice list in settings.
- Playback of headword and each example sentence; speed control; audio cache capped at ~500 MB.
- Cloud TTS (e.g. edge-tts) can be added later behind the same interface.

### Data model

- `profiles(id, name, interests_json, background, goals, level, version, updated_at)`
- `memory_notes(id, profile_id, text, source, status, created_at)`
- `entries(id, input_norm, kind, provider, model, profile_version, json, created_at)`
- `history(id, entry_id, viewed_at)`
- `saved(id, entry_id, note, created_at)`
- `tts_cache(key, path, voice, speed, bytes, created_at)`
- `settings(key, value)`

### Files

```
src/
  main/        index.ts · ipc.ts · db.ts · providers/ · lookup/{prompt,schema,service,cache}.ts
  preload/     index.ts (typed contextBridge API)
  renderer/    App.tsx · features/{search,entry,profile,history,settings}
               tts/{kokoro,player,voices}.ts · store/ · components/
  shared/      types.ts · schema.ts (zod)
tests/         vitest (prompt, cache, schema) · Playwright Electron smoke
resources/     icons, onboarding assets
```

## Milestones

1. **Scaffold** — electron-vite, window, theme tokens, typed IPC, mock provider so the UI runs
   with no external dependencies.
2. **Lookup** — providers, prompt builder, zod schema, repair retry, entry card rendering.
3. **TTS** — Kokoro download with progress, device detection, voice + speed, disk cache, play.
4. **Personalisation** — onboarding, profile editor, memory proposal/approval, regenerate examples.
5. **Persistence** — history, saved words, export Markdown/JSON, settings persistence.
6. **Packaging** — electron-builder targets, icons, README, offline-mode verification.

## Defaults and risks

- LLM defaults: `qwen2.5:7b`, temperature `0.4`, `format: json`, 8k context.
- Hallucinated etymology/IPA → confidence flags, optional dictionary cross-check, neutral wording.
- WebGPU absent → automatic WASM fallback; show a one-line notice on first use.
- `better-sqlite3` native rebuild → pin Electron version, run `electron-rebuild` postinstall.
- Model download failure → retry with mirror/base-URL setting; app remains usable without TTS.

## Verification

- `npm run dev` with the mock provider renders every entry state.
- Unit tests: prompt assembly, cache key stability, schema repair path, profile versioning.
- Manual smoke: word / idiom / sentence lookups, regenerate examples, voice switch, offline replay.
- Packaging check on Linux (AppImage + deb); dmg/nsis configs verified but built on their platforms.

## Where the build diverged

All six milestones were reached. These are the places the shipped app deliberately or
accidentally left the plan above:

| Plan | Shipped |
|---|---|
| SQLite via `better-sqlite3` | One JSON store in the app's userData — v1 stays free of native modules; SQLite remains the noted migration path |
| Memory notes with propose/approve | Dropped. Personalisation is profile-only; nothing is inferred behind the user's back |
| vitest + Playwright smoke tests | vitest covers the pure logic — prompt assembly, schema repair, the streaming prefix reader, the lookup cache. `e2e/smoke.spec.ts` now drives the real window through word/phrase/sentence lookups, regenerate, related words, saved/history, and keyboard shortcuts against the offline Preview provider; CI runs both under `xvfb-run` |
| IPA cross-checked against a dictionary API | Not implemented. Model output and the `confidence` flag only |
| `num_ctx` 8k | 4k. The prompt plus a full entry stays under ~1500 tokens, and 8k made small models spill layers onto the CPU |
| Card renders after the answer completes | The card streams: headword first, then definitions, then examples and the rest |
| Default model `qwen2.5:7b` | `qwen3:8b`. It corrects near-miss idioms that 2.5-7B defines as real English, and returns a complete entry; thinking is switched off in the request so the answer is not delayed by a reasoning trace |
| Code signing, auto-update | `electron-updater` is wired up — a packaged build checks the GitHub release feed shortly after launch and installs only on request. A private fork's feed needs a token the app does not carry, so a check there reports "no update feed". Code signing is not started |
