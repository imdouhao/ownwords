import type { Entry } from '@shared/types'

const attenuate: Entry = {
  kind: 'word',
  headword: 'attenuate',
  ipa: '/əˈten.ju.eɪt/',
  syllables: 'at·ten·u·ate',
  cefr: 'B2',
  senses: [
    {
      pos: 'verb',
      definition: 'To reduce the strength, force, or value of something.',
      register: 'formal, technical',
      domain: 'general'
    }
  ],
  nuance:
    'More precise than “weaken” and more neutral than “dilute”. In engineering it is the standard word for reducing a signal; outside technical writing it can sound slightly clinical, so “soften” or “reduce” are safer in casual conversation.',
  collocations: [
    'attenuate the signal',
    'attenuated vaccine',
    'attenuate the effect',
    'attenuate risk'
  ],
  etymology: {
    text: 'From Latin attenuatus, past participle of attenuare (“to make thin”), from ad- (“to”) + tenuis (“thin”). The same root gives English “tenuous”.',
    confidence: 'high'
  },
  examples: [
    {
      text: 'The low-pass filter attenuates everything above 8 kHz, which is why the hats sound duller.',
      why: 'Uses your interest in music production, where the word appears constantly.',
      translation: null
    },
    {
      text: 'New rate limits attenuate bursts of traffic instead of rejecting them outright.',
      why: 'Frames it in software, another of your interests.',
      translation: null
    },
    {
      text: 'Thick curtains attenuate street noise more effectively than blinds.',
      why: 'An everyday example for contrast.',
      translation: null
    }
  ],
  related: [
    { word: 'dampen', relation: 'near-synonym' },
    { word: 'weaken', relation: 'broader' },
    { word: 'amplify', relation: 'opposite' }
  ]
}

const serendipity: Entry = {
  kind: 'word',
  headword: 'serendipity',
  ipa: '/ˌser.ənˈdɪp.ə.ti/',
  syllables: 'ser·en·dip·i·ty',
  cefr: 'C1',
  senses: [
    {
      pos: 'noun',
      definition: 'The chance occurrence of a happy or useful discovery.',
      register: 'neutral, slightly literary',
      domain: 'general'
    }
  ],
  nuance:
    'It implies that luck did the work: you were not searching for the thing you found. It is often used for scientific and creative discoveries, and can sound romantic in everyday speech — “I found it by pure serendipity” is fine, but “lucky” is more casual.',
  collocations: ['pure serendipity', 'a moment of serendipity', 'by serendipity', 'a serendipitous discovery'],
  etymology: {
    text: 'Coined in 1754 by Horace Walpole, after the fairy tale The Three Princes of Serendip, whose heroes kept making fortunate discoveries by accident. “Serendip” is an old name for Sri Lanka.',
    confidence: 'high'
  },
  examples: [
    {
      text: 'I was digging through a sample pack for a kick drum and found the perfect pad by serendipity.',
      why: 'Ties to your music production interest.',
      translation: null
    },
    {
      text: 'The bug turned out to be a feature users loved — a bit of serendipity in an otherwise grim refactor.',
      why: 'Reframes it in software work.',
      translation: null
    }
  ],
  related: [
    { word: 'chance', relation: 'broader' },
    { word: 'fluke', relation: 'informal near-synonym' },
    { word: 'coincidence', relation: 'related' }
  ]
}

const breakTheIce: Entry = {
  kind: 'phrase',
  headword: 'break the ice',
  ipa: '/ˌbreɪk ði ˈaɪs/',
  syllables: 'break the ice',
  cefr: 'B2',
  senses: [
    {
      pos: 'idiom',
      definition: 'To make people feel more relaxed and willing to talk, especially when they have just met.',
      register: 'informal, conversational',
      domain: 'social'
    }
  ],
  nuance:
    'Notice the definite article: it is “break the ice”, never “break ice”. It usually describes a first meeting or a tense silence. “An ice-breaker” is the activity or remark that does it.',
  collocations: ['break the ice with a joke', 'a natural ice-breaker', 'help break the ice'],
  etymology: {
    text: 'From ships clearing a channel through frozen water so others could follow. The figurative sense — clearing the way for conversation — is recorded from the 17th century.',
    confidence: 'medium'
  },
  examples: [
    {
      text: 'He broke the ice at the meetup by asking what everyone was building that week.',
      why: 'A software-community setting you would recognise.',
      translation: null
    },
    {
      text: 'A playlist is a good way to break the ice in a studio session before anyone has played a note.',
      why: 'Brings in music production.',
      translation: null
    }
  ],
  related: [
    { word: 'warm up', relation: 'similar' },
    { word: 'get the ball rolling', relation: 'related' }
  ]
}

