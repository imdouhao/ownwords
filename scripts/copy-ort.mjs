import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const sourceDir = join(root, 'node_modules/onnxruntime-web/dist')
const targetDir = join(root, 'src/renderer/public/ort')
const files = ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm']
const expectedVersion = '1.22.0-dev.20250409-89f8206ba4'

if (!existsSync(sourceDir)) {
  console.error('onnxruntime-web is not installed; run npm install first.')
  process.exit(1)
}

const version = JSON.parse(
  readFileSync(join(root, 'node_modules/onnxruntime-web/package.json'), 'utf8')
).version
if (version !== expectedVersion) {
  console.warn(
    `onnxruntime-web ${version} differs from the bundled runtime (${expectedVersion}); TTS may fail.`
  )
}

mkdirSync(targetDir, { recursive: true })
for (const file of files) {
  const source = join(sourceDir, file)
  if (!existsSync(source)) {
    console.error(`Missing onnxruntime-web asset: ${source}`)
    process.exit(1)
  }
  copyFileSync(source, join(targetDir, file))
}

console.log('Copied ONNX Runtime assets to src/renderer/public/ort')