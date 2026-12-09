import { app, dialog, type BrowserWindow } from 'electron'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ExportFormat, ExportResult } from '@shared/api'
import type { SavedEntry } from '@shared/types'
import { formatJson, formatMarkdown } from './export-format'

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
  const extension = format === 'markdown' ? 'md' : 'json'
  const options = {
    title: 'Export saved words',
    defaultPath: join(documentsDir(), `ownwords-saved-${new Date().toISOString().slice(0, 10)}.${extension}`),
    filters: [
      {
        name: format === 'markdown' ? 'Markdown' : 'JSON',
        extensions: [extension]
      }
    ]
  }
  const result = window
    ? await dialog.showSaveDialog(window, options)
    : await dialog.showSaveDialog(options)
  if (result.canceled || !result.filePath) return { ok: false, canceled: true }

  const content = format === 'markdown' ? formatMarkdown(saved) : formatJson(saved)
  await writeFile(result.filePath, content, 'utf8')
  return { ok: true, path: result.filePath }
}