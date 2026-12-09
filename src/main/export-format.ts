import type { SavedEntry } from '@shared/types'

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