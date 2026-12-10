import type { Entry, SavedEntry } from '@shared/types'

function savedDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

function markdownEntry(item: SavedEntry): string {
  const entry = item.entry
  const lines: string[] = [`## ${entry.headword}`]
  const meta = [entry.kind.toUpperCase()]
  if (entry.cefr) meta.push(entry.cefr)
  if (entry.ipa) meta.push(entry.ipa)
  if (entry.syllables) meta.push(entry.syllables)
  lines.push(`*${meta.join(' · ')}*`, '')

  if (entry.senses.length > 0) {
    lines.push('**Definitions**')
    for (const sense of entry.senses) {
      const pos = sense.pos ? `*${sense.pos}* ` : ''
      const register = sense.register ? ` — ${sense.register}` : ''
      lines.push(`- ${pos}${sense.definition}${register}`)
    }
    lines.push('')
  }

  if (entry.sentence) {
    lines.push('**In plain words**', entry.sentence.meaning, '')
    if (entry.sentence.tone) lines.push(`**Tone:** ${entry.sentence.tone}`, '')
    if (entry.sentence.grammar.length > 0) {
      lines.push('**Grammar**')
      for (const point of entry.sentence.grammar) lines.push(`- ${point}`)
      lines.push('')
    }
    if (entry.sentence.idioms.length > 0) {
      lines.push(`**Idioms:** ${entry.sentence.idioms.join(', ')}`, '')
    }
  }

  if (entry.nuance) lines.push('**Nuance**', entry.nuance, '')

  if (entry.examples.length > 0) {
    lines.push('**Examples**')
    entry.examples.forEach((example, index) => {
      const why = example.why ? ` — *${example.why}*` : ''
      lines.push(`${index + 1}. ${example.text}${why}`)
    })
    lines.push('')
  }

  if (entry.collocations.length > 0) {
    lines.push(`**Collocations:** ${entry.collocations.join(', ')}`, '')
  }

  if (entry.etymology) {
    lines.push(
      `**Etymology** (${entry.etymology.confidence} confidence)`,
      entry.etymology.text,
      ''
    )
  }

  if (entry.related.length > 0) {
    lines.push(
      `**Related:** ${entry.related.map((item) => `${item.word} (${item.relation})`).join(', ')}`,
      ''
    )
  }

  lines.push(`*Saved ${savedDate(item.savedAt)}*`)
  return lines.join('\n')
}

export function formatMarkdown(saved: SavedEntry[]): string {
  const count = saved.length === 1 ? '1 entry' : `${saved.length} entries`
  const parts = [
    '# Ownwords — saved words',
    `Exported ${new Date().toISOString()} · ${count}`,
    '',
    ...saved.map((item, index) => {
      const block = markdownEntry(item)
      return index < saved.length - 1 ? `${block}\n\n---\n` : block
    })
  ]
  return `${parts.join('\n')}\n`
}

export function formatJson(saved: SavedEntry[]): string {
  return `${JSON.stringify(
    {
      app: 'Ownwords',
      exportedAt: new Date().toISOString(),
      words: saved
    },
    null,
    2
  )}\n`
}

/* CSV and Anki share one rule set: a record is exactly one line, because a
 * table and an Anki note both read a wrapped record badly. Everything embedded
 * is flattened or turned into markup, never left as a raw newline. */

/** RFC 4180: quote only when the field needs it, and double its own quotes. */
function csvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

function csvRow(fields: string[]): string {
  return fields.map((field) => csvField(flatten(field))).join(',')
}

function flatten(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim()
}

function sensesText(entry: Entry): string {
  return entry.senses
    .map((sense) => {
      const pos = sense.pos ? `${sense.pos}: ` : ''
      const register = sense.register ? ` (${sense.register})` : ''
      return `${pos}${sense.definition}${register}`
    })
    .join(' | ')
}

const CSV_COLUMNS = [
  'headword',
  'kind',
  'ipa',
  'syllables',
  'cefr',
  'senses',
  'nuance',
  'examples',
  'collocations',
  'etymology',
  'related',
  'meaning',
  'tone',
  'grammar',
  'idioms',
  'saved'
]

