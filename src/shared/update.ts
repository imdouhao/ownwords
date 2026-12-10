/** Where the app is in the update lifecycle. */
export type UpdateState =
  | 'idle'
  | 'checking'
  | 'current'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'error'

export interface UpdateStatus {
  state: UpdateState
  /** Version on offer, or the running version when there is nothing newer. */
  version?: string
  /** 0–100 while a download is in flight. */
  percent?: number
  /** Why the last attempt failed, or why this build cannot self-update. */
  message?: string
  /** False for a development run or a copy installed by a package manager. */
  supported: boolean
}

/**
 * Only a packaged app can replace itself, and on Linux only an AppImage can:
 * a deb belongs to the system package manager, and electron-updater has no way
 * to swap one out. The AppImage runtime sets APPIMAGE to its own path, so its
 * presence is the test.
 */
export function canSelfUpdate(input: {
  packaged: boolean
  platform: string
  appImage?: string | undefined
}): boolean {
  if (!input.packaged) return false
  if (input.platform === 'linux') return Boolean(input.appImage)
  return true
}

/**
 * First line of an updater failure, with the two failures worth translating:
 * an unreachable feed and a release that carries no update metadata.
 */
export function readableUpdateError(error: unknown): string {
  const raw = (error instanceof Error ? error.message : String(error ?? ''))
    .split('\n')[0]
    .trim()
  if (!raw) return 'The update check failed.'
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|net::/i.test(raw)) {
    return 'Could not reach the update server.'
  }
  if (/404|Cannot find latest|no published versions/i.test(raw)) {
    return 'This build has no update feed yet.'
  }
  return raw
}
