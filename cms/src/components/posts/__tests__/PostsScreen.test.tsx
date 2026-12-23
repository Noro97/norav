// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PostDetail } from '@/app/api/admin/posts/[id]/route'
import { fakeAdmin, fakeServer, memoryStorage, Shell, type Call } from '@/test/admin'
import type { WorkspaceView } from '@/lib/admin-route'

// The body editor is TinyMCE, which jsdom can't run.
vi.mock('../PostBodyEditor', () => ({ PostBodyEditor: () => null }))

const { PostsScreen } = await import('../PostsScreen')

const post = (id: string, title: string, version = 1): PostDetail => ({
  id,
  slug: `${id}-address`,
  status: 'draft',
  publishedAt: null,
  cover: '',
  tags: [],
  version,
  translations: { en: { title, excerpt: '', bodyHtml: '', seo: {} } },
})
const summary = ({ id, slug, translations }: PostDetail) => ({
  id,
  slug,
  status: 'draft',
  publishedAt: null,
  updatedAt: '2026-12-01T10:00:00Z',
  title: translations.en?.title,
  changed: false,
})

const POSTS = [post('p1', 'First'), post('p2', 'Second')]
let server: { calls: Call[] }
/** Posts that don't open for now. */
let failing: Set<string>

const screenFor = (view: WorkspaceView) => (
  <Shell admin={fakeAdmin({ view })}>
    <PostsScreen />
  </Shell>
)

function renderPosts(view: WorkspaceView) {
  const fake = fakeServer((call) => {
    if (call.url === '/api/admin/posts') return { body: { data: { posts: POSTS.map(summary) } } }
    const found = POSTS.find((candidate) => call.url === `/api/admin/posts/${candidate.id}`)
    if (!found) return undefined
    if (failing.has(found.id)) return { status: 500, body: { error: { code: 'server_error', message: 'The post did not load.' } } }
    if (call.method === 'GET') return { body: { data: { post: found } } }
    return { body: { data: { post: { ...found, slug: (call.body as { slug: string }).slug, version: 2 } } } }
  })
  vi.stubGlobal('fetch', fake.fetch)
  server = fake
  const { rerender } = render(screenFor(view))
  return { user: userEvent.setup(), show: (next: WorkspaceView) => rerender(screenFor(next)) }
}

const address = () => screen.getByLabelText('Address') as HTMLInputElement
const sent = () => server.calls.filter((call) => call.method === 'PATCH').map((call) => (call.body as { slug: string }).slug)

beforeEach(() => {
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', memoryStorage())
  failing = new Set()
})
afterEach(cleanup)

describe('the posts screen', () => {
  it('shows that a post did not open, instead of the one that was open before it', async () => {
    failing.add('p2')
    const { user, show } = renderPosts({ kind: 'posts', id: 'p1' })
    expect((await screen.findByLabelText('Title', { selector: '#post-title' }) as HTMLInputElement).value).toBe('First')

    show({ kind: 'posts', id: 'p2' })
    expect(await screen.findByText('The post did not load.')).toBeTruthy()
    expect(document.getElementById('post-title')).toBeNull()

    failing.clear()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect((document.getElementById('post-title') as HTMLInputElement | null)?.value).toBe('Second'))
  })

  it('doesn’t say nothing is written when the first post fails to open', async () => {
    failing.add('p1')
    renderPosts({ kind: 'posts' })
    expect(await screen.findByText('The post did not load.')).toBeTruthy()
    expect(screen.queryByText('Nothing written yet')).toBeNull()
  })

  it('takes a new address only once it is typed, tidied', async () => {
    const { user } = renderPosts({ kind: 'posts', id: 'p1' })
    await screen.findByLabelText('Address')

    await user.clear(address())
    await user.type(address(), 'My New Address')
    expect(address().value).toBe('My New Address')
    // Nothing is unsaved yet, so no save can send half of it.
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true)

    await user.keyboard('{Control>}s{/Control}')
    await waitFor(() => expect(sent()).toEqual(['my-new-address']))
    expect(address().value).toBe('my-new-address')
  })

  it('goes back to the address it had when the field is left empty', async () => {
    const { user } = renderPosts({ kind: 'posts', id: 'p1' })
    await screen.findByLabelText('Address')
    await user.clear(address())
    await user.tab()
    expect(address().value).toBe('p1-address')
    expect(sent()).toEqual([])
  })
})
