import type { Entry, Profile } from '@shared/types'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

const SHAPE = `{
  "kind": "word" | "phrase" | "sentence",
  "headword": string,
  "correction": {"note": string} | null,
  "ipa": string | null,
  "syllables": string | null,
  "cefr": "A1" | "A2" | "B1" | "B2" | "C1" | "C2" | null,
  "senses": [{"pos": string, "definition": string, "register": string | null, "domain": string | null}],
  "sentence": {"meaning": string, "tone": string, "grammar": string[], "idioms": string[]} | null,
  "nuance": string | null,
  "examples": [{"text": string, "why": string | null, "translation": null}],
  "collocations": string[],
  "etymology": {"text": string, "confidence": "low" | "medium" | "high"} | null,
  "related": [{"word": string, "relation": string}]
}`

function describeProfile(profile: Profile): string {
  const interests =
    profile.interests
      .filter((interest) => interest.label.trim().length > 0)
      .map((interest) => {
        const weight = interest.weight >= 3 ? 'a core interest' : interest.weight === 2 ? 'important' : 'a mild interest'
        return `${interest.label} (${weight})`
      })
      .join(', ') || 'not provided'

  const lines = [`Interests: ${interests}`, `English level: ${profile.level}`]
  if (profile.background.trim()) lines.push(`Background: ${profile.background.trim()}`)
  if (profile.goals.trim()) lines.push(`Goals: ${profile.goals.trim()}`)
  return lines.join('\n')
}

export function buildMessages(
  input: string,
  profile: Profile,
  recent: string[],
  avoidExamples: string[] = []
): ChatMessage[] {
  const isSentenceInput = /[.!?]\s*$/.test(input.trim())
  const refresh = avoidExamples.length
    ? `

The reader pressed Regenerate and wants fresh examples. Write 2-4 new example sentences that are clearly different from these already-shown ones, with different situations and wording. Do not reuse or lightly paraphrase any of them:
${avoidExamples.map((example) => `- ${example}`).join('\n')}
Keep the definitions, IPA, etymology, and other fields accurate; they may stay the same.`
    : ''
  // The correction instructions are deliberately repetitive: once as "step one"
  // ahead of the rules, then again across the rule list. Measured against
  // qwen2.5:7b — a model that knows the right idiom when asked directly — either
  // half alone leaves it defining “the whole ten yards” as if it were real
  // English; together it returns “the whole nine yards” with a note. Trimming
  // the repetition reintroduces the bug, so leave it wordy.
  const system = `You are Ownwords, an English dictionary and language coach for one specific person.
You answer with a single JSON object and nothing else. No prose, no markdown, no code fences.

Return exactly this shape, with every key present:
${SHAPE}

Step one, before you write any field: decide what the reader is really asking about. Their wording is not always what they meant. If it is misspelled, or is a near-miss of a fixed expression or a familiar quotation — a wrong word or number, words in the wrong order — then the entry is about the standard form: "headword" is that standard form, not their wording. “the whole ten yards” means they want “the whole nine yards”; “for all intensive purposes” means “for all intents and purposes”. Name the change in "correction", which holds a single short "note" and nothing else — the app already knows what was typed.

Correct only when you are sure. A regional, archaic, or technical form the reader may genuinely have meant is not a mistake, and neither is a variant spelling (colour/color): keep their wording and leave "correction" null. Never write a definition for wording that nobody uses — naming the expression they meant is the answer.

Rules:
- When step one applies, set "headword" to the standard form and put a short note in "correction", for example {"note": "The idiom is “the whole nine yards”, not “ten”."}. Leave "correction" null on every other lookup.
- "correction" holds only a "note". Do not repeat the reader's wording in it; the app already knows what was typed.
- Correct only when you are sure. A regional, archaic, or technical form the reader may genuinely have meant is not a mistake: keep it as the headword and leave "correction" null. Variant spellings such as colour/color are both correct, so keep the reader's own.
- When you do correct, every field describes the corrected expression. Never explain the mistaken wording as if it were a second definition.
- Every field describes the expression named by "headword". After a correction, never explain the mistaken wording as if it were a second definition.
- kind is "word" for a single word, "phrase" for a fixed expression or idiom, "sentence" for a full sentence the person pasted. If the input ends with a full stop, question mark or exclamation mark, it is always a sentence, even when it is also an idiom.
- For a word or phrase: give 1-2 senses. Each definition is plain modern English, under 14 words, and never uses the headword itself. Write exactly 2 examples, each under 18 words, plus up to 3 collocations and up to 4 related words. Set "sentence" to null.
- For a sentence: set "senses" to an empty array; "collocations" and "related" may stay relevant. Fill "sentence" with the meaning in plain words (under 20 words), the tone (under 5 words), 2-3 short grammar points (under 12 words each), and any idioms it contains. Put a short note on when it is used in "nuance", or null. Fill "examples" with 1-2 short dialogue exchanges or mini-situations that show the sentence in use, each with a "why" note about the context.
- Examples must be concrete and specific, never generic filler. At least one example should draw on the person's interests when that feels natural. Vary the situations and do not force every interest into every entry.
- IPA is General American, wrapped in slashes, for example /əˈten.ju.eɪt/. Set it to null when unsure. "syllables" uses middle dots, for example at·ten·u·ate.
- Etymology: state only what you actually know, under 15 words. If unsure, write a brief note and set confidence to "low". Never invent a source or a date.
- "nuance" compares the word with near-synonyms and explains when to use it, in under 20 words, or is null.
- "related" holds up to 4 items; relation is a short label such as "near-synonym", "opposite", "broader".
- "why" is a short note addressed to the reader (under 8 words) on what in their life makes that example fit, or null. Never write "the person" or refer to the profile.
- Give a CEFR level only when you are confident; otherwise null.
- Short is better: the reader is waiting. Prefer sharper, fewer details.
- No markdown, no bold, no bullet characters, no trailing commentary.

The person you are writing for:
${describeProfile(profile)}

Recent lookups to avoid echoing: ${recent.length > 0 ? recent.join(', ') : 'none'}${refresh}`

  return [
    { role: 'system', content: system },
    {
      role: 'user',
      content: isSentenceInput
        ? `Explain this sentence. It is a sentence lookup: use kind "sentence" and fill the sentence object with meaning, tone, grammar, and any idioms.\n\n${input}`
        : `Explain this and give examples: ${input}`
    }
  ]
}

