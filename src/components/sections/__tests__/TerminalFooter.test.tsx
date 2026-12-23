import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import { bakedSnapshots } from '@/content'
import { setCurrentSnapshots } from '@/content/current'
import en from '@/content/snapshot.en.json'
import i18n, { loadLanguage } from '@/i18n'
import { loadNamespaces } from '@/i18n/lazy-namespaces'
import { TerminalFooter } from '../TerminalFooter'

vi.mock('@/content/ContentProvider', () => ({
  useBlock: () => ({ anchorId: null, settings: {}, content: { title: 'Terminal', prompt: '$', placeholder: '', welcome: [] } }),
}))
vi.mock('../terminal-power-on', () => ({ powerOn: () => undefined }))

/** Opens the window in a language and runs a command that many times. */
async function run(locale: 'en' | 'ru', times: number) {
  await i18n.changeLanguage(locale)
  const user = userEvent.setup()
  const { container } = render(<TerminalFooter blockId="t" onClose={() => undefined} />)
  const input = screen.getByRole('textbox', { name: 'Terminal' })
  for (let count = 0; count < times; count++) await user.type(input, 'date{Enter}')
  return container.querySelector('.terminal-status')
}

describe('the terminal’s count of commands', () => {
  beforeAll(async () => {
    setCurrentSnapshots(bakedSnapshots({ en: en as unknown as Snapshot }))
    await loadNamespaces(['terminal'], 'en')
    await loadLanguage('ru')
    await loadNamespaces(['terminal'], 'ru')
  })
  afterEach(() => i18n.changeLanguage('en'))

  it.each([
    ['ru', 0, '0 команд'],
    ['ru', 1, '1 команда'],
    ['ru', 2, '2 команды'],
    ['ru', 5, '5 команд'],
    ['en', 1, '1 command'],
    ['en', 2, '2 commands'],
  ] as const)('agrees with its number: %s, %i', async (locale, times, words) => {
    expect((await run(locale, times))?.firstElementChild?.textContent).toBe(words)
  })
})
