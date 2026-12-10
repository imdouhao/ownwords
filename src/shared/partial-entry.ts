import { CEFR_LEVELS, type Entry } from './types'
import { samePhrase } from './phrase'

/**
 * Reads as much of a half-written entry as the model has already produced.
 *
 * The model streams JSON token by token, so at any moment the buffer is a
 * prefix: `{"kind":"word","headword":"lucid","ipa":"/ˈluː.sɪd/","senses":[{"pos":"adj","defini`
 * Everything before the last complete value is usable, and everything after it
 * is not. Each extractor below therefore only accepts *closed* strings, complete
 * objects, and closed arrays — a truncated field simply does not appear yet.
 *
 * This is a best-effort preview, not a parser: the finished answer still goes
 * through `parseEntry`, which validates and repairs it. Anything odd here can
 * only make a field appear a few hundred milliseconds later.
 */

const STRING_BODY = '((?:[^"\\\\]|\\\\.)*)'

function unescapeJson(value: string): string {
  return value
    .replace(/\\u([0-9a-fA-F]{4})/g, (_match, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16))
    )
    .replace(/\\(["\\/])/g, '$1')
    .replace(/\\[nrt]/g, ' ')
}

/** A value that was fully written: its closing quote is present. */
function closedString(text: string, key: string): string | null {
  const match = new RegExp(`"${key}"\\s*:\\s*"${STRING_BODY}"`).exec(text)
  if (!match) return null
  const value = unescapeJson(match[1]).trim()
  return value.length > 0 ? value : null
}

function closedStrings(text: string): string[] {
  const out: string[] = []
  const pattern = new RegExp(`"${STRING_BODY}"`, 'g')
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const value = unescapeJson(match[1]).trim()
    if (value.length > 0) out.push(value)
  }
  return out
}

/**
 * Every complete `{...}` in the text, string-aware so a brace inside a
 * definition cannot break the scan. The trailing, still-open object is skipped.
 */
function completeObjects(text: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = -1
  let inString = false
  let escaped = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      continue
    }
    if (char === '{') {
      if (depth === 0) start = index
      depth += 1
      continue
    }
    if (char === '}') {
      depth -= 1
      if (depth === 0 && start >= 0) {
        out.push(text.slice(start, index + 1))
        start = -1
      }
      if (depth < 0) depth = 0
    }
  }
  return out
}

/** Index of `"key":` — the colon matters, so a definition mentioning the word
 *  "examples" can never be mistaken for the examples field. */
function keyIndex(text: string, key: string): number {
  const match = new RegExp(`"${key}"\\s*:`).exec(text)
  return match ? match.index : -1
}

/** Body of the array that follows `"key"`, plus whether its `]` has arrived. */
function arrayRegion(text: string, key: string): { body: string; closed: boolean } | null {
  const start = keyIndex(text, key)
  if (start === -1) return null
  const open = text.indexOf('[', start)
  if (open === -1) return null
  const end = text.indexOf(']', open)
  return end === -1
    ? { body: text.slice(open + 1), closed: false }
    : { body: text.slice(open + 1, end), closed: true }
}

/** Body of the object that follows `"key"`, or null while it is still open.
 *  Anchored on `"key": {` so a null field cannot capture the next object's
 *  fields — `"correction": null` followed by `"senses": [{...}]` used to hand
 *  back the first sense. */
function objectRegion(text: string, key: string): string | null {
  const start = keyIndex(text, key)
  if (start === -1) return null
  const match = /^"[^"]*"\s*:\s*\{/.exec(text.slice(start))
  if (!match) return null
  return completeObjects(text.slice(start + match[0].length - 1))[0] ?? null
}

/**
 * A streaming entry with whatever has landed so far, or null before the
 * headword is readable. The shape matches `Entry` so the card can render it
 * exactly as it renders a finished answer.
 *
 * `fallbackHeadword` is the query itself. Models sometimes skip the headword
 * field on sentence lookups (the final parser fills it from the input), and
 * without this the card would sit empty until the whole answer arrived.
 */