/**
 * One row per entry, for a spreadsheet or a review pass over the collection.
 * The byte-order mark is deliberate: without it Excel reads the IPA and the
 * typographic quotes as the system code page and shows mojibake.
 */
export function formatCsv(saved: SavedEntry[]): string {
  const rows = saved.map(({ entry, savedAt }) =>
    csvRow([
      entry.headword,
      entry.kind,
      entry.ipa ?? '',
      entry.syllables ?? '',
      entry.cefr ?? '',
      sensesText(entry),
      entry.nuance ?? '',
      entry.examples.map((example) => example.text).join(' | '),
      entry.collocations.join(' | '),
      entry.etymology ? `${entry.etymology.text} (${entry.etymology.confidence})` : '',
      entry.related.map((item) => `${item.word} (${item.relation})`).join(' | '),
      entry.sentence?.meaning ?? '',
      entry.sentence?.tone ?? '',
      entry.sentence?.grammar.join(' | ') ?? '',
      entry.sentence?.idioms.join(' | ') ?? '',
      savedDate(savedAt)
    ])
  )
  return `\ufeff${[CSV_COLUMNS.join(','), ...rows].join('\n')}\n`
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function ankiFront(entry: Entry): string {
  const parts = [`<b>${escapeHtml(entry.headword)}</b>`]
  if (entry.ipa) parts.push(`<i>${escapeHtml(entry.ipa)}</i>`)
  return parts.join('<br>')
}

function ankiBack(entry: Entry): string {
  const blocks: string[] = []

  if (entry.senses.length > 0) {
    const items = entry.senses
      .map((sense) => {
        const pos = sense.pos ? `<i>${escapeHtml(sense.pos)}</i> ` : ''
        return `<li>${pos}${escapeHtml(sense.definition)}</li>`
      })
      .join('')
    blocks.push(`<ol>${items}</ol>`)
  }

  if (entry.sentence) {
    blocks.push(`<div>${escapeHtml(entry.sentence.meaning)}</div>`)
    if (entry.sentence.grammar.length > 0) {
      const items = entry.sentence.grammar.map((point) => `<li>${escapeHtml(point)}</li>`).join('')
      blocks.push(`<ul>${items}</ul>`)
    }
  }

  if (entry.nuance) blocks.push(`<div><b>Nuance:</b> ${escapeHtml(entry.nuance)}</div>`)

  if (entry.examples.length > 0) {
    const items = entry.examples.map((example) => `<li>${escapeHtml(example.text)}</li>`).join('')
    blocks.push(`<ul>${items}</ul>`)
  }

  if (entry.collocations.length > 0) {
    const words = entry.collocations.map(escapeHtml).join(', ')
    blocks.push(`<div><b>Collocations:</b> ${words}</div>`)
  }

  if (entry.etymology) {
    const note = `<small><b>Etymology</b> (${entry.etymology.confidence}): ${escapeHtml(entry.etymology.text)}</small>`
    blocks.push(`<div>${note}</div>`)
  }

  if (entry.related.length > 0) {
    const words = entry.related
      .map((item) => `${escapeHtml(item.word)} (${escapeHtml(item.relation)})`)
      .join(', ')
    blocks.push(`<div><small><b>Related:</b> ${words}</small></div>`)
  }

  return blocks.join('<br>')
}

/** Anki tags are space-separated and cannot contain spaces themselves. */
function ankiTags(entry: Entry): string {
  const tags = ['ownwords', `ownwords::${entry.kind}`]
  if (entry.cefr) tags.push(`cefr::${entry.cefr.toLowerCase()}`)
  return tags.join(' ')
}

/**
 * A three-column file Anki imports as one note per entry: front, back, tags.
 * No header row, because Anki imports the first line as a note rather than
 * skipping it. No byte-order mark either — Anki strips it, but if anything else
 * reads the file it would land inside the first card's front.
 */
export function formatAnki(saved: SavedEntry[]): string {
  const rows = saved.map(({ entry }) =>
    csvRow([ankiFront(entry), ankiBack(entry), ankiTags(entry)])
  )
  return `${rows.join('\n')}\n`
}