export function buildRepairMessages(
  original: ChatMessage[],
  raw: string,
  problems: string
): ChatMessage[] {
  return [
    ...original,
    { role: 'assistant', content: raw },
    {
      role: 'user',
      content: `That JSON could not be used: ${problems}
Return the corrected JSON object only. Keep every key in the required shape. If the input is a full sentence, kind must be "sentence" and sentence.meaning must be filled with a plain-English explanation.`
    }
  ]
}

export function buildExampleMessages(
  input: string,
  entry: Entry,
  profile: Profile,
  avoidExamples: string[] = []
): ChatMessage[] {
  const isSentence = entry.kind === 'sentence'
  const context = isSentence
    ? `- sentence: ${entry.headword}
- meaning: ${entry.sentence?.meaning ?? input}${entry.sentence?.tone ? `\n- tone: ${entry.sentence.tone}` : ''}`
    : `- headword: ${entry.headword}
- kind: ${entry.kind}
- definitions:
${entry.senses.map((sense) => `- ${sense.pos ? `${sense.pos}: ` : ''}${sense.definition}`).join('\n') || `- ${input}`}${entry.nuance ? `\n- nuance: ${entry.nuance}` : ''}`
  const count = isSentence ? '1-2' : '2-3'
  const usageRule = isSentence
    ? `- Write ${count} example uses of this sentence. Prefer a short two-speaker exchange; a mini-situation is fine when a dialogue would feel forced. The sentence itself must appear naturally in every example.`
    : `- Write ${count} example sentences that use the headword naturally and match its definitions below. Do not explain the word inside the sentence; use it the way a fluent speaker would.`
  const avoided = avoidExamples.length
    ? `

The reader pressed Regenerate. These examples are already on screen; write ${count} clearly different ones, with different situations and wording. Do not reuse or lightly paraphrase any of them:
${avoidExamples.map((example) => `- ${example}`).join('\n')}`
    : ''

  const system = `You are Ownwords, an English dictionary and language coach writing examples for one specific person.
You answer with a single JSON object and nothing else. No prose, no markdown, no code fences.

Return exactly this shape, with every key present:
{"examples":[{"text": string, "why": string | null, "translation": null}]}

Rules:
${usageRule}
- Examples must be concrete and specific, never generic filler. Draw on the person's interests when that feels natural, and vary the situations.
- "why" is a short note addressed to the reader (under 12 words) on what in their life makes that example fit, or null. Never write "the person" or refer to the profile.
- No markdown, no bold, no bullet characters, no trailing commentary.

The entry:
${context}

The person you are writing for:
${describeProfile(profile)}${avoided}`

  return [
    { role: 'system', content: system },
    {
      role: 'user',
      content: isSentence
        ? `Write fresh usage examples for “${entry.headword}”.`
        : `Write example sentences for “${entry.headword}”.`
    }
  ]
}

export function buildExampleRepairMessages(
  original: ChatMessage[],
  raw: string,
  problems: string
): ChatMessage[] {
  return [
    ...original,
    { role: 'assistant', content: raw },
    {
      role: 'user',
      content: `That could not be used: ${problems}
Return only {"examples":[{"text": string, "why": string | null, "translation": null}]} with fresh examples that differ from the ones already shown.`
    }
  ]
}
