import { useAppStore } from '@/store/useAppStore'

export function Toast(): React.JSX.Element | null {
  const toast = useAppStore((state) => state.toast)
  if (!toast) return null

  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2">
      <div className="toast-in flex items-center gap-2.5 rounded-full border border-line bg-elevated px-4 py-2 text-[12.5px] text-ink shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)]">
        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
        {toast}
      </div>
    </div>
  )
}
