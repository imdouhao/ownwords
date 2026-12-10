import { _electron as electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

// One real window for the whole file, driven serially: each test picks up the
// previous one's history and saved collection, as a reader would.
test.describe.configure({ mode: 'serial' })

let electronApp: ElectronApplication
let page: Page
let profileRoot: string

const searchBox = (): ReturnType<Page['getByRole']> =>
  page.getByRole('textbox', { name: 'Search a word, phrase, or sentence' })

async function lookup(query: string): Promise<void> {
  await searchBox().fill(query)
  await searchBox().press('Enter')
  await expect(page.locator('article h1')).toHaveText(query)
}

test.beforeAll(async () => {
  // --user-data-dir moves Electron's userData into a throwaway directory, so
  // no real store, keyring, voice model, or update feed is touched. Passing the
  // switch is more reliable than XDG_CONFIG_HOME: launching out/main/index.js
  // directly leaves Electron to derive an app name from the nearest package.json.
  profileRoot = await mkdtemp(join(tmpdir(), 'ownwords-e2e-'))
  const userData = join(profileRoot, 'user-data')
  await mkdir(userData, { recursive: true })
  await writeFile(
    join(userData, 'ownwords.json'),
    JSON.stringify(
      {
        settings: {
          onboarded: true,
          provider: 'mock',
          autoProvider: false,
          theme: 'light'
        },
        profile: { name: '', interests: [], background: '', goals: '', level: 'B2', version: 1 },
        history: [],
        saved: [],
        secrets: {}
      },
      null,
      2
    )
  )

  // GitHub's Ubuntu runners restrict the user-namespace sandbox; only CI needs
  // the opt-out, so local runs keep the real sandbox.
  const args = [`--user-data-dir=${userData}`]
  if (process.env['CI']) args.push('--no-sandbox')
  args.push(resolve('out/main/index.js'))

  electronApp = await electron.launch({
    executablePath: require('electron') as string,
    args
  })
  page = await electronApp.firstWindow()
  await expect(searchBox()).toBeVisible()
})

test.afterAll(async () => {
  // app.quit() is held up by the will-quit cache flush; exit() skips the
  // shutdown hooks and lets Playwright's close() return promptly.
  await electronApp.evaluate(({ app }) => app.exit(0))
  await electronApp.close()
  if (profileRoot) await rm(profileRoot, { recursive: true, force: true })
})

test('opens the real window on Preview without a connect prompt', async () => {
  await expect(page.getByRole('button', { name: 'Look up' })).toBeVisible()
  await expect(page.getByText("You're viewing sample entries")).toHaveCount(0)
})

test('looks up a word, a phrase, and a sentence', async () => {
  await lookup('attenuate')
  await expect(page.locator('article').getByText('Word', { exact: true })).toBeVisible()
  await expect(
    page.getByText('To reduce the strength, force, or value of something.')
  ).toBeVisible()

  await lookup('break the ice')
  await expect(page.locator('article').getByText('Phrase', { exact: true })).toBeVisible()

  await lookup('That ship has sailed.')
  await expect(page.locator('article').getByText('Sentence', { exact: true })).toBeVisible()
  await expect(page.getByText('In plain words')).toBeVisible()
})

test('regenerates examples without changing the definition', async () => {
  await lookup('attenuate')
  const definition = page.getByText('To reduce the strength, force, or value of something.')
  const firstExample = page.getByText(
    'The low-pass filter attenuates everything above 8 kHz, which is why the hats sound duller.'
  )
  await expect(firstExample).toBeVisible()

  await page.getByTitle('Generate new examples only').click()
  await expect(page.getByText('Fresh examples generated')).toBeVisible()
  await expect(firstExample).toHaveCount(0)
  await expect(
    page.getByText('A gentle compressor attenuates the loudest peaks so the mix stops clipping.')
  ).toBeVisible()
  await expect(definition).toBeVisible()
})

test('follows a related word into a new entry', async () => {
  await lookup('attenuate')
  await page.getByTitle('Look up “dampen”').click()
  await expect(page.locator('article h1')).toHaveText('dampen')
})

test('deletes one lookup from history and leaves the rest', async () => {
  await page.getByRole('button', { name: 'Look up' }).click()
  await lookup('lucid')
  await lookup('vivid')
  await page.getByRole('button', { name: 'History', exact: true }).click()

  const vivid = page.locator('li').filter({ hasText: 'vivid' })
  const lucid = page.locator('li').filter({ hasText: 'lucid' })
  await expect(vivid).toHaveCount(1)
  await expect(lucid).toHaveCount(1)

  await vivid.getByRole('button', { name: 'Remove from history' }).click()
  await expect(vivid).toHaveCount(0)
  await expect(lucid).toHaveCount(1)

  // Leave the app on Search, where the next test expects to start.
  await page.getByRole('button', { name: 'Look up' }).click()
})

test('bookmarks an entry and finds it in Saved and History', async () => {
  await lookup('serendipity')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(page.getByRole('button', { name: 'Remove from saved' })).toBeVisible()

  await page.getByRole('button', { name: 'Saved', exact: true }).click()
  const savedRow = page.getByRole('button', { name: /serendipity/ })
  await expect(savedRow).toBeVisible()
  await savedRow.click()
  await expect(page.locator('article h1')).toHaveText('serendipity')

  await page.getByRole('button', { name: 'History', exact: true }).click()
  await expect(page.getByRole('button', { name: /serendipity/ })).toBeVisible()
})

test('draws its own window controls outside macOS', async () => {
  test.skip(process.platform === 'darwin', 'macOS keeps its native traffic lights')
  for (const name of [/^(Minimize)$/, /^(Maximize|Restore)$/, /^(Close)$/]) {
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
  }
})

test('restores a removed bookmark and confirms before clearing history', async () => {
  await page.getByRole('button', { name: 'Saved', exact: true }).click()
  await page.getByRole('button', { name: 'Remove from saved' }).click()
  await expect(page.getByText('Removed from saved')).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByRole('button', { name: /serendipity/ })).toBeVisible()

  await page.getByRole('button', { name: 'History', exact: true }).click()
  await page.getByRole('button', { name: 'Clear all' }).click()
  await expect(page.getByText('Clear all history?')).toBeVisible()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('button', { name: /serendipity/ })).toBeVisible()

  await page.getByRole('button', { name: 'Clear all' }).click()
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(page.getByText('Nothing yet. Your lookups will collect here.')).toBeVisible()
})

