import { useState } from 'react'
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X
} from 'lucide-react'
import type { MemoryNote, MemoryNoteStatus } from '@shared/types'
import { useAppStore } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

const STATUS_LABEL: Record<MemoryNoteStatus, string> = {
  proposed: 'Proposed',
  approved: 'Approved',
  rejected: 'Rejected'
}

const STATUS_STYLE: Record<MemoryNoteStatus, string> = {
  proposed: 'bg-amber-400/10 text-amber-500',
  approved: 'bg-emerald-400/10 text-emerald-500',
  rejected: 'bg-line/40 text-faint'
}

function friendlyError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  return raw
    .replace(/^Error invoking remote method '[^']+':\s*/, '')
    .replace(/^Error:\s*/, '')
    .trim()
}

function approvedSignature(notes: MemoryNote[]): string {
  return notes
    .filter((note) => note.status === 'approved')
    .map((note) => `${note.id}:${note.text}`)
    .sort()
    .join('|')
}

function sourceLabel(note: MemoryNote): string {
  return note.source === 'manual' ? 'Added by you' : 'Suggested from recent lookups'
}

export function MemoryNotes(): React.JSX.Element {
  const notes = useAppStore((state) => state.memoryNotes)
  const provider = useAppStore((state) => state.settings.provider)
  const entry = useAppStore((state) => state.entry)
  const suggestNotes = useAppStore((state) => state.suggestMemoryNotes)
  const addNote = useAppStore((state) => state.addMemoryNote)
  const setNoteStatus = useAppStore((state) => state.setMemoryNoteStatus)
  const updateNote = useAppStore((state) => state.updateMemoryNote)
  const deleteNote = useAppStore((state) => state.deleteMemoryNote)
  const regenerate = useAppStore((state) => state.regenerate)
  const setView = useAppStore((state) => state.setView)
  const showToast = useAppStore((state) => state.showToast)

  const [suggesting, setSuggesting] = useState(false)
  const [newText, setNewText] = useState('')
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [notesChanged, setNotesChanged] = useState(false)

  const canSuggest = provider !== 'mock'
  const proposed = notes.filter((note) => note.status === 'proposed')
  const approved = notes.filter((note) => note.status === 'approved')
  const rejected = notes.filter((note) => note.status === 'rejected')

  const applyChange = async (action: () => Promise<MemoryNote[]>): Promise<void> => {
    const before = approvedSignature(notes)
    try {
      const next = await action()
      if (approvedSignature(next) !== before) setNotesChanged(true)
    } catch (error) {
      showToast(friendlyError(error) || 'Could not update memory notes.')
    }
  }

  const handleSuggest = async (): Promise<void> => {
    if (!canSuggest || suggesting) return
    setSuggesting(true)
    try {
      const before = proposed.length
      const next = await suggestNotes()
      const added = next.filter((note) => note.status === 'proposed').length - before
      showToast(
        added > 0
          ? `${added} new note suggestion${added === 1 ? '' : 's'}`
          : 'No new notes suggested.'
      )
    } catch (error) {
      showToast(friendlyError(error) || 'Could not suggest notes.')
    } finally {
      setSuggesting(false)
    }
  }

  const handleAdd = async (): Promise<void> => {
    const text = newText.trim()
    if (!text || adding) return
    setAdding(true)
    try {
      const before = approvedSignature(notes)
      const next = await addNote(text)
      setNewText('')
      if (approvedSignature(next) !== before) setNotesChanged(true)
      showToast('Note added')
    } catch (error) {
      showToast(friendlyError(error) || 'Could not add the note.')
    } finally {
      setAdding(false)
    }
  }

  const handleStatus = async (note: MemoryNote, status: MemoryNoteStatus): Promise<void> => {
    await applyChange(() => setNoteStatus(note.id, status))
  }

  const handleDelete = async (note: MemoryNote): Promise<void> => {
    await applyChange(() => deleteNote(note.id))
  }

  const startEdit = (note: MemoryNote): void => {
    setEditingId(note.id)
    setEditText(note.text)
  }

  const saveEdit = async (note: MemoryNote): Promise<void> => {
    const text = editText.trim()
    if (!text || text === note.text) {
      setEditingId(null)
      return
    }
    await applyChange(() => updateNote(note.id, text))
    setEditingId(null)
  }

  const refreshExamples = (): void => {
    setView('search')
    void regenerate()
    setNotesChanged(false)
  }

  const renderNote = (note: MemoryNote): React.JSX.Element => {
    const editing = editingId === note.id
    return (
      <div
        key={note.id}
        className="rounded-xl border border-line/70 bg-elevated/30 p-3 transition-colors"
      >
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            {editing ? (
              <input
                value={editText}
                onChange={(event) => setEditText(event.target.value)}
                maxLength={160}
                autoFocus
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void saveEdit(note)
                  if (event.key === 'Escape') setEditingId(null)
                }}
                className="w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] text-ink outline-none focus:border-accent/60"
              />
            ) : (
              <p className="text-[12.5px] leading-relaxed text-ink">{note.text}</p>
            )}
            <p className="mt-1 text-[10px] text-faint">{sourceLabel(note)}</p>
          </div>
          <span
            className={cn(
              'shrink-0 rounded-full px-2 py-0.5 text-[9.5px]',
              STATUS_STYLE[note.status]
            )}
          >
            {STATUS_LABEL[note.status]}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {editing ? (
            <>
              <button
                type="button"
                onClick={() => void saveEdit(note)}
                className="flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-[10.5px] text-accent-ink"
              >
                <Check size={11} />
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[10.5px] text-muted hover:text-ink"
              >
                <X size={11} />
                Cancel
              </button>
            </>
          ) : (
            <>
              {note.status !== 'approved' && (
                <button
                  type="button"
                  onClick={() => void handleStatus(note, 'approved')}
                  className="flex items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-400/5 px-2 py-1 text-[10.5px] text-emerald-500 hover:bg-emerald-400/10"
                >
                  <Check size={11} />
                  {note.status === 'rejected' ? 'Restore' : 'Approve'}
                </button>
              )}
              {note.status !== 'rejected' && (
                <button
                  type="button"
                  onClick={() => void handleStatus(note, 'rejected')}
                  className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[10.5px] text-muted hover:text-ink"
                >
                  <X size={11} />
                  Reject
                </button>
              )}
              <button
                type="button"
                onClick={() => startEdit(note)}
                title="Edit note"
                className="flex h-6 w-6 items-center justify-center rounded-md text-faint hover:bg-elevated hover:text-ink"
              >
                <Pencil size={11} />
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(note)}
                title="Delete note"
                className="flex h-6 w-6 items-center justify-center rounded-md text-faint hover:bg-elevated hover:text-red-400"
              >
                <Trash2 size={11} />
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[13px] font-medium text-ink">Memory notes</h2>
          <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
            Short facts you have approved. Only approved notes are used in prompts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSuggest()}
          disabled={!canSuggest || suggesting}
          title={canSuggest ? 'Suggest notes from your profile and recent lookups' : 'Connect a model to get suggestions'}
          className="flex items-center gap-1.5 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:text-ink disabled:opacity-50"
        >
          {suggesting ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            <Sparkles size={12} className="text-accent" />
          )}
          {suggesting ? 'Thinking…' : 'Suggest notes'}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={newText}
          onChange={(event) => setNewText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void handleAdd()
          }}
          maxLength={160}
          placeholder="Add a note, e.g. preparing for IELTS"
          className="min-w-[180px] flex-1 rounded-lg border border-line bg-elevated px-3 py-2 text-[12px] text-ink outline-none placeholder:text-faint focus:border-accent/60"
        />
        <button
          type="button"
          onClick={() => void handleAdd()}
          disabled={!newText.trim() || adding}
          className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-[11.5px] text-accent-ink transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {adding ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
          Add
        </button>
      </div>

      <div className="mt-4 space-y-4">
        {notes.length === 0 && (
          <div className="rounded-xl border border-dashed border-line/80 p-3 text-[11px] leading-relaxed text-muted">
            No memory notes yet. Use <span className="text-ink">Suggest notes</span> or add one
            yourself. Nothing here is applied until you approve it.
          </div>
        )}

        {proposed.length > 0 && (
          <div>
            <p className="mb-2 text-[10px] uppercase tracking-[0.14em] text-faint">
              Waiting for approval · {proposed.length}
            </p>
            <div className="space-y-2">{proposed.map(renderNote)}</div>
          </div>
        )}

        {approved.length > 0 && (
          <div>
            <p className="mb-2 text-[10px] uppercase tracking-[0.14em] text-faint">
              Used in prompts · {approved.length}
            </p>
            <div className="space-y-2">{approved.map(renderNote)}</div>
          </div>
        )}

        {rejected.length > 0 && (
          <details className="rounded-xl border border-line/60 bg-elevated/20 p-3">
            <summary className="cursor-pointer text-[10.5px] text-faint">
              Rejected notes · {rejected.length}
            </summary>
            <div className="mt-3 space-y-2">{rejected.map(renderNote)}</div>
          </details>
        )}
      </div>

      <p className="mt-4 text-[10px] leading-relaxed text-faint">
        Suggestions use your profile and recent lookups. They are never applied until you
        approve them, and you can edit or delete anything here.
        {!canSuggest && ' Connect a model to enable suggestions.'}
      </p>

      {notesChanged && entry && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft/40 p-3">
          <p className="text-[11px] leading-relaxed text-muted">
            The open entry still uses the old notes.
          </p>
          <button
            type="button"
            onClick={refreshExamples}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:text-ink"
          >
            <RefreshCw size={11} />
            Refresh examples
          </button>
        </div>
      )}
    </section>
  )
}