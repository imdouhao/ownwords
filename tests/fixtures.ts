import type { Entry, Profile } from '@shared/types'

export const PROFILE: Profile = {
  name: '',
  interests: [],
  background: '',
  goals: '',
  level: 'B2',
  version: 1
}

/** A complete, valid entry of the shape the model is asked to produce. */
export const FULL_ENTRY: Entry = {
  kind: 'word',
  headword: 'lucid',
  ipa: '/ˈluː.sɪd/',
  syllables: 'lu·cid',
  cefr: 'B2',
  senses: [
    { pos: 'adj', definition: 'easy to understand', register: null, domain: null },
    { pos: 'adj', definition: 'thinking clearly', register: null, domain: null }
  ],
  nuance: 'Shorter than "clear", less formal.',
  collocations: ['a lucid explanation', 'lucid dreaming'],
  etymology: { text: 'From Latin lucidus, "bright".', confidence: 'high' },
  examples: [
    {
      text: 'Her lucid explanation of the tax code saved the meeting.',
      why: 'you file your own taxes',
      translation: null
    },
    { text: 'He was lucid again by morning.', why: null, translation: null }
  ],
  related: [
    { word: 'clear', relation: 'near-synonym' },
    { word: 'vague', relation: 'opposite' }
  ],
  sentence: null
}

/** Minimal valid entry for cache tests, where only the key matters. */
export function makeEntry(headword: string): Entry {
  return {
    kind: 'word',
    headword,
    senses: [{ pos: 'noun', definition: `the meaning of ${headword}` }],
    collocations: [],
    examples: [{ text: `A sentence using ${headword}.` }],
    related: [],
    sentence: null
  }
}

export const entryJson = (entry: Entry): string => JSON.stringify(entry)
