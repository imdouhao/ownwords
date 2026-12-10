# Ownwords

A personalised AI dictionary for the desktop. Search a word, phrase, or sentence and get a
detailed, level-appropriate explanation whose examples are drawn from your own interests — then
hear it read aloud in a natural local voice.

Explanations come from a model running on your machine, or from an OpenAI-compatible endpoint if
you prefer. Nothing leaves the app unless you configure a cloud key.

## What it does

- Word, phrase, and sentence explanations: senses, nuance, examples, collocations, etymology, and
  a breakdown of any idioms inside a sentence
- Corrects a mistyped or half-remembered phrase to the expression you meant, and says what changed
- Examples written around your interests, background, and English level
- Answers stream in, so the headword and pronunciation appear in about a second
- Local Kokoro voice on the headword, every example, and each sentence block
- Bookmark any entry into an offline collection; export it as Markdown, JSON, CSV, or an Anki deck
- Search your saved words and history by text — definitions included — or by kind, and remove a
  single lookup without clearing the trail
- Regenerate examples without touching the definition
- Related words and collocations are clickable and open their own entry
- Keyboard-first, with light, dark, and system themes
- Checks for a newer release shortly after launch, and downloads one only when you ask

## Download

Prebuilt installers are attached to each
[release](https://github.com/imdouhao/ownwords/releases):

| Platform | File |
| --- | --- |
| Windows | `Ownwords-<version>-x64.exe` |
| Linux | `Ownwords-<version>-x86_64.AppImage` or `Ownwords-<version>-amd64.deb` |

These builds are not code-signed yet. Windows shows a SmartScreen warning — choose *More info*,
then *Run anyway*. On Linux, `chmod +x` the AppImage before running it.

There is no macOS download in the current release — a DMG has to be built on macOS. On a Mac,
`npm run dist:mac` produces one.

## Run it locally

You need **Node.js 22 or newer** and npm.

```bash
git clone https://github.com/imdouhao/ownwords.git
cd ownwords
npm install
npm run dev
```

`npm install` also downloads the Electron binary and sets up the local voice runtime. If your npm
policy skips install scripts, run the two steps by hand:

```bash
node node_modules/electron/install.js
node scripts/copy-ort.mjs
```

Other scripts:

```bash
npm run build      # typecheck + production build
npm start          # preview the production build
npm test           # unit tests, offline and hermetic
npm run test:e2e   # builds, then drives the real window with Playwright
npm run typecheck  # type checks only

npm run pack       # unpacked app in release/
npm run dist:linux # AppImage + deb
npm run dist:win   # NSIS installer (build on Windows)
npm run dist:mac   # DMG (build on macOS)
```

## Connect a model

On first launch Ownwords looks for a reachable model and switches to it automatically. If nothing
answers, it opens in **Preview** — built-in sample entries, no model needed — and says so. A
provider you choose yourself in Settings is never overridden.

Pick one in **Settings → Explanation engine**:

| Provider | Endpoint | Notes |
| --- | --- | --- |
| Preview | none | Sample entries. Nothing leaves the app. |
| Ollama | `http://localhost:11434` | Local models. Pull one first, e.g. `ollama pull qwen3:8b`. |
| OpenAI-compatible | `https://api.openai.com/v1` | OpenAI, OpenRouter, Groq, LM Studio, and similar. |
| Alibaba DashScope | `https://dashscope.aliyuncs.com/compatible-mode/v1` (China) or `https://dashscope-intl.aliyuncs.com/compatible-mode/v1` (International) | Qwen models: `qwen3.8-flash`, `qwen3.8-max`, `qwen-plus`, `qwen-turbo`, `qwen-max`. |

For Ollama there are two presets: **Best** uses `qwen3:8b`, **Fast** uses `qwen2.5:3b` (pull it
first). Custom tags can be typed into the Model field. **Test connection** checks the endpoint and,
for Ollama, whether the model is installed.

For DashScope, choose **OpenAI-compatible**, then use the **Alibaba DashScope** quick setup: pick a
region and a Qwen model, paste your API key. `qwen3.8-flash` is the quickest and handles the entry
format well; `qwen3.8-max` is stronger but slower.

An API key is encrypted with your OS keyring when one is available, and otherwise kept in the app
config — the interface tells you which. The key is only ever read by the main process; the
interface can save a key or ask whether one exists, never read it back.

## Using it

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd+K` | Focus the search box |
| `Enter` | Look up |
| `Esc` | Clear the search, or stop playback |
| `Space` | Play the current headword |

**Mistyped or half-remembered lookups** are answered for the expression you meant: type
`the whole ten yards` and the entry is *the whole nine yards*, with a note above the headword naming
the change and the wording you typed. It corrects only when it is sure — dialect, archaic, technical,
and variant spellings (`colour`/`color`) stay exactly as you wrote them.

**Your profile** (sidebar → Profile) is what makes examples personal: interests with a weight,
background, goals, and English level. Everything is optional and editable at any time. Changing it
offers to refresh the examples of the entry you have open.

**Saved** keeps full snapshots, so those entries open instantly and work offline. **Export** writes
the collection through the native save dialog:

| Format | What it is for |
| --- | --- |
| Markdown | Reading or printing, with headings and lists |
| JSON | Complete data, if you want to process it |
| CSV | One row per entry: IPA, senses, examples, collocations, etymology, date saved |
| Anki | A three-column file: front, back, tags. In Anki choose *Import File*, then map the third column to **Tags** — the tags carry the kind and the CEFR level, so you can filter the deck. |

CSV opens correctly in Excel, IPA included. Exports always use the saved snapshots, so they contain
the examples you saved even if a filter is active.

**Voice** downloads once — on the first play, or from **Settings → Voice → Download voice** — with
progress shown. It uses WebGPU when your GPU supports it and falls back to CPU otherwise. After the
download, playback needs no network.

**Settings → Storage** shows how much the cached explanations and cached speech take up, and can
clear either. Both are derived data: clearing them never removes a saved word or your history.

## Your data

Everything stays on your machine. Settings, profile, history, and saved entries live in one
`ownwords.json` file in the app's user-data folder (`~/.config/ownwords/` on Linux), alongside the
lookup cache and the downloaded voice model. Exports go wherever you choose.

Deleting `ownwords.json` resets settings, profile, history, saved words, and any stored key.

## License

MIT. Design rationale is in [`docs/plan.md`](docs/plan.md); implementation notes are in
[`docs/technical-notes.md`](docs/technical-notes.md).