test('filters the saved collection by text and kind', async () => {
  await page.getByRole('button', { name: 'Look up' }).click()
  await lookup('attenuate')
  await page.getByRole('button', { name: 'Save entry' }).click()
  await expect(page.getByRole('button', { name: 'Remove from saved' })).toBeVisible()

  await page.getByRole('button', { name: 'Saved', exact: true }).click()
  const filter = page.getByRole('textbox', { name: /Search saved words/ })
  await expect(page.getByRole('button', { name: /serendipity/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /attenuate/ })).toBeVisible()

  await filter.fill('serend')
  await expect(page.getByRole('button', { name: /serendipity/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /attenuate/ })).toHaveCount(0)
  await expect(page.getByText('1 of 2')).toBeVisible()

  // A word inside a definition is searchable, not only the headword.
  await filter.fill('reduce')
  await expect(page.getByRole('button', { name: /attenuate/ })).toBeVisible()

  await page.getByRole('button', { name: 'Clear search' }).click()
  await page.getByRole('button', { name: 'Sentences', exact: true }).click()
  await expect(page.getByText('No saved entries of that kind')).toBeVisible()

  await page.getByRole('button', { name: 'Clear filter', exact: true }).click()
  await expect(page.getByRole('button', { name: /serendipity/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /attenuate/ })).toBeVisible()
})

test('filters history by headword', async () => {
  await page.getByRole('button', { name: 'History', exact: true }).click()
  const filter = page.getByRole('textbox', { name: 'Search what you looked up' })
  await expect(page.getByRole('button', { name: /attenuate/ })).toBeVisible()

  await filter.fill('zzz')
  await expect(page.getByText(/Nothing you looked up matches/)).toBeVisible()

  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page.getByRole('button', { name: /attenuate/ })).toBeVisible()
})

test('focuses search with Ctrl+K and clears with Escape', async () => {
  await page.getByRole('button', { name: 'Look up' }).click()
  await page.keyboard.press('Control+k')
  await expect(searchBox()).toBeFocused()

  await lookup('attenuate')
  await page.keyboard.press('Escape')
  await expect(page.locator('article h1')).toHaveCount(0)
  await expect(searchBox()).toHaveValue('')
})

test('cycles the theme from the sidebar', async () => {
  const themeButton = page.getByRole('button', { name: /^Theme:/ })
  await expect(themeButton).toHaveAttribute('aria-label', /Theme: light/)
  await themeButton.click()
  await expect(themeButton).toHaveAttribute('aria-label', /Theme: system/)
})

test('reports an empty storage state in Settings', async () => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(page.getByText('Cached explanations')).toBeVisible()

  // Preview never writes to the disk cache, so the card must settle on zero.
  // "Checking…" is what a broken IPC bridge looks like from here.
  await expect(page.getByText('0 lookups · 0 B')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Clear cached explanations' })).toBeDisabled()
  await expect(page.getByText('Spoken audio')).toBeVisible()
})
