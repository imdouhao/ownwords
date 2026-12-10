import { app, dialog, type BrowserWindow } from 'electron'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ExportFormat, ExportResult } from '@shared/api'
import type { SavedEntry } from '@shared/types'
import { formatAnki, formatCsv, formatJson, formatMarkdown } from './export-format'

interface FormatSpec {
  extension: string
  label: string
  /** Filename before the date, so an Anki file is not mistaken for a plain CSV. */
  stem: string
  encode: (saved: SavedEntry[]) => string
}

const FORMATS: Record<ExportFormat, FormatSpec> = {
  markdown: { extension: 'md', label: 'Markdown', stem: 'ownwords-saved', encode: formatMarkdown },
  json: { extension: 'json', label: 'JSON', stem: 'ownwords-saved', encode: formatJson },
  csv: { extension: 'csv', label: 'CSV', stem: 'ownwords-saved', encode: formatCsv },
  anki: { extension: 'csv', label: 'Anki deck', stem: 'ownwords-anki', encode: formatAnki }
}

function documentsDir(): string {
  try {
    return app.getPath('documents')
  } catch {
    return app.getPath('home')
  }
}

export async function exportSaved(
  window: BrowserWindow | null,
  saved: SavedEntry[],
  format: ExportFormat
): Promise<ExportResult> {
  const spec = FORMATS[format]
  const date = new Date().toISOString().slice(0, 10)
  const options = {
    title: 'Export saved words',
    defaultPath: join(documentsDir(), `${spec.stem}-${date}.${spec.extension}`),
    filters: [{ name: spec.label, extensions: [spec.extension] }]
  }
  const result = window
    ? await dialog.showSaveDialog(window, options)
    : await dialog.showSaveDialog(options)
  if (result.canceled || !result.filePath) return { ok: false, canceled: true }

  await writeFile(result.filePath, spec.encode(saved), 'utf8')
  return { ok: true, path: result.filePath }
}
