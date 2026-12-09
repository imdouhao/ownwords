import type { Profile } from '@shared/types'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

const SHAPE = `{
  "kind": "word" | "phrase" | "sentence",
  "headword": string,
  "ipa": string | null,
  "syllables": string | null,
  "cefr": "A1" | "A2" | "B1" | "B2" | "C1" | "C2" | null,
  "senses": [{"pos": string, "definition": string, "register": string | null, "domain": string | null}],
  "nuance": string | null,
  "collocations": string[],
  "etymology": {"text": string, "confidence": "low" | "medium" | "high"} | null,
  "examples": [{"text": string, "why": string | null, "translation": null}],
  "related": [{"word": string, "relation": string}],
  "sentence": {"meaning": string, "tone": string, "grammar": string[], "idioms": string[]} | null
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
  const system = `You are Ownwords, an English dictionary and language coach for one specific person.
You answer with a single JSON object and nothing else. No prose, no markdown, no code fences.

Return exactly this shape, with every key present:
${SHAPE}

Rules:
- kind is "word" for a single word, "phrase" for a fixed expression or idiom, "sentence" for a full sentence the person pasted. If the input ends with a full stop, question mark or exclamation mark, it is always a sentence, even when it is also an idiom.
- For a word or phrase: give 1-3 senses. Each definition is plain modern English and never uses the headword itself. Fill "examples" with 2-4 sentences, plus "collocations" and "related". Set "sentence" to null.
- For a sentence: set "senses" and "examples" to empty arrays, "collocations" and "related" may stay relevant. Fill "sentence" with the meaning in plain words, the tone, 2-4 short grammar points, and any idioms it contains. Put a short note on when it is used in "nuance", or null.
- Examples must be concrete and specific, never generic filler. At least two examples should draw on the person's interests when that feels natural. Vary the situations and do not force every interest into every entry.
- IPA is General American, wrapped in slashes, for example /əˈten.ju.eɪt/. Set it to null when unsure. "syllables" uses middle dots, for example at·ten·u·ate.
- Etymology: state only what you actually know. If unsure, write a brief note and set confidence to "low". Never invent a source or a date.
- "nuance" compares the word with near-synonyms and explains when to use it, or is null.
- "related" holds up to 6 items; relation is a short label such as "near-synonym", "opposite", "broader".
- "why" is a short note addressed to the reader (under 12 words) on what in their life makes that example fit, or null. Never write "the person" or refer to the profile.
- Give a CEFR level only when you are confident; otherwise null.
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