export function partialEntry(raw: string, fallbackHeadword = ''): Entry | null {
  if (!raw || raw.indexOf('{') === -1) return null

  const headword = closedString(raw, 'headword') ?? (fallbackHeadword.trim() || null)
  if (!headword) return null

  const kindMatch = /"kind"\s*:\s*"(word|phrase|sentence)"/.exec(raw)
  const kind = (kindMatch?.[1] as Entry['kind'] | undefined) ?? 'word'

  const cefrMatch = /"cefr"\s*:\s*"([A-Za-z0-9]{2})"/.exec(raw)
  const cefr = cefrMatch
    ? (CEFR_LEVELS.find((level) => level === cefrMatch[1]) ?? null)
    : null

  const sensesRegion = arrayRegion(raw, 'senses')
  const senses =
    sensesRegion === null
      ? []
      : completeObjects(sensesRegion.body)
          .map((object) => ({
            pos: closedString(object, 'pos') ?? '',
            definition: closedString(object, 'definition') ?? '',
            register: closedString(object, 'register'),
            domain: closedString(object, 'domain')
          }))
          .filter((sense) => sense.definition.length > 0)
          .slice(0, 3)

  // The sentence block carries the meaning, tone, grammar, and idioms of a
  // pasted sentence. Its object is large, so read the leading fields directly
  // rather than waiting for the closing brace.
  const sentenceStart = keyIndex(raw, 'sentence')
  const sentenceBody = sentenceStart === -1 ? null : raw.slice(sentenceStart)
  const sentenceMeaning = sentenceBody ? closedString(sentenceBody, 'meaning') : null
  const grammarRegion = sentenceBody ? arrayRegion(sentenceBody, 'grammar') : null
  const idiomsRegion = sentenceBody ? arrayRegion(sentenceBody, 'idioms') : null
  const sentence: Entry['sentence'] = sentenceMeaning
    ? {
        meaning: sentenceMeaning,
        tone: (sentenceBody ? closedString(sentenceBody, 'tone') : null) ?? '',
        grammar:
          grammarRegion && grammarRegion.closed
            ? closedStrings(grammarRegion.body).slice(0, 6)
            : [],
        idioms:
          idiomsRegion && idiomsRegion.closed
            ? closedStrings(idiomsRegion.body).slice(0, 6)
            : []
      }
    : null

  const examplesRegion = arrayRegion(raw, 'examples')
  const examples =
    examplesRegion === null
      ? []
      : completeObjects(examplesRegion.body)
          .map((object) => ({
            text: closedString(object, 'text') ?? '',
            why: closedString(object, 'why'),
            translation: null
          }))
          .filter((example) => example.text.length > 0)
          .slice(0, 5)

  // Words, not objects: only show them once the whole array has closed, so a
  // stray label from a later field can never be mistaken for a collocation.
  const collocationsRegion = arrayRegion(raw, 'collocations')
  const collocations =
    collocationsRegion && collocationsRegion.closed
      ? closedStrings(collocationsRegion.body).slice(0, 6)
      : []

  const relatedRegion = arrayRegion(raw, 'related')
  const related =
    relatedRegion === null
      ? []
      : completeObjects(relatedRegion.body)
          .map((object) => ({
            word: closedString(object, 'word') ?? '',
            relation: closedString(object, 'relation') ?? 'related'
          }))
          .filter((item) => item.word.length > 0)
          .slice(0, 6)

  const etymologyObject = objectRegion(raw, 'etymology')
  const etymologyText = etymologyObject ? closedString(etymologyObject, 'text') : null
  const confidenceMatch = etymologyObject
    ? /"confidence"\s*:\s*"(low|medium|high)"/.exec(etymologyObject)
    : null
  const etymology: NonNullable<Entry['etymology']> | null =
    etymologyText && confidenceMatch
      ? { text: etymologyText, confidence: confidenceMatch[1] as 'low' | 'medium' | 'high' }
      : null

  // The note lands early in the answer, so the banner can appear while the rest
  // of the entry is still arriving. The typed text is the query, not the model's
  // opinion of it.
  const correctionObject = objectRegion(raw, 'correction')
  const correctionNote = correctionObject ? closedString(correctionObject, 'note') : null
  const typed = fallbackHeadword.trim()
  const correction =
    correctionNote && typed && !samePhrase(headword, typed)
      ? { input: typed, note: correctionNote }
      : null

  return {
    kind,
    headword,
    ipa: closedString(raw, 'ipa'),
    syllables: closedString(raw, 'syllables'),
    cefr,
    senses,
    nuance: closedString(raw, 'nuance'),
    collocations,
    etymology,
    examples,
    related,
    sentence,
    // A field the model has not written yet simply does not appear, so the
    // partial stays comparable with a finished entry that has no correction.
    ...(correction ? { correction } : {})
  }
}
