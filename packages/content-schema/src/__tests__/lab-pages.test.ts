import { describe, expect, it } from 'vitest'
import { labExhibitBlock, labIndexBlock, validateBlockContent, validateBlockSettings } from '../blocks'
import { carriesPage, LAB_CHANNEL, LAB_EMBED_PATH, LAB_RESERVED_IDS, labFrameSrc, readLabMessage } from '../lab-pages'
import { isRedirectedByServer, isServerPath } from '../redirects'

describe('the frame an exhibit runs in', () => {
  it('is the Lab entry on this site, with the embed flag and the exhibit as its hash route', () => {
    expect(labFrameSrc('globe')).toBe('/lab/embed?embed=1#globe')
    expect(labFrameSrc('tactile-glitch')).toBe('/lab/embed?embed=1#tactile-glitch')
    // Relative, so the frame has the page's own origin and the Lab's origin check passes.
    expect(labFrameSrc('globe').startsWith(LAB_EMBED_PATH)).toBe(true)
  })

  it('cannot be led elsewhere by an odd id', () => {
    expect(labFrameSrc('a#b?c')).toBe('/lab/embed?embed=1#a%23b%3Fc')
  })
})

describe('readLabMessage', () => {
  it('reads the two messages the Lab sends', () => {
    expect(readLabMessage({ channel: LAB_CHANNEL, type: 'ready', id: 'globe', title: 'Bottleneck Globe' })).toEqual({
      type: 'ready',
      id: 'globe',
      title: 'Bottleneck Globe',
    })
    expect(readLabMessage({ channel: LAB_CHANNEL, type: 'back' })).toEqual({ type: 'back' })
  })

  it('keeps only the fields it knows', () => {
    expect(readLabMessage({ channel: LAB_CHANNEL, type: 'back', href: 'javascript:alert(1)' })).toEqual({ type: 'back' })
  })

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['a string', 'back'],
    ['no channel', { type: 'back' }],
    ['another channel', { channel: 'vite', type: 'back' }],
    ['an unknown type', { channel: LAB_CHANNEL, type: 'navigate', to: '/' }],
    ['ready without a title', { channel: LAB_CHANNEL, type: 'ready', id: 'globe' }],
    ['ready with a numeric id', { channel: LAB_CHANNEL, type: 'ready', id: 1, title: 'x' }],
  ])('ignores %s', (_, data) => {
    expect(readLabMessage(data)).toBeNull()
  })
})

describe('lab_index block', () => {
  it('accepts its own defaults, once per page, with the Lab collection behind it', () => {
    expect(validateBlockContent('lab_index', labIndexBlock.defaults.content)).toMatchObject({ ok: true })
    expect(validateBlockSettings('lab_index', labIndexBlock.defaults.settings)).toMatchObject({ ok: true })
    expect(labIndexBlock.singleton).toBe(true)
    expect(labIndexBlock.form.find((field) => field.control === 'collection')?.collection).toBe('lab')
  })

  it('needs a heading for every group', () => {
    const content = { ...labIndexBlock.defaults.content, groups: { projects: 'Projects', webgl: '', games: 'Games' } }
    expect(validateBlockContent('lab_index', content)).toMatchObject({ ok: false })
  })
})

describe('lab_exhibit block', () => {
  it('accepts its own defaults, once per page', () => {
    expect(validateBlockContent('lab_exhibit', labExhibitBlock.defaults.content)).toMatchObject({ ok: true })
    expect(validateBlockSettings('lab_exhibit', labExhibitBlock.defaults.settings)).toMatchObject({ ok: true })
    expect(labExhibitBlock.singleton).toBe(true)
  })

  it('names an exhibit by its id, never one of the paths the Lab deployment answers', () => {
    for (const exhibit of ['globe', 'tactile-glitch', '2048']) {
      expect(validateBlockSettings('lab_exhibit', { exhibit }), exhibit).toMatchObject({ ok: true })
    }
    for (const exhibit of [...LAB_RESERVED_IDS, '', 'Globe', '../work', 'a/b']) {
      expect(validateBlockSettings('lab_exhibit', { exhibit }), exhibit).toMatchObject({ ok: false })
    }
  })

  it('needs each of its three labels', () => {
    for (const key of ['backLabel', 'fullscreenLabel', 'exitLabel']) {
      expect(validateBlockContent('lab_exhibit', { ...labExhibitBlock.defaults.content, [key]: '' }), key).toMatchObject({ ok: false })
    }
  })
})

describe('carriesPage', () => {
  it('leaves the Lab’s pages out of every language but English, the addresses vercel.json sends to /lab/', () => {
    for (const slug of ['lab', 'lab/globe', 'lab/hands-free']) {
      expect(carriesPage('en', slug), slug).toBe(true)
      expect(carriesPage('ru', slug), slug).toBe(false)
      expect(isRedirectedByServer(`/ru/${slug}`), slug).toBe(true)
    }
  })

  it('keeps every other page in both', () => {
    for (const slug of ['home', 'about', 'work/merch', 'laboratory', 'work/lab']) {
      expect(carriesPage('en', slug), slug).toBe(true)
      expect(carriesPage('ru', slug), slug).toBe(true)
    }
  })
})

describe('isRedirectedByServer', () => {
  it('knows the Russian Lab addresses vercel.json sends to the English index', () => {
    for (const path of ['/ru/lab', '/ru/lab/', '/ru/lab/globe']) expect(isRedirectedByServer(path), path).toBe(true)
    expect(isRedirectedByServer('/cv')).toBe(true)
  })

  it('leaves the Lab’s own pages and anything merely alike to the build', () => {
    for (const path of ['/lab', '/lab/', '/lab/globe', '/ru/laboratory', '/ru', '/cvs']) {
      expect(isRedirectedByServer(path), path).toBe(false)
    }
  })

  it('still lets a menu item or a redirect point anywhere under /lab', () => {
    for (const path of ['/lab', '/lab/', '/lab/globe']) expect(isServerPath(path), path).toBe(true)
  })
})
