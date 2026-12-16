import { act, render, screen } from '@testing-library/react'
import { BrowserRouter, useLocation, useNavigate } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Snapshot, SnapshotPage } from '@norav/content-schema'
import { isSummary, splitSnapshot } from '@norav/content-schema/content-split'
import '@/i18n'
import { ContentProvider, useContent } from '../ContentProvider'
import { readPath } from '../routing'
import en from '../snapshot.en.json'

/** Each page's chunk, answered when the test says so. */
const chunks = vi.hoisted(() => ({
  ready: new Map<string, SnapshotPage>(),
  asked: [] as string[],
  answer: new Map<string, (page: SnapshotPage) => void>(),
}))

vi.mock('../baked', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../baked')>()),
  bakedPage: (locale: string, slug: string) => chunks.ready.get(`${locale}:${slug}`),
  loadBakedPage: (locale: string, slug: string) => {
    chunks.asked.push(`${locale}:${slug}`)
    return new Promise<SnapshotPage>((resolve) => chunks.answer.set(`${locale}:${slug}`, resolve))
  },
}))

const whole = en as unknown as Snapshot
const pageOf = (slug: string) => whole.pages.find((page) => page.slug === slug)!

/** What main.tsx hands the provider on `/`: the shell, with the home page whole. */
function bakedForHome(): Record<'en' | 'ru', Snapshot> {
  const { shell } = splitSnapshot(whole)
  const snapshot = { ...shell, pages: shell.pages.map((page) => (page.slug === 'home' ? pageOf('home') : page)) }
  return { en: snapshot, ru: snapshot }
}

function Probe() {
  const { snapshot } = useContent()
  const { slug } = readPath(useLocation().pathname)
  const navigate = useNavigate()
  const page = snapshot.pages.find((candidate) => candidate.slug === slug)
  return (
    <>
      <p data-testid="drawn">{`${slug}: ${page && !isSummary(page) ? `${page.blocks.length} sections` : 'a summary'}`}</p>
      <button type="button" onClick={() => navigate('/work/yerkir')}>yerkir</button>
      <button type="button" onClick={() => navigate('/work/nova-prism')}>nova</button>
    </>
  )
}

function renderHome() {
  return render(
    <BrowserRouter>
      <ContentProvider baked={bakedForHome()}>
        <Probe />
      </ContentProvider>
    </BrowserRouter>,
  )
}

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  // Never answers, so the idle check for a newer publish stays quiet.
  vi.stubGlobal('fetch', () => new Promise(() => {}))
})

afterEach(() => {
  chunks.ready.clear()
  chunks.answer.clear()
  chunks.asked.length = 0
  vi.unstubAllGlobals()
})

describe('moving to a page the shell summarises', () => {
  it('keeps the page the reader is on until the next one has come, then draws it whole', async () => {
    renderHome()
    expect(screen.getByTestId('drawn')).toHaveTextContent(`home: ${pageOf('home').blocks.length} sections`)

    await act(async () => screen.getByRole('button', { name: 'yerkir' }).click())
    expect(chunks.asked).toEqual(['en:work/yerkir'])
    expect(screen.getByTestId('drawn')).toHaveTextContent('home:')

    await act(async () => chunks.answer.get('en:work/yerkir')!(pageOf('work/yerkir')))
    expect(screen.getByTestId('drawn')).toHaveTextContent(`work/yerkir: ${pageOf('work/yerkir').blocks.length} sections`)
  })

  it('draws a page fetched ahead at once, without asking for it again', async () => {
    chunks.ready.set('en:work/nova-prism', pageOf('work/nova-prism'))
    renderHome()

    await act(async () => screen.getByRole('button', { name: 'nova' }).click())
    expect(chunks.asked).toEqual([])
    expect(screen.getByTestId('drawn')).toHaveTextContent(`work/nova-prism: ${pageOf('work/nova-prism').blocks.length} sections`)
  })
})
