import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve('src/shared')
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@shared': resolve('src/shared')
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer/src'),
        '@shared': resolve('src/shared'),
        // The default entry is Node-only; the web bundle is self-contained
        // (Transformers.js + onnxruntime-web + espeak) and works in the renderer.
        'kokoro-js': resolve('node_modules/kokoro-js/dist/kokoro.web.js')
      }
    },
    plugins: [react(), tailwindcss()],
    build: {
      minify: 'esbuild'
    }
  }
})
