import { describe, expect, it } from 'vitest'
import type { FormField } from '@norav/content-schema'
import { addressProblem, linkProblem, linksIn, linksInHtml, type LinkTargets } from '../content-links'
import { addressBookOf } from '../redirects'

const PAGE_ID = '11111111-1111-4111-8111-111111111111'
const POST_ID = '22222222-2222-4222-8222-222222222222'

const targets: LinkTargets = {
  book: addressBookOf(
    [
      { slug: 'home', status: 'published', blocks: 2 },
      { slug: 'about', status: 'published', blocks: 2 },
      { slug: 'plans', status: 'draft', blocks: 1 },
      { slug: 'empty', status: 'published', blocks: 0 },
      { slug: 'site', status: 'published', blocks: 1 },
    ],
    ['first-post'],
    [
      { from: '/me', to: '/about' },
      { from: '/lost', to: '/gone' },
    ],
  ),
  anchors: new Map([['/about', new Set(['story'])]]),
  published: { page: new Set([PAGE_ID]), post: new Set([POST_ID]), entry: new Set() },
}

describe('linksIn', () => {
  const form: FormField[] = [
    { field: 'title', control: 'text', label: 'Title' },
    { field: 'primaryHref', control: 'text', label: 'Button' },
    { field: 'cvHref', control: 'text', label: 'CV', source: 'settings' },
    {
      field: 'parts',
      control: 'repeater',
      label: 'Parts',
      fields: [
        { field: 'kind', control: 'select', label: 'Kind' },
        { field: 'body', control: 'richText', label: 'Text', when: { field: 'kind', is: 'text' } },
        { field: 'link', control: 'link', label: 'Link' },
        { field: 'ref', control: 'reference', label: 'Item' },
      ],
    },
    { field: 'target', control: 'page', label: 'Page' },
  ]

  it('reads every kind of link with the path its form gives it', () => {
    const links = linksIn(form, {
      content: {
        title: '/not-a-link',
        primaryHref: '/about',
        target: 'plans',
        parts: [
          {
            kind: 'text',
            body: 'See <a href="/a">a</a> and <a href="#b">b</a>',
            link: { label: 'Go', href: '/c' },
            ref: `post:${POST_ID}`,
          },
        ],
      },
      settings: { cvHref: '/cv' },
    })
    expect(links).toEqual([
      { field: 'primaryHref', source: 'content', kind: 'address', value: '/about' },
      { field: 'cvHref', source: 'settings', kind: 'address', value: '/cv' },
      { field: 'parts.0.body', source: 'content', kind: 'address', value: '/a' },
      { field: 'parts.0.body', source: 'content', kind: 'address', value: '#b' },
      { field: 'parts.0.link', source: 'content', kind: 'address', value: '/c' },
      { field: 'parts.0.ref', source: 'content', kind: 'post', value: POST_ID },
      { field: 'target', source: 'content', kind: 'slug', value: 'plans' },
    ])
  })

  it('leaves out empty links and a field another kind of row keeps', () => {
    const links = linksIn(form, {
      content: {
        primaryHref: ' ',
        target: '',
        parts: [{ kind: 'quote', body: '<a href="/a">a</a>', link: { label: '', href: '' }, ref: '' }],
      },
    })
    expect(links).toEqual([])
  })
})

describe('linksInHtml', () => {
  it('reads each link of a post and nothing else', () => {
    expect(linksInHtml('<p><a class="x" href="/a?b=1&amp;c=2">a</a> <img src="/b"> <a name="c">c</a></p>')).toEqual([
      '/a?b=1&c=2',
    ])
  })
})

describe('addressProblem', () => {
  it.each([
    '/',
    '/about',
    '/about/',
    '/about#story',
    '#story',
    '/ru',
    '/ru/about#story',
    '/about?from=menu',
    'https://norav.dev/about',
    '/writing/first-post',
    '/lab/thermal',
    '/cv',
    '/me',
    '/Norayr_Avetisyan_CV.pdf',
    'https://example.com/gone',
    'mailto:someone@example.com',
    '',
  ])('accepts "%s"', (address) => {
    expect(addressProblem(address, targets)).toBeNull()
  })

  it.each([
    ['/nothing', 'Nothing on the site answers at /nothing.'],
    ['https://norav.dev/nothing', 'Nothing on the site answers at /nothing.'],
    ['/ru/nothing', 'Nothing on the site answers at /nothing.'],
    ['/plans', '/plans is not published. Publish it first, or choose another page.'],
    ['/empty', '/empty has no sections, so the site shows nothing there.'],
    ['/about#missing', '/about has no section called #missing.'],
    ['#missing', 'No page has a section called #missing.'],
    ['/writing/deleted', 'Nothing on the site answers at /writing/deleted.'],
    ['/lost', 'Nothing on the site answers at /gone.'],
  ])('refuses "%s"', (address, problem) => {
    expect(addressProblem(address, targets)).toBe(problem)
  })
})

describe('linkProblem', () => {
  const problemOf = (kind: 'slug' | 'page' | 'post' | 'entry', value: string) =>
    linkProblem({ field: 'x', source: 'content', kind, value }, targets)

  it('checks a page field by its slug', () => {
    expect(problemOf('slug', 'home')).toBeNull()
    expect(problemOf('slug', 'gone')).toBe('There is no page at /gone.')
    expect(problemOf('slug', 'plans')).toBe('/plans is not published.')
    expect(problemOf('slug', 'site')).toBe('There is no page at /site.')
  })

  it('checks a reference by its id', () => {
    expect(problemOf('page', PAGE_ID)).toBeNull()
    expect(problemOf('post', POST_ID)).toBeNull()
    expect(problemOf('page', POST_ID)).toContain('not published')
    expect(problemOf('entry', PAGE_ID)).toContain('hidden or gone')
  })
})
