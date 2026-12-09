import { safeStorage } from 'electron'

export interface StoredSecret {
  scheme: 'safe' | 'plain'
  value: string
}

export async function sealSecret(value: string): Promise<StoredSecret> {
  try {
    if (await safeStorage.isAsyncEncryptionAvailable()) {
      const encrypted = await safeStorage.encryptStringAsync(value)
      return { scheme: 'safe', value: encrypted.toString('base64') }
    }
  } catch {
    // Fall back to the plain scheme below; the UI discloses it.
  }
  return { scheme: 'plain', value: Buffer.from(value, 'utf8').toString('base64') }
}

export async function openSecret(secret: StoredSecret | undefined): Promise<string | undefined> {
  if (!secret?.value) return undefined
  try {
    const buffer = Buffer.from(secret.value, 'base64')
    if (secret.scheme === 'safe') {
      const decrypted = await safeStorage.decryptStringAsync(buffer)
      return decrypted.result
    }
    return buffer.toString('utf8')
  } catch {
    return undefined
  }
}
