import { useAppStore } from '@/store/useAppStore'

export function Toast(): React.JSX.Element | null {
  const toast = useAppStore((state) => state.toast)
  const dismiss = useAppStore((state) => state.dismissToast)
  if (!toast) return null

  const runAction = (): void => {
    dismiss()
    toast.action?.run()
  }

  return (
    <div
      className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 px-4"
      role="status"
      aria-live="polite"
    >
      <div className="toast-in flex max-w-[min(90vw,560px)] items-center gap-2.5 rounded-full border border-line bg-elevated px-4 py-2 text-[12.5px] text-ink shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
        <span className="min-w-0 break-words">{toast.message}</span>
        {toast.action && (
          <button
            type="button"
            onClick={runAction}
            className="pointer-events-auto -mr-1 shrink-0 rounded-full px-2 py-0.5 text-[12px] font-medium text-accent transition-colors hover:bg-accent-soft"
          >
            {toast.action.label}
          </button>
        )}
      </div>
    </div>
  )
}
