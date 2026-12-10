import { EntrySchema, type Correction, type Entry } from '@shared/types'
import { samePhrase } from '@shared/phrase'

type Dict = Record<string, unknown>

interface CandidateSense {
  pos: string
  definition: string
  register: unknown
  domain: unknown
}

interface CandidateExample {
  text: string
  why: unknown
  translation: null
}

interface CandidateRelated {
  word: string
  relation: string
}

const isRecord = (value: unknown): value is Dict =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const asArray = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value
  if (value === undefined || value === null || value === '') return []
  return [value]
}

const asText = (value: unknown): string => (typeof value === 'string' ? value : '')

function cleanText(value: string): string {
  return value
    .replace(/\*\*|__/g, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

function asStringList(value: unknown): string[] {
  return asArray(value)
    .map((item) => {
      if (typeof item === 'string') return cleanText(item)
      if (isRecord(item)) return cleanText(asText(item.text) || asText(item.word))
      return ''
    })
    .filter((item) => item.length > 0)
}

function unique<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  const result: T[] = []
  for (const item of items) {
    const id = key(item).toLowerCase()
    if (seen.has(id)) continue
    seen.add(id)
    result.push(item)
  }
  return result
}

function inferKind(input: string): Entry['kind'] {
  const trimmed = input.trim()
  if (/[.!?]$/.test(trimmed) || trimmed.split(/\s+/).length >= 4) return 'sentence'
  return trimmed.includes(' ') ? 'phrase' : 'word'
}

/**
 * A correction is a claim about two strings: what the reader typed, and what the
 * standard form is. The app knows the first — it is the query — so only the
 * note is taken from the model. The note is dropped unless it actually says
 * something, and unless the headword really did change: a model that repeats the
 * reader's wording must not produce a correction that corrects nothing.
 */
function readCorrection(raw: unknown, input: string, headword: string): Correction | null {
  const note =
    typeof raw === 'string'
      ? cleanText(raw)
      : isRecord(raw)
        ? cleanText(asText(raw.note) || asText(raw.reason) || asText(raw.explanation))
        : ''
  const typed = input.trim()
  if (!typed || !note) return null
  if (samePhrase(headword, typed)) return null
  return { input: typed, note: note.slice(0, 200) }
}

function coerce(raw: unknown, input: string): Dict {
  const source = isRecord(raw) ? raw : {}
  const out: Dict = { ...source }

  const kind = asText(out.kind).toLowerCase()
  const modelKind = ['word', 'phrase', 'sentence'].includes(kind)
    ? (kind as Entry['kind'])
    : null
  const hasSentenceData =
    isRecord(out.sentence) &&
    Boolean(asText(out.sentence.meaning) || asText(out.sentence.plain_meaning))
  // Terminal punctuation or sentence breakdown data means the input is a sentence,
  // even when the model mislabels it as a phrase.
  const inputIsSentence = /[.!?]\s*$/.test(input.trim())
  out.kind =
    inputIsSentence || hasSentenceData || modelKind === 'sentence'
      ? 'sentence'
      : (modelKind ?? inferKind(input))

  if (!asText(out.headword).trim()) out.headword = input.trim()
  out.correction = readCorrection(out.correction, input, asText(out.headword))

  // Some models put a flat definition at the top level.
  if (!out.senses && (asText(out.definition) || asText(out.meaning))) {
    out.senses = [
      {
        pos: asText(out.part_of_speech) || asText(out.pos) || '',
        definition: asText(out.definition) || asText(out.meaning)
      }
    ]
  }

  out.senses = asArray(out.senses)
    .map((sense): CandidateSense | null => {
      if (typeof sense === 'string') return { pos: '', definition: cleanText(sense), register: null, domain: null }
      if (!isRecord(sense)) return null
      const definition = asText(sense.definition) || asText(sense.meaning)
      if (!definition) return null
      return {
        pos: asText(sense.pos) || asText(sense.part_of_speech) || '',
        definition,
        register: sense.register ?? null,
        domain: sense.domain ?? null
      }
    })
    .filter((sense): sense is CandidateSense => sense !== null)

  out.examples = asArray(out.examples)
    .map((example): CandidateExample | null => {
      if (typeof example === 'string') return { text: example, why: null, translation: null }
      if (!isRecord(example)) return null
      const text = asText(example.text) || asText(example.sentence) || asText(example.example)
      if (!text) return null
      return { text, why: example.why ?? null, translation: null }
    })
    .filter((example): example is CandidateExample => example !== null)

  if (!out.collocations) out.collocations = out.collocation ?? out.common_phrases
  out.collocations = asStringList(out.collocations)

  out.related = asArray(out.related)
    .map((item): CandidateRelated | null => {
      if (typeof item === 'string') return { word: cleanText(item), relation: 'related' }
      if (!isRecord(item)) return null
      const word = asText(item.word) || asText(item.text)
      if (!word) return null
      return { word, relation: asText(item.relation) || asText(item.type) || 'related' }
    })
    .filter((item): item is CandidateRelated => item !== null)

  if (out.etymology !== undefined && out.etymology !== null) {
    if (typeof out.etymology === 'string') {
      out.etymology = { text: out.etymology, confidence: 'low' }
    } else if (isRecord(out.etymology)) {
      out.etymology = {
        text: asText(out.etymology.text) || asText(out.etymology.origin),
        confidence: ['low', 'medium', 'high'].includes(asText(out.etymology.confidence))
          ? out.etymology.confidence
          : 'low'
      }
      if (!isRecord(out.etymology) || !asText((out.etymology as Dict).text)) out.etymology = null
    } else {
      out.etymology = null
    }
  }

  if (out.cefr !== undefined && out.cefr !== null) {
    out.cefr = asText(out.cefr).toUpperCase()
  }

  if (out.sentence !== undefined && out.sentence !== null) {
    if (typeof out.sentence === 'string') {
      out.sentence = { meaning: out.sentence, tone: '', grammar: [], idioms: [] }
    } else if (isRecord(out.sentence)) {
      out.sentence = {
        meaning: asText(out.sentence.meaning) || asText(out.sentence.plain_meaning),
        tone: asText(out.sentence.tone),
        grammar: asStringList(out.sentence.grammar ?? out.sentence.grammar_points),
        idioms: asStringList(out.sentence.idioms ?? out.sentence.phrases)
      }
      if (!asText((out.sentence as Dict).meaning)) out.sentence = null
    } else {
      out.sentence = null
    }
  }

  // A sentence lookup must still work when the model explains it phrase-style:
  // lift the best available explanation into sentence.meaning.
  if (out.kind === 'sentence' && !isRecord(out.sentence)) {
    const firstSense = Array.isArray(out.senses) ? out.senses[0] : null
    const meaning =
      asText(out.meaning) ||
      (isRecord(firstSense) ? asText(firstSense.definition) : '') ||
      asText(out.nuance)
    if (meaning) {
      out.sentence = { meaning, tone: 'neutral', grammar: [], idioms: [] }
    }
  }

  return out
}

function cleanEntries(entry: Entry): Entry {
  const text = (value: string | null | undefined): string | null => {
    const cleaned = value ? cleanText(value) : ''
    return cleaned.length > 0 ? cleaned : null
  }

  const senses = unique(
    entry.senses
      .map((sense) => ({
        pos: cleanText(sense.pos),
        definition: cleanText(sense.definition),
        register: text(sense.register),
        domain: text(sense.domain)
      }))
      .filter((sense) => sense.definition.length > 0),
    (sense) => sense.definition
  ).slice(0, 3)

  const examples = unique(
    entry.examples
      .map((example) => ({
        text: cleanText(example.text),
        why: text(example.why),
        translation: null
      }))
      .filter((example) => example.text.length > 0),
    (example) => example.text
  ).slice(0, 5)

  const related = unique(
    entry.related
      .map((item) => ({
        word: cleanText(item.word),
        relation: cleanText(item.relation) || 'related'
      }))
      .filter((item) => item.word.length > 0),
    (item) => item.word
  ).slice(0, 8)

  return {
    ...entry,
    headword: cleanText(entry.headword),
    ipa: text(entry.ipa),
    syllables: text(entry.syllables),
    senses,
    nuance: text(entry.nuance),
    collocations: unique(
      entry.collocations.map(cleanText).filter(Boolean),
      (item) => item
    ).slice(0, 8),
    examples,
    related,
    etymology:
      entry.etymology && cleanText(entry.etymology.text).length > 0
        ? {
            text: cleanText(entry.etymology.text),
            confidence: entry.etymology.confidence
          }
        : null,
    sentence: entry.sentence
      ? {
          meaning: cleanText(entry.sentence.meaning),
          tone: cleanText(entry.sentence.tone),
          grammar: entry.sentence.grammar.map(cleanText).filter(Boolean).slice(0, 6),
          idioms: entry.sentence.idioms.map(cleanText).filter(Boolean).slice(0, 6)
        }
      : null,
    correction: entry.correction?.note
      ? { input: entry.correction.input, note: cleanText(entry.correction.note) }
      : null
  }
}

function semanticsProblem(entry: Entry): string | null {
  if (entry.kind === 'sentence') {
    if (!entry.sentence || !entry.sentence.meaning) {
      return 'kind is "sentence" but sentence.meaning is empty.'
    }
    return null
  }
  if (entry.senses.length === 0) {
    return 'kind is "word" or "phrase" but senses is empty.'
  }
  if (entry.examples.length === 0) {
    return 'kind is "word" or "phrase" but examples is empty.'
  }
  return null
}

export function parseCandidate(raw: string, input: string): Entry | string {
  let value: unknown
  try {
    value = JSON.parse(raw.trim())
  } catch {
    const start = raw.indexOf('{')
    const end = raw.lastIndexOf('}')
    if (start === -1 || end <= start) return 'the answer was not a JSON object.'
    try {
      value = JSON.parse(raw.slice(start, end + 1))
    } catch {
      return 'the answer was not valid JSON.'
    }
  }

  // Some models wrap the single entry in an array; take the first object.
  if (Array.isArray(value)) {
    const first = value.find(isRecord)
    if (!first) return 'the answer was JSON but not an object.'
    value = first
  }

  if (!isRecord(value)) return 'the answer was JSON but not an object.'

  const candidate = coerce(value, input)
  const parsed = EntrySchema.safeParse(candidate)
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
      .join('; ')
    return issues
  }

  const cleaned = cleanEntries(parsed.data)
  const semantic = semanticsProblem(cleaned)
  if (semantic) return semantic
  return cleaned
}

