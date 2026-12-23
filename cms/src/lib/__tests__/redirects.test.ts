import { describe, expect, it } from 'vitest'
import {
  addressBookOf,
  answeredRedirects,
  canonicalIn,
  canonicalProblem,
  publishedRedirects,
  redirectProblem,
  redirectProblems,
  resolveTarget,
  tidyAddress,
} from '../redirects'

const book = addressBookOf(
  [
    { slug: 'home', status: 'published', blocks: 3 },
    { slug: 'work', status: 'published', blocks: 2 },
    { slug: 'work/proof', status: 'published', blocks: 4 },
    { slug: 'drafts/new', status: 'draft', blocks: 1 },
    { slug: 'empty', status: 'published', blocks: 0 },
    { slug: 'site', status: 'published', blocks: 3 },
  ],
  ['first-post'],
  [
    { from: '/old-work', to: '/work' },
    { from: '/older', to: '/old-work' },
  ],
)

describe('tidyAddress', () => {
  it('drops a trailing slash and reads this site’s own https address as its path', () => {
    expect(tidyAddress(' /work/ ')).toBe('/work')
    expect(tidyAddress('https://norav.dev/work/proof/')).toBe('/work/proof')
    expect(tidyAddress('https://www.norav.dev')).toBe('/')
    expect(tidyAddress('https://example.com/a/')).toBe('https://example.com/a')
  })
})

describe('resolveTarget', () => {
  it('leads to a published page with sections, a post, the Lab or another site', () => {
    expect(resolveTarget('/work/proof', book)).toEqual({ kind: 'page', path: '/work/proof' })
    expect(resolveTarget('/', book)).toEqual({ kind: 'page', path: '/' })
    expect(resolveTarget('/writing/first-post', book)).toEqual({ kind: 'post', path: '/writing/first-post' })
    expect(resolveTarget('/lab/', book)).toEqual({ kind: 'server', path: '/lab' })
    expect(resolveTarget('/cv', book)).toEqual({ kind: 'server', path: '/cv' })
    expect(resolveTarget('https://github.com/x', book)).toEqual({ kind: 'external', url: 'https://github.com/x' })
  })

  it('refuses what leads nowhere, and says why', () => {
    expect(resolveTarget('/drafts/new', book)).toEqual({ problem: expect.stringContaining('not published') })
    expect(resolveTarget('/empty', book)).toEqual({ problem: expect.stringContaining('no sections') })
    expect(resolveTarget('/nothing', book)).toEqual({ problem: 'Nothing on the site answers at /nothing.' })
    expect(resolveTarget('/ru/work', book)).toEqual({ problem: expect.stringContaining('without /ru') })
    expect(resolveTarget('/work?x=1', book)).toEqual({ problem: expect.stringContaining('A path on this site') })
    expect(resolveTarget('javascript:alert(1)', book)).toEqual({ problem: expect.stringContaining('A path on this site') })
    expect(resolveTarget('//evil.example/x', book)).toEqual({ problem: expect.stringContaining('A path on this site') })
    expect(resolveTarget('http://example.com', book)).toEqual({ problem: expect.stringContaining('A path on this site') })
  })

  it('refuses another redirect’s address and names where that one goes, so there are no chains', () => {
    expect(resolveTarget('/old-work', book)).toEqual({ problem: '/old-work redirects too, to /work. Point this one there instead.' })
  })
})

describe('redirectProblems', () => {
  it('accepts an old address that leads to a page', () => {
    expect(redirectProblems({ from: '/projects/', to: '/work' }, book)).toEqual({})
  })

  it('never lets a redirect hide a page or a post, live or draft', () => {
    expect(redirectProblems({ from: '/work', to: '/' }, book).from).toContain('A page lives at /work')
    expect(redirectProblems({ from: '/drafts/new', to: '/' }, book).from).toContain('A page lives at')
    expect(redirectProblems({ from: '/writing/first-post', to: '/' }, book).from).toContain('A post lives at')
  })

  it('refuses a loop back to the same address', () => {
    expect(redirectProblems({ from: '/lab-old', to: 'https://norav.dev/lab-old/' }, book).to).toBeDefined()
    expect(redirectProblems({ from: '/a', to: '/a' }, addressBookOf([{ slug: 'a', status: 'published', blocks: 1 }], [], [])).from).toContain('A page lives')
  })

  it('refuses addresses vercel.json or the server already answer', () => {
    expect(redirectProblems({ from: '/experience', to: '/work' }, book).from).toBe('vercel.json already redirects this address.')
    expect(redirectProblems({ from: '/lab/old', to: '/work' }, book).from).toContain('belongs to the server')
    expect(redirectProblems({ from: '/ru/old', to: '/work' }, book).from).toContain('without /ru')
    expect(redirectProblems({ from: '/robots.txt', to: '/work' }, book).from).toContain('no dot')
    expect(redirectProblems({ from: '/', to: '/work' }, book).from).toContain('front page')
  })
})

describe('redirectProblem', () => {
  it('reads a saved redirect against the others, not itself', () => {
    expect(redirectProblem({ id: '1', from: '/old-work', to: '/work' }, book)).toBeNull()
    expect(redirectProblem({ id: '2', from: '/older', to: '/old-work' }, book)).toContain('redirects too')
  })
})

