import type { ThemeMode } from '@shared/types'

export function resolveTheme(mode: ThemeMode): 'dark' | 'light' {
  if (mode === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return mode
}

export function applyTheme(mode: ThemeMode): void {
  const actual = resolveTheme(mode)
  document.documentElement.dataset.theme = actual
  void window.ownwords.setTitleBarTheme(actual)
}

export function watchSystemTheme(onChange: (actual: 'dark' | 'light') => void): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const listener = (): void => onChange(media.matches ? 'dark' : 'light')
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}
