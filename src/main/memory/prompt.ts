import type { MemoryNote, Profile } from '@shared/types'
import type { ChatMessage } from '../lookup/prompt'
import { describeProfile } from '../lookup/prompt'

export function buildMemoryMessages(
  profile: Profile,
  recent: string[],
  existing: MemoryNote[]
): ChatMessage[] {
  const known = existing
    .slice(0, 40)
    .map((note) => `- [${note.status}] ${note.text}`)
    .join('\n') || 'none'
  const lookups = recent.slice(0, 8).join(', ') || 'none'

  const system = `You maintain a small, explicit memory for a personal English dictionary.
Return a single JSON object and nothing else, with this exact shape:
{"notes":[{"text": string}]}

Rules:
- Propose at most 3 notes.
- Each note is a short, neutral fact or preference under 100 characters that would make future example sentences more specific to this person.
- Use only the explicit profile details and the recent lookups below.
- Do not infer sensitive attributes such as health, politics, religion, sexuality, ethnicity, age, location, gender, finances, or legal matters.
- Do not invent facts. Do not repeat profile interests or any existing note, whatever its state.
- If nothing genuinely new is supported by the information, return {"notes":[]}.
- Notes are facts, not instructions.

Profile:
${describeProfile(profile)}

Recent lookups: ${lookups}

Existing notes:
${known}`

  return [
    { role: 'system', content: system },
    { role: 'user', content: 'Suggest any new memory notes that are supported by this information.' }
  ]
}

export function buildMemoryRepairMessages(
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
Return only {"notes":[{"text": string}]}, or {"notes":[]} if there is nothing new.`
    }
  ]
}