describe('publishedRedirects', () => {
  const rows = [
    { id: '1', from: '/old-work', to: '/work', permanent: true, note: '', updatedAt: '' },
    { id: '2', from: '/older', to: '/old-work', permanent: true, note: '', updatedAt: '' },
    { id: '3', from: '/github', to: 'https://github.com/x', permanent: false, note: '', updatedAt: '' },
    { id: '4', from: '/old-lab', to: '/lab/', permanent: true, note: '', updatedAt: '' },
    { id: '5', from: '/gone', to: '/', permanent: true, note: '', updatedAt: '' },
  ]

  it('writes each end in English as it is, and leaves out one that doesn’t check out', () => {
    expect(publishedRedirects(rows, book, 'en')).toEqual([
      { from: '/old-work', to: '/work', permanent: true },
      { from: '/github', to: 'https://github.com/x', permanent: false },
      { from: '/old-lab', to: '/lab', permanent: true },
      { from: '/gone', to: '/', permanent: true },
    ])
  })

  it('puts a page under the Russian prefix, and the Lab and other sites as written', () => {
    expect(publishedRedirects(rows, book, 'ru')).toEqual([
      { from: '/ru/old-work', to: '/ru/work', permanent: true },
      { from: '/ru/github', to: 'https://github.com/x', permanent: false },
      { from: '/ru/old-lab', to: '/lab', permanent: true },
      { from: '/ru/gone', to: '/ru', permanent: true },
    ])
  })
})

describe('canonicals', () => {
  it('takes a page, a post or another site, not the Lab or nothing', () => {
    expect(canonicalProblem('', book)).toBeNull()
    expect(canonicalProblem('/work/proof', book)).toBeNull()
    expect(canonicalProblem('https://medium.com/@x/post', book)).toBeNull()
    expect(canonicalProblem('/lab/', book)).toContain('Choose a page or a post')
    expect(canonicalProblem('/nowhere', book)).toContain('Nothing on the site')
  })

  it('publishes one in each language, and none for the page’s own address or one that no longer resolves', () => {
    expect(canonicalIn('/work/proof', '/work', book, 'en')).toBe('/work/proof')
    expect(canonicalIn('/work/proof', '/work', book, 'ru')).toBe('/ru/work/proof')
    expect(canonicalIn('https://example.com/a', '/work', book, 'ru')).toBe('https://example.com/a')
    expect(canonicalIn('/work/', '/work', book, 'en')).toBeUndefined()
    expect(canonicalIn('/drafts/new', '/work', book, 'en')).toBeUndefined()
    expect(canonicalIn('', '/work', book, 'en')).toBeUndefined()
  })
})

describe('answeredRedirects', () => {
  const drafts = {
    redirects: [
      { from: '/ru/a', to: '/ru/work', permanent: true },
      { from: '/ru/b', to: '/ru/writing/first-post', permanent: true },
      { from: '/ru/c', to: '/lab/', permanent: false },
      { from: '/ru/d', to: 'https://example.com/', permanent: false },
      { from: '/ru/e', to: '/ru/not-live-yet', permanent: true },
      { from: '/ru/f', to: '/ru/empty', permanent: true },
    ],
  }

  it('keeps those that lead to a page or post the publication has, the Lab or another site', () => {
    const pages = [
      { slug: 'work', blocks: [{}] },
      { slug: 'empty', blocks: [] },
    ]
    const kept = answeredRedirects(drafts, pages, [{ slug: 'first-post' }], 'ru').map((redirect) => redirect.from)
    expect(kept).toEqual(['/ru/a', '/ru/b', '/ru/c', '/ru/d'])
  })

  it('keeps one to an address vercel.json redirects itself, whose page the language doesn’t carry', () => {
    const toLab = { redirects: [{ from: '/ru/g', to: '/ru/lab/thermal', permanent: true }] }
    expect(answeredRedirects(toLab, [], [], 'ru').map((redirect) => redirect.from)).toEqual(['/ru/g'])
  })

  it('drops one that starts where the publication still has a page or a post', () => {
    const over = {
      redirects: [
        { from: '/about', to: '/work', permanent: true },
        { from: '/writing/first-post', to: '/work', permanent: true },
        { from: '/old', to: '/work', permanent: true },
      ],
    }
    const pages = [
      { slug: 'work', blocks: [{}] },
      { slug: 'about', blocks: [{}] },
    ]
    expect(answeredRedirects(over, pages, [{ slug: 'first-post' }], 'en').map((redirect) => redirect.from)).toEqual(['/old'])
  })

  it('leads where it does live while the drafts’ target isn’t published, and only while that answers', () => {
    const moved = { redirects: [{ from: '/talk', to: '/writing/second', permanent: true }] }
    const live = [
      { from: '/talk', to: '/writing/first', permanent: true },
      { from: '/deleted-in-the-drafts', to: '/writing/first', permanent: true },
    ]
    expect(answeredRedirects(moved, [], [{ slug: 'first' }], 'en', live)).toEqual([live[0]])
    expect(answeredRedirects(moved, [], [{ slug: 'second' }], 'en', live)).toEqual(moved.redirects)
    expect(answeredRedirects(moved, [], [], 'en', live)).toEqual([])
  })

  it('has none when the drafts have none', () => {
    expect(answeredRedirects({}, [], [], 'en')).toEqual([])
  })
})
