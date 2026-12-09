import type { Entry } from '@shared/types'

type MockEntry = Entry & { altExamples?: Entry['examples'] }

const attenuate: MockEntry = {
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
  altExamples: [
    {
      text: 'A gentle compressor attenuates the loudest peaks so the mix stops clipping.',
      why: 'A different music-production situation.',
      translation: null
    },
    {
      text: 'The gateway attenuates request bursts before they can overwhelm the queue.',
      why: 'A fresh software example.',
      translation: null
    },
    {
      text: 'She attenuated the porch light with a sheet so it would not wake the neighbours.',
      why: 'Everyday use, away from technical contexts.',
      translation: null
    }
  ],
  related: [
    { word: 'dampen', relation: 'near-synonym' },
    { word: 'weaken', relation: 'broader' },
    { word: 'amplify', relation: 'opposite' }
  ]
}

const serendipity: MockEntry = {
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
  altExamples: [
    {
      text: 'Looking for a bass preset, I found a shimmer pad that ended up carrying the whole track — serendipity.',
      why: 'A different music-production story.',
      translation: null
    },
    {
      text: 'The outage led us to a cache bug whose fix cut latency in half: pure serendipity.',
      why: 'Software work, framed as an unexpected win.',
      translation: null
    }
  ],
  related: [
    { word: 'chance', relation: 'broader' },
    { word: 'fluke', relation: 'informal near-synonym' },
    { word: 'coincidence', relation: 'related' }
  ]
}

const breakTheIce: MockEntry = {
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
  altExamples: [
    {
      text: 'Nobody in the standup knew each other, so she broke the ice by demoing the bug she had chased all morning.',
      why: 'A fresh software-team scene.',
      translation: null
    },
    {
      text: 'He broke the ice at the listening party by asking everyone to name the first album they loved.',
      why: 'A music setting instead of the studio session.',
      translation: null
    }
  ],
  related: [
    { word: 'warm up', relation: 'similar' },
    { word: 'get the ball rolling', relation: 'related' }
  ]
}

const thatShipHasSailed: MockEntry = {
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
  altExamples: [
    {
      text: '“Is there any way to get the grant now?” “That ship has sailed — the deadline was Friday.”',
      why: 'A different everyday exchange.',
      translation: null
    },
    {
      text: 'We kept putting off the venue booking, and now that ship has sailed.',
      why: 'Shows it in a short narrative.',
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

const curated: MockEntry[] = [attenuate, serendipity, breakTheIce, thatShipHasSailed]

function looksLikeSentence(input: string): boolean {
  const words = input.trim().split(/\s+/)
  return words.length >= 4 || /[.!?]$/.test(input.trim())
}

function genericWord(input: string, fresh = false): Entry {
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
    examples: fresh
      ? [
          {
            text: `Another preview sentence for “${headword}” would live here, in a situation from a different interest.`,
            why: 'Preview mode cycles placeholder examples.',
            translation: null
          },
          {
            text: `Connect a model and Regenerate will write a genuinely new sentence about “${headword}” each time.`,
            why: 'Regeneration needs a real provider.',
            translation: null
          }
        ]
      : [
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

function genericPhrase(input: string, fresh = false): Entry {
  const entry = genericWord(input, fresh)
  return {
    ...entry,
    kind: 'phrase',
    ipa: null,
    senses: [{ pos: 'phrase', definition: entry.senses[0].definition, register: 'placeholder', domain: 'demo' }]
  }
}

function genericSentence(input: string, fresh = false): Entry {
  const headword = input.trim()
  return {
    kind: 'sentence',
    headword,
    ipa: null,
    syllables: null,
    cefr: 'B2',
    senses: [],
    nuance: null,
    collocations: [],
    etymology: null,
    examples: fresh
      ? [
          {
            text: `A second preview exchange showing “${headword}” in use would appear here after a model is connected.`,
            why: 'Preview mode cycles placeholder examples.',
            translation: null
          }
        ]
      : [
          {
            text: `A short exchange showing “${headword}” in use would appear here with a real provider.`,
            why: 'This is where sentence usage examples show up.',
            translation: null
          }
        ],
    related: [],
    sentence: {
      meaning: 'This is a preview. Connect a provider to get a plain-language explanation of the sentence.',
      tone: 'Unknown without a model.',
      grammar: ['Grammar notes appear here once a provider is connected.'],
      idioms: []
    }
  }
}

function stripAlternates(entry: MockEntry): Entry {
  const { altExamples: _altExamples, ...rest } = entry
  return rest
}

function withFreshExamples(entry: MockEntry, avoidExamples: string[]): Entry {
  const plain = stripAlternates(entry)
  if (avoidExamples.length === 0) return plain
  const avoid = new Set(avoidExamples.map((text) => text.trim().toLowerCase()))
  const pool = [...entry.examples, ...(entry.altExamples ?? [])].filter(
    (example) => !avoid.has(example.text.trim().toLowerCase())
  )
  return pool.length > 0 ? { ...plain, examples: pool.slice(0, 4) } : plain
}

export function mockLookup(input: string, avoidExamples: string[] = []): Entry {
  const fresh = avoidExamples.length > 0
  const normalised = input.trim().toLowerCase().replace(/[.!?]+$/g, '')
  const match = curated.find((entry) => entry.headword.toLowerCase().replace(/[.!?]+$/g, '') === normalised)
  if (match) return withFreshExamples(match, avoidExamples)
  if (looksLikeSentence(input)) return genericSentence(input, fresh)
  if (input.trim().split(/\s+/).length > 1) return genericPhrase(input, fresh)
  return genericWord(input, fresh)
}
