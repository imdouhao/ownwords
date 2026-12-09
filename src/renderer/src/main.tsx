import '@fontsource-variable/inter'
import '@fontsource-variable/fraunces'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

if (import.meta.env.DEV) {
  void import('./store/useTtsStore').then(({ useTtsStore }) => {
    ;(window as unknown as Record<string, unknown>).__tts = useTtsStore
  })
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)
