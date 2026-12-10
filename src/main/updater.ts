import { app, type BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdateStatus } from '@shared/update'
import { canSelfUpdate, readableUpdateError } from '@shared/update'

let getWindow: () => BrowserWindow | null = () => null
let status: UpdateStatus = { state: 'idle', supported: false }
/** True once the updater is wired; false for builds that cannot replace themselves. */
let active = false
/**
 * A failure while checking silently at startup must not paint a red line in
 * Settings: the reader never asked for that check. A failure they clicked for
 * should be visible.
 */
let quiet = false

function publish(next: Partial<UpdateStatus>): void {
  status = { ...status, ...next }
  const win = getWindow()
  if (win && !win.isDestroyed()) win.webContents.send('update:status', status)
}

function unsupportedReason(): string {
  if (!app.isPackaged) return 'Development builds do not check for updates.'
  return 'This copy is managed by your package manager, so Ownwords cannot replace it.'
}

export function initUpdater(getWindowFn: () => BrowserWindow | null): void {
  getWindow = getWindowFn
  const supported = canSelfUpdate({
    packaged: app.isPackaged,
    platform: process.platform,
    appImage: process.env['APPIMAGE']
  })

  if (!supported) {
    status = {
      state: 'idle',
      supported: false,
      version: app.getVersion(),
      message: unsupportedReason()
    }
    return
  }

  status = { state: 'idle', supported: true, version: app.getVersion() }
  active = true

  // An update is 100 MB or more. Ask before spending someone's bandwidth.
  autoUpdater.autoDownload = false
  // If they say yes to the download but quit first, install on next launch
  // rather than downloading the same thing twice.
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowPrerelease = false
  autoUpdater.logger = null

  autoUpdater.on('checking-for-update', () => publish({ state: 'checking', message: undefined }))
  autoUpdater.on('update-available', (info) =>
    publish({ state: 'available', version: info.version, message: undefined })
  )
  autoUpdater.on('update-not-available', () =>
    publish({ state: 'current', version: app.getVersion(), message: undefined })
  )
  autoUpdater.on('download-progress', (progress) =>
    publish({ state: 'downloading', percent: Math.round(progress.percent) })
  )
  autoUpdater.on('update-downloaded', (info) =>
    publish({ state: 'ready', version: info.version, percent: 100, message: undefined })
  )
  autoUpdater.on('error', (error) => {
    if (quiet) {
      publish({ state: 'idle', message: undefined })
      return
    }
    publish({ state: 'error', message: readableUpdateError(error) })
  })
}

export function getUpdateStatus(): UpdateStatus {
  return status
}

async function runCheck(quietCheck: boolean): Promise<UpdateStatus> {
  if (!active) return status
  if (status.state === 'checking' || status.state === 'downloading') return status
  quiet = quietCheck
  publish({ state: 'checking', message: undefined })
  try {
    await autoUpdater.checkForUpdates()
  } catch (error) {
    if (quietCheck) publish({ state: 'idle', message: undefined })
    else publish({ state: 'error', message: readableUpdateError(error) })
  }
  return status
}

/** Asked for by the reader: failures are theirs to see. */
export function checkForUpdates(): Promise<UpdateStatus> {
  return runCheck(false)
}

/** Unprompted startup check: only a found update surfaces. */
export function scheduleStartupCheck(delayMs = 8000): void {
  if (!active) return
  const timer = setTimeout(() => void runCheck(true), delayMs)
  timer.unref()
}

export async function downloadUpdate(): Promise<UpdateStatus> {
  if (!active || status.state !== 'available') return status
  quiet = false
  publish({ state: 'downloading', percent: 0, message: undefined })
  try {
    await autoUpdater.downloadUpdate()
  } catch (error) {
    publish({ state: 'error', message: readableUpdateError(error) })
  }
  return status
}

export function installUpdate(): void {
  if (!active || status.state !== 'ready') return
  // Quits the app, swaps the bundle, relaunches. Nothing after this runs.
  autoUpdater.quitAndInstall()
}