export async function parseEntry(
  raw: string,
  input: string,
  repair: (problems: string) => Promise<string>
): Promise<Entry> {
  const first = parseCandidate(raw, input)
  if (typeof first !== 'string') return first

  const repaired = await repair(first)
  const second = parseCandidate(repaired, input)
  if (typeof second !== 'string') return second

  throw new Error(
    `The model's answer still was not usable (${second}). Try again, or pick a stronger model in Settings.`
  )
}

function normaliseExample(value: unknown): CandidateExample | null {
  if (typeof value === 'string') return { text: value, why: null, translation: null }
  if (!isRecord(value)) return null
  const text = asText(value.text) || asText(value.sentence) || asText(value.example)
  if (!text) return null
  return { text, why: value.why ?? null, translation: null }
}

export function parseExampleCandidate(
  raw: string,
  avoidExamples: string[]
): Entry['examples'] | string {
  let value: unknown
  try {
    value = JSON.parse(raw.trim())
  } catch {
    const text = raw.trim()
    const objectStart = text.indexOf('{')
    const objectEnd = text.lastIndexOf('}')
    const arrayStart = text.indexOf('[')
    const arrayEnd = text.lastIndexOf(']')
    try {
      if (arrayStart !== -1 && (objectStart === -1 || arrayStart < objectStart)) {
        value = JSON.parse(text.slice(arrayStart, arrayEnd + 1))
      } else if (objectStart !== -1 && objectEnd > objectStart) {
        value = JSON.parse(text.slice(objectStart, objectEnd + 1))
      } else {
        return 'the answer was not valid JSON.'
      }
    } catch {
      return 'the answer was not valid JSON.'
    }
  }

  const list = Array.isArray(value)
    ? value
    : isRecord(value)
      ? Array.isArray(value.examples)
        ? value.examples
        : Array.isArray(value.example)
          ? value.example
          : null
      : null
  if (!list) return 'the answer did not contain an examples array.'

  const avoid = new Set(avoidExamples.map((text) => text.trim().toLowerCase()))
  const examples = unique(
    list
      .map(normaliseExample)
      .filter((example): example is CandidateExample => example !== null)
      .map((example) => ({
        text: cleanText(example.text),
        why: typeof example.why === 'string' ? cleanText(example.why) || null : null,
        translation: null
      }))
      .filter((example) => example.text.length > 0 && !avoid.has(example.text.toLowerCase())),
    (example) => example.text
  ).slice(0, 5)

  if (examples.length === 0) return 'no new example sentences were returned.'
  return examples
}

export async function parseExamples(
  raw: string,
  avoidExamples: string[],
  repair: (problems: string) => Promise<string>
): Promise<Entry['examples']> {
  const first = parseExampleCandidate(raw, avoidExamples)
  if (Array.isArray(first)) return first

  const second = parseExampleCandidate(await repair(first), avoidExamples)
  if (Array.isArray(second)) return second

  throw new Error(
    `Could not write new examples (${second}). Try again, or pick a stronger model in Settings.`
  )
}
