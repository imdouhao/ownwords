import { z } from 'zod'

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export const EntryKind = z.enum(['word', 'phrase', 'sentence'])

export const SenseSchema = z.object({
  pos: z.string(),
  definition: z.string(),
  register: z.string().nullish(),
  domain: z.string().nullish()
})

export const ExampleSchema = z.object({
  text: z.string(),
  why: z.string().nullish(),
  translation: z.string().nullish()
})

export const EtymologySchema = z.object({
  text: z.string(),
  confidence: z.enum(['low', 'medium', 'high'])
})

export const RelatedSchema = z.object({
  word: z.string(),
  relation: z.string()
})

export const SentenceBreakdownSchema = z.object({
  meaning: z.string(),
  tone: z.string(),
  grammar: z.array(z.string()).default([]),
  idioms: z.array(z.string()).default([])
})

/**
 * Present only when the headword is not what the reader typed. The main process
 * always fills `input` from the query itself, so a model cannot invent it.
 */
export const CorrectionSchema = z.object({
  /** Exactly what the reader typed. */
  input: z.string(),
  /** One short line naming the change, in the dictionary's voice. */
  note: z.string()
})

export const EntrySchema = z.object({
  kind: EntryKind,
  headword: z.string(),
  ipa: z.string().nullish(),
  syllables: z.string().nullish(),
  cefr: z.enum(CEFR_LEVELS).nullish(),
  senses: z.array(SenseSchema).default([]),
  nuance: z.string().nullish(),
  collocations: z.array(z.string()).default([]),
  etymology: EtymologySchema.nullish(),
  examples: z.array(ExampleSchema).default([]),
  related: z.array(RelatedSchema).default([]),
  sentence: SentenceBreakdownSchema.nullish(),
  correction: CorrectionSchema.nullish()
})

export type Entry = z.infer<typeof EntrySchema>
export type EntryKind = z.infer<typeof EntryKind>
export type Sense = z.infer<typeof SenseSchema>
export type Example = z.infer<typeof ExampleSchema>
export type Etymology = z.infer<typeof EtymologySchema>
export type SentenceBreakdown = z.infer<typeof SentenceBreakdownSchema>
export type Correction = z.infer<typeof CorrectionSchema>

export const SavedEntrySchema = z.object({
  id: z.string(),
  input: z.string(),
  entry: EntrySchema,
  savedAt: z.number()
})

export type SavedEntry = z.infer<typeof SavedEntrySchema>

export const THEME_MODES = ['dark', 'light', 'system'] as const
export type ThemeMode = (typeof THEME_MODES)[number]

export const PROVIDER_IDS = ['mock', 'ollama', 'openai'] as const
export type ProviderId = (typeof PROVIDER_IDS)[number]

export interface Settings {
  theme: ThemeMode
  provider: ProviderId
  model: string
  /** Last model chosen for each provider, restored when switching back. */
  modelByProvider: Record<ProviderId, string>
  endpoints: {
    ollama: string
    openai: string
  }
  voice: string
  speed: number
  /** Still unconfigured: probe for a reachable provider on launch. */
  autoProvider: boolean
  /** False only on a genuinely fresh install; existing configs migrate to true. */
  onboarded: boolean
}

export interface Interest {
  label: string
  weight: number
}

export const InterestSchema = z.object({
  label: z.string().trim().min(1).max(60),
  weight: z.number().int().min(1).max(3)
})

export const ProfileDraftSchema = z.object({
  name: z.string().trim().max(80),
  interests: z.array(InterestSchema).max(12),
  background: z.string().max(1200),
  goals: z.string().max(1200),
  level: z.enum(CEFR_LEVELS)
})

export type ProfileDraft = z.infer<typeof ProfileDraftSchema>

export interface Profile {
  name: string
  interests: Interest[]
  background: string
  goals: string
  level: (typeof CEFR_LEVELS)[number]
  version: number
}

export interface HistoryItem {
  id: string
  kind: EntryKind
  /** The standard form of what was looked up; mistyped queries are not kept. */
  headword: string
  viewedAt: number
}

export interface AppInfo {
  name: string
  version: string
  platform: string
  mock: boolean
}
