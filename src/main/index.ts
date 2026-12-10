import { app, BrowserWindow, nativeTheme, shell } from 'electron'
import { join } from 'node:path'
import { autoConfigureProvider, warmConfiguredProvider } from './autoprovider'
import { applyInitialTitleBar, registerIpc } from './ipc'
import * as lookupCache from './lookup-cache'
import * as store from './store'
import { initUpdater, scheduleStartupCheck } from './updater'

if (!app.isPackaged) {
  app.commandLine.appendSwitch('remote-debugging-port', '9222')
}

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('password-store', 'gnome-libsecret')
  // Chromium keeps WebGPU behind a flag on Linux; without it WebGPU silently
  // falls back to WASM and Kokoro is several times slower.
  app.commandLine.appendSwitch('enable-unsafe-webgpu')
  app.commandLine.appendSwitch('enable-features', 'Vulkan')
}

let mainWindow: BrowserWindow | null = null

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
}

app.setName('Ownwords')

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 900,
    minHeight: 620,
    show: false,
    backgroundColor: '#0b0c0f',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'hidden',
    trafficLightPosition: { x: 18, y: 16 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  mainWindow.webContents.on('before-input-event', (_event, input) => {
    if (input.type === 'keyDown' && input.key === 'F12') {
      mainWindow?.webContents.toggleDevTools()
    }
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  void store.getSettings().then((settings) => {
    if (!mainWindow) return
    applyInitialTitleBar(mainWindow, settings.theme)
  })
}

registerIpc(() => mainWindow)
initUpdater(() => mainWindow)

app.on('second-instance', () => {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.focus()
})

app.whenReady().then(async () => {
  if (process.platform === 'win32') app.setAppUserModelId('app.ownwords')
  await autoConfigureProvider()
  // Read the persisted lookup cache before the first query can touch it.
  void lookupCache.load()
  createWindow()
  // Load the voice-adjacent Ollama model while the window paints, so the first
  // lookup is not stuck behind a cold model load.
  void warmConfiguredProvider()

  // Late enough not to compete with the first paint or the first lookup, and
  // silent: a failure here is nobody's business until they ask.
  scheduleStartupCheck()

  nativeTheme.on('updated', () => {
    void store.getSettings().then((settings) => {
      if (settings.theme === 'system' && mainWindow) {
        applyInitialTitleBar(mainWindow, 'system')
      }
    })
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// Give a lookup-cache write started moments ago a chance to reach the disk.
let flushPendingOnQuit = false
app.on('will-quit', (event) => {
  if (flushPendingOnQuit) return
  flushPendingOnQuit = true
  event.preventDefault()
  void lookupCache.flush().finally(() => app.quit())
})
