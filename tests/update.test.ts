import { describe, expect, it } from 'vitest'
import { canSelfUpdate, readableUpdateError } from '@shared/update'

describe('canSelfUpdate', () => {
  it('refuses a development run, which has no app-update.yml', () => {
    expect(canSelfUpdate({ packaged: false, platform: 'linux', appImage: '/tmp/x.AppImage' })).toBe(
      false
    )
    expect(canSelfUpdate({ packaged: false, platform: 'darwin' })).toBe(false)
  })

  it('refuses a packaged Linux build that is not an AppImage', () => {
    // A deb belongs to the system package manager; there is nothing to swap.
    expect(canSelfUpdate({ packaged: true, platform: 'linux' })).toBe(false)
    expect(canSelfUpdate({ packaged: true, platform: 'linux', appImage: '' })).toBe(false)
  })

  it('allows a packaged Linux AppImage', () => {
    expect(
      canSelfUpdate({
        packaged: true,
        platform: 'linux',
        appImage: '/home/ana/Applications/Ownwords.AppImage'
      })
    ).toBe(true)
  })

  it('allows packaged macOS and Windows builds', () => {
    expect(canSelfUpdate({ packaged: true, platform: 'darwin' })).toBe(true)
    expect(canSelfUpdate({ packaged: true, platform: 'win32' })).toBe(true)
  })
})

describe('readableUpdateError', () => {
  it('keeps a single sensible line from a stack trace', () => {
    const error = new Error('HttpError: 500\n    at foo (/app/main.js:1:1)')
    expect(readableUpdateError(error)).toBe('HttpError: 500')
  })

  it('turns a DNS failure into something a person can act on', () => {
    expect(readableUpdateError(new Error('getaddrinfo ENOTFOUND api.github.com'))).toBe(
      'Could not reach the update server.'
    )
    expect(readableUpdateError(new Error('net::ERR_INTERNET_DISCONNECTED'))).toBe(
      'Could not reach the update server.'
    )
  })

  it('explains a build with no feed behind it', () => {
    expect(readableUpdateError(new Error('HttpError: 404 Not Found'))).toBe(
      'This build has no update feed yet.'
    )
  })

  it('falls back when there is no message at all', () => {
    expect(readableUpdateError(undefined)).toBe('The update check failed.')
    expect(readableUpdateError(new Error(''))).toBe('The update check failed.')
  })

  it('passes an unrecognised message through', () => {
    expect(readableUpdateError(new Error('The signature check failed'))).toBe(
      'The signature check failed'
    )
  })
})