const thatShipHasSailed: Entry = {
  kind: 'sentence',
  headword: 'That ship has sailed.',
  ipa: '/ðæt ʃɪp hæz seɪld/',
  syllables: null,
  cefr: 'B2',
  senses: [],
  nuance:
    'It is usually said gently to close a discussion about an opportunity that is gone, not to criticise the other person. The contraction “that ship’s sailed” is common in speech.',
  collocations: [],
  etymology: {
    text: 'A nautical metaphor: once a ship has left port, you cannot board it. Recorded as an idiom in English since the 19th century.',
    confidence: 'medium'
  },
  examples: [
    {
      text: '“Could we still get tickets for the early show?” “That ship has sailed — it sold out on Tuesday.”',
      why: 'Shows how the idiom lands in a real exchange.',
      translation: null
    }
  ],
  related: [
    { word: 'water under the bridge', relation: 'related idiom' },
    { word: 'miss the boat', relation: 'similar idiom' }
  ],
  sentence: {
    meaning:
      'The chance to do something has passed, so it is no longer worth pursuing or discussing.',
    tone: 'Resigned and a little wry; friendly rather than harsh.',
    grammar: [
      'Present perfect “has sailed” links a past departure to the present result: the opportunity is gone now.',
      '“That” points back to an opportunity both speakers already know about.',
      'It is a full clause used as a complete conversational turn.'
    ],
    idioms: ['that ship has sailed', 'miss the boat', 'water under the bridge']
  }
}

const curated: Entry[] = [attenuate, serendipity, breakTheIce, thatShipHasSailed]

function looksLikeSentence(input: string): boolean {
  const words = input.trim().split(/\s+/)
  return words.length >= 4 || /[.!?]$/.test(input.trim())
}

function genericWord(input: string): Entry {
  const headword = input.trim().replace(/^["'“”]+|["'“”]+$/g, '')
  return {
    kind: 'word',
    headword,
    ipa: null,
    syllables: null,
    cefr: 'B2',
    senses: [
      {
        pos: 'noun',
        definition: `A preview entry for “${headword}”. The mock provider is answering so the interface can be explored before an AI model is connected.`,
        register: 'placeholder',
        domain: 'demo'
      }
    ],
    nuance:
      'Connect Ollama or an OpenAI-compatible endpoint in Settings and this card becomes a real explanation, with examples shaped by your interests.',
    collocations: ['connect a provider', 'add interests to your profile', 'search any word'],
    etymology: {
      text: 'Not available in the mock provider.',
      confidence: 'low'
    },
    examples: [
      {
        text: `“${headword}” would appear here inside a sentence drawn from one of your interests.`,
        why: 'This is where personalisation shows up.',
        translation: null
      },
      {
        text: 'Once you approve a few memory notes, the examples start to feel like they were written for you.',
        why: 'The goal of the whole app, in one sentence.',
        translation: null
      }
    ],
    related: []
  }
}

function genericPhrase(input: string): Entry {
  const entry = genericWord(input)
  return {
    ...entry,
    kind: 'phrase',
    ipa: null,
    senses: [{ pos: 'phrase', definition: entry.senses[0].definition, register: 'placeholder', domain: 'demo' }]
  }
}

function genericSentence(input: string): Entry {
  return {
    kind: 'sentence',
    headword: input.trim(),
    ipa: null,
    syllables: null,
    cefr: 'B2',
    senses: [],
    nuance: null,
    collocations: [],
    etymology: null,
    examples: [],
    related: [],
    sentence: {
      meaning: 'This is a preview. Connect a provider to get a plain-language explanation of the sentence.',
      tone: 'Unknown without a model.',
      grammar: ['Grammar notes appear here once a provider is connected.'],
      idioms: []
    }
  }
}

export function mockLookup(input: string): Entry {
  const normalised = input.trim().toLowerCase().replace(/[.!?]+$/g, '')
  const match = curated.find((entry) => entry.headword.toLowerCase().replace(/[.!?]+$/g, '') === normalised)
  if (match) return match
  if (looksLikeSentence(input)) return genericSentence(input)
  if (input.trim().split(/\s+/).length > 1) return genericPhrase(input)
  return genericWord(input)
}
