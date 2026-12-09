import { create } from 'zustand'
import {
  clearVoicePrepared,
  ensureTts,
  getActiveDevice,
  hasPreparedVoice,
  isModelLoaded,
  synthesize,
  type TtsDevice
} from '@/lib/tts'
import { useAppStore } from './useAppStore'

type TtsStatus = 'idle' | 'downloading' | 'ready' | 'error'
type TtsPhase = 'idle' | 'generating' | 'playing'

interface TtsState {
  status: TtsStatus
  phase: TtsPhase
  progress: number
  progressFile: string | null
  device: TtsDevice | null
  error: string | null
  activeText: string | null
  loaded: boolean
  play: (text: string) => Promise<void>
  stop: () => void
  preload: () => Promise<void>
}

let audioContext: AudioContext | null = null
let sourceNode: AudioBufferSourceNode | null = null

function getAudioContext(): AudioContext {
  if (!audioContext) audioContext = new AudioContext()
  return audioContext
}

function releaseAudio(): void {
  if (sourceNode) {
    sourceNode.onended = null
    try {
      sourceNode.stop()
    } catch {
      // Already stopped.
    }
    sourceNode.disconnect()
    sourceNode = null
  }
}

function friendlyAudioError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/no available backend|wasm|onnx|fetch|network/i.test(message)) {
    return "Couldn't start the local voice. Check the connection for the first download, then try again."
  }
  return message || "Couldn't generate audio."
}

export const useTtsStore = create<TtsState>((set, get) => ({
  status: hasPreparedVoice() ? 'ready' : 'idle',
  phase: 'idle',
  progress: 0,
  progressFile: null,
  device: getActiveDevice(),
  error: null,
  activeText: null,
  loaded: isModelLoaded(),

  play: async (text) => {
    const trimmed = text.trim()
    if (!trimmed) return

    const state = get()
    if (state.activeText === trimmed) {
      if (state.phase === 'playing') {
        get().stop()
      }
      return
    }

    releaseAudio()
    set({
      activeText: trimmed,
      phase: 'generating',
      error: null,
      progressFile: null
    })

    // Create or resume the audio context inside the click gesture.
    const context = getAudioContext()
    if (context.state === 'suspended') void context.resume()

    const { settings } = useAppStore.getState()
    try {
      const blob = await synthesize(trimmed, {
        voice: settings.voice,
        speed: settings.speed,
        onProgress: ({ file, percent }) => {
          set({
            status: 'downloading',
            progress: percent,
            progressFile: file.split('/').pop() ?? file
          })
        }
      })
      if (get().activeText !== trimmed) return

      const buffer = await context.decodeAudioData(await blob.arrayBuffer())
      if (get().activeText !== trimmed) return

      sourceNode = context.createBufferSource()
      sourceNode.buffer = buffer
      sourceNode.connect(context.destination)
      sourceNode.onended = () => {
        if (get().activeText === trimmed) {
          releaseAudio()
          set({ activeText: null, phase: 'idle' })
        }
      }
      sourceNode.start()
      set({
        status: 'ready',
        phase: 'playing',
        device: getActiveDevice(),
        loaded: isModelLoaded(),
        progress: 100,
        progressFile: null
      })
    } catch (error) {
      releaseAudio()
      const message = friendlyAudioError(error)
      const loaded = isModelLoaded()
      if (!loaded) clearVoicePrepared()
      set({
        activeText: null,
        phase: 'idle',
        status: loaded ? 'ready' : 'error',
        error: message,
        loaded
      })
      useAppStore.getState().showToast(message)
    }
  },

  stop: () => {
    releaseAudio()
    set({ activeText: null, phase: 'idle' })
  },

  preload: async () => {
    if (isModelLoaded()) {
      set({ status: 'ready', loaded: true, device: getActiveDevice(), error: null })
      return
    }
    releaseAudio()
    set({ status: 'downloading', progress: 0, progressFile: null, error: null })
    try {
      await ensureTts(({ file, percent }) => {
        set({ status: 'downloading', progress: percent, progressFile: file.split('/').pop() ?? file })
      })
      set({
        status: 'ready',
        progress: 100,
        progressFile: null,
        device: getActiveDevice(),
        loaded: true,
        error: null
      })
    } catch (error) {
      const message = friendlyAudioError(error)
      clearVoicePrepared()
      set({ status: 'error', error: message, progress: 0, loaded: false })
      useAppStore.getState().showToast(message)
    }
  }
}))