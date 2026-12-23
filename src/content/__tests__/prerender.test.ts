import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { LAB_RESERVED_IDS } from '@norav/content-schema'
import en from '@/content/snapshot.en.json'
import ru from '@/content/snapshot.ru.json'
import missingAsset from '../../../api/missing-asset'
import { LAB_DEPLOYMENT, LAB_SERVED } from '../../../vite-preview-plugin'
import { carriesStylesheet, inlineStylesheet } from '../../../scripts/inline-stylesheet.mjs'
import { chunkStylesheets, contentAssets, fileFor, fillShell, languageAssets, redirectStub, writeRedirects } from '../../../scripts/prerender.mjs'

const SHELL = `<!doctype html>
<html lang="en" class="dark">
  <head>
    <meta name="theme-color" content="#0a0a1a" />
    <title>Norayr — Engineer</title>
    <meta name="description" content="The site." />
    <meta property="og:title" content="Norayr — Engineer" />
    <meta property="og:description" content="The site." />
    <meta property="og:image" content="https://norav.dev/logo.svg" />
    <meta name="twitter:title" content="Norayr — Engineer" />
    <meta name="twitter:description" content="The site." />
    <meta name="twitter:image" content="https://norav.dev/logo.svg" />
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`

const route = {
  path: '/about',
  title: 'About & more',
  description: 'A "quoted" page.',
  canonical: 'https://norav.dev/about',
  body: '<main>Hello</main>',
}

const CARD_SHELL = `<head>
    <title>Norayr — Engineer</title>
    <meta property="og:image" content="https://norav.dev/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="The site's card." />
    <meta name="twitter:image" content="https://norav.dev/og.png" />
    <meta name="twitter:image:alt" content="The site's card." />
  </head><div id="root"></div>`

describe('fillShell, with a page’s own share image', () => {
  const own = fillShell(CARD_SHELL, {
    path: '/work/proof',
    title: 'Proof App',
    image: 'https://norav.dev/og/proof.png',
    imageAlt: 'Proof App, a Telegram fitness app',
    body: '',
  })

  it('points both cards at it, with its own alt text', () => {
    expect(own).toContain('<meta property="og:image" content="https://norav.dev/og/proof.png"')
    expect(own).toContain('<meta name="twitter:image" content="https://norav.dev/og/proof.png"')
    expect(own).toContain('<meta property="og:image:alt" content="Proof App, a Telegram fitness app"')
    expect(own).toContain('<meta name="twitter:image:alt" content="Proof App, a Telegram fitness app"')
  })

  it('drops the size, which described the site’s card and not this file', () => {
    expect(own).not.toContain('og:image:width')
    expect(own).not.toContain('og:image:height')
  })

  it('says what the card is with the page title when no alt was written', () => {
    const titled = fillShell(CARD_SHELL, { path: '/x', title: 'Proof App', image: 'https://norav.dev/og/x.png', body: '' })
    expect(titled).toContain('<meta property="og:image:alt" content="Proof App"')
  })

  it('keeps the size for a card the build drew, which is the shell card’s size', () => {
    const drawn = fillShell(CARD_SHELL, {
      path: '/work/proof',
      title: 'Proof App',
      image: 'https://norav.dev/og/work/proof.png',
      imageAlt: 'Proof App',
      card: '/og/work/proof.png',
      body: '',
    })
    expect(drawn).toContain('<meta property="og:image" content="https://norav.dev/og/work/proof.png"')
    expect(drawn).toContain('<meta property="og:image:width" content="1200" />')
    expect(drawn).toContain('<meta property="og:image:height" content="630" />')
    expect(drawn).toContain('<meta property="og:image:alt" content="Proof App"')
  })

  it('keeps the shell’s card, alt and size for a page without its own image', () => {
    const plain = fillShell(CARD_SHELL, { path: '/x', title: 'Proof App', body: '' })
    expect(plain).toContain('<meta property="og:image:width" content="1200" />')
    expect(plain).toContain(`<meta property="og:image:alt" content="The site's card." />`)
  })
})

describe('fillShell, with the stylesheet in the shell', () => {
  const built = SHELL.replace(
    '</head>',
    '  <script type="module" crossorigin src="/assets/index-a1.js"></script>\n    <link rel="stylesheet" crossorigin href="/assets/index-b2.css">\n  </head>',
  )
  const shell = inlineStylesheet(built, '/assets/index-b2.css', 'body{margin:0}.used{top:0}.unused{top:0}')

  it('keeps the rules a page uses in its head, when its first screen is text', () => {
    const html = fillShell(shell, { ...route, body: '<main class="used">Hello</main>' })
    expect(carriesStylesheet(html)).toBe(true)
    expect(html).toContain('<style>body{margin:0}.used{top:0}</style>')
  })

  it('links it from a page whose first screen is a picture, so the picture is asked for sooner', () => {
    const body = '<link rel="preload" as="image" href="/assets/img/me.webp" fetchPriority="high"/><main>Hello</main>'
    const html = fillShell(shell, { ...route, body })
    expect(html).toContain('<link rel="stylesheet" crossorigin href="/assets/index-b2.css">')
    expect(html).not.toContain('<style>')
  })
})

describe('fillShell', () => {
  const html = fillShell(SHELL, route)

  it('gives a page its own title, description and social tags, escaped', () => {
    expect(html).toContain('>About &amp; more</title>')
    expect(html).toContain('<meta name="description" content="A &quot;quoted&quot; page."')
    expect(html).toContain('<meta property="og:title" content="About &amp; more"')
    expect(html).toContain('<meta name="twitter:description" content="A &quot;quoted&quot; page."')
  })

  it('keeps the shell’s values, for the page the reader moves to next', () => {
    expect(html).toContain('<title data-shell="Norayr — Engineer">')
    expect(html).toContain('content="A &quot;quoted&quot; page." data-shell="The site."')
  })

  it('leaves what the page says nothing about', () => {
    expect(html).toContain('<meta property="og:image" content="https://norav.dev/logo.svg" />')
  })

  it('adds the canonical address once', () => {
    expect(html.match(/rel="canonical"/g)).toHaveLength(1)
    expect(html).toContain('<link rel="canonical" href="https://norav.dev/about" />')
    expect(html).toContain('<meta property="og:url" content="https://norav.dev/about" />')
  })

  it('marks the content with the address it was written for', () => {
    expect(html).toContain('<div id="root" data-prerendered="/about"><main>Hello</main></div>')
  })

  it('paints the published palette on the first frame', () => {
    const themed = fillShell(SHELL, { ...route, theme: { '--color-background': '#101010', '--color-primary-500': '#ff0000' } })
    expect(themed).toContain('style="--color-background:#101010;--color-primary-500:#ff0000"')
    expect(themed).toContain('<meta name="theme-color" content="#101010"')
  })

  it('keeps 404.html out of search results, with no canonical', () => {
    const notFound = fillShell(SHELL, { path: '/__not-found__', body: '<main>Nothing</main>', noindex: true })
    expect(notFound).toContain('<meta name="robots" content="noindex" />')
    expect(notFound).not.toContain('rel="canonical"')
  })
})

describe('fillShell, with a dollar sign in the copy', () => {
  // `$&`, `$'` and `$$` mean something in a replacement string: the matched tag, what follows it, a dollar.
  const COPY = "from $$5, $& and $' to $1"

  it('writes the page’s words as they are', () => {
    const html = fillShell(SHELL, { ...route, body: `<main>${COPY}</main>` })
    expect(html).toContain(`<main>${COPY}</main></div>`)
    expect(html.match(/<div id="root"/g)).toHaveLength(1)
  })

  it('writes an address in the head as it is', () => {
    const html = fillShell(SHELL, { ...route, canonical: 'https://norav.dev/a$$b' })
    expect(html).toContain('<link rel="canonical" href="https://norav.dev/a$$b" />')
  })
})

describe('a page with a lazy chunk\'s stylesheet', () => {
  it('links it in its head, after the shell\'s', () => {
    const html = fillShell(SHELL, { ...route, styles: ['/assets/NotFound-a1.css'] })
    expect(html).toContain('<link rel="stylesheet" crossorigin href="/assets/NotFound-a1.css">')
    expect(html.indexOf('NotFound-a1.css')).toBeLessThan(html.indexOf('</head>'))
  })

  it('finds the stylesheet Vite named after a chunk, and nothing else', () => {
    const dist = mkdtempSync(join(tmpdir(), 'prerender-'))
    try {
      mkdirSync(join(dist, 'assets'))
      for (const file of ['NotFound-D_x1.css', 'NotFound-CqktonyR.js', 'site-map-wf_VEp1y.css', 'index-BNB.css']) {
        writeFileSync(join(dist, 'assets', file), '')
      }
      expect(chunkStylesheets(dist, 'NotFound')).toEqual(['/assets/NotFound-D_x1.css'])
    } finally {
      rmSync(dist, { recursive: true, force: true })
    }
  })
})

describe('a page in Russian', () => {
  const shell = SHELL.replace('<head>', '<head>\n    <meta property="og:locale" content="en_US" />\n    <link rel="modulepreload" crossorigin href="/assets/content.en-a1.js">')
  const html = fillShell(shell, {
    ...route,
    path: '/ru/about',
    locale: 'ru',
    alternates: [
      { hreflang: 'en', href: 'https://norav.dev/about' },
      { hreflang: 'ru', href: 'https://norav.dev/ru/about' },
      { hreflang: 'x-default', href: 'https://norav.dev/about' },
    ],
    language: { strings: '/assets/russian-c3.js' },
    content: { shell: '/assets/content.ru-b2.js', page: '/assets/content.ru.about-e5.js' },
  })

  it('says it is Russian, to readers and to unfurlers', () => {
    expect(html).toContain('<html lang="ru"')
    expect(html).toContain('<meta property="og:locale" content="ru_RU"')
  })

  it('names itself and its English original as alternates', () => {
    expect(html).toContain('<link rel="alternate" hreflang="en" href="https://norav.dev/about" />')
    expect(html).toContain('<link rel="alternate" hreflang="ru" href="https://norav.dev/ru/about" />')
    expect(html).toContain('<link rel="alternate" hreflang="x-default" href="https://norav.dev/about" />')
  })

  it("preloads the Russian shell, its own page right after it, and the strings, and not English's shell", () => {
    expect(html).toContain(
      '<link rel="modulepreload" crossorigin href="/assets/content.ru-b2.js">\n<link rel="modulepreload" crossorigin href="/assets/content.ru.about-e5.js">',
    )
    expect(html).not.toContain('content.en-a1.js')
    expect(html).toContain('<link rel="modulepreload" crossorigin href="/assets/russian-c3.js">')
  })

  it('leaves an English page as the shell has it', () => {
    const english = fillShell(shell, route)
    expect(english).toContain('<html lang="en"')
    expect(english).toContain('content.en-a1.js')
    expect(english).not.toContain('hreflang')
  })

  it('finds the chunk Vite named after the Russian strings', () => {
    const dist = mkdtempSync(join(tmpdir(), 'prerender-'))
    try {
      mkdirSync(join(dist, 'assets'))
      for (const file of ['content.ru-b2.js', 'russian-c3.js', 'index-d4.js']) writeFileSync(join(dist, 'assets', file), '')
      expect(languageAssets(dist)).toEqual({ strings: '/assets/russian-c3.js' })
      expect(languageAssets(join(dist, 'missing'))).toBeUndefined()
    } finally {
      rmSync(dist, { recursive: true, force: true })
    }
  })
})

describe('contentAssets', () => {
  const chunks = {
    en: { shell: '/assets/content.en-a1.js', pages: { home: '/assets/content.en.home-b2.js' } },
    ru: { shell: '/assets/content.ru-c3.js', pages: { 'work/proof': '/assets/content.ru.work.proof-d4.js' } },
  }

  it("is a page's shell and its own chunk, in its language", () => {
    expect(contentAssets(chunks, { locale: 'ru', page: 'work/proof' })).toEqual({
      shell: '/assets/content.ru-c3.js',
      page: '/assets/content.ru.work.proof-d4.js',
    })
    expect(contentAssets(chunks, { page: 'home' })).toEqual({ shell: '/assets/content.en-a1.js', page: '/assets/content.en.home-b2.js' })
  })

  it('is the shell alone for a post, whose copy is in it, and for a page the build has no chunk of', () => {
    expect(contentAssets(chunks, { locale: 'en' })).toEqual({ shell: '/assets/content.en-a1.js' })
    expect(contentAssets(chunks, { locale: 'en', page: 'gone' })).toEqual({ shell: '/assets/content.en-a1.js' })
  })

  it('is nothing without a build, and the page keeps the shell file as it is', () => {
    expect(contentAssets({}, { locale: 'ru', page: 'home' })).toBeUndefined()
  })
})

describe('fileFor', () => {
  it('writes each address as a folder, which Vercel serves without a redirect', () => {
    expect(fileFor('dist', '/')).toBe(join('dist', 'index.html'))
    expect(fileFor('dist', '/work/proof')).toBe(join('dist', 'work', 'proof', 'index.html'))
  })
})

describe('redirectStub', () => {
  const stub = redirectStub({ from: '/old', to: '/work/proof', permanent: true, locale: 'en' })

  it('is a document of its own, not the app', () => {
    expect(stub).toMatch(/^<!doctype html>\n<html lang="en">/)
    expect(stub).not.toContain('id="root"')
    expect(stub).not.toContain('/assets/')
  })

  it('tells a crawler where the page went, and keeps itself out of the results', () => {
    expect(stub).toContain('<link rel="canonical" href="https://norav.dev/work/proof">')
    expect(stub).toContain('<meta name="robots" content="noindex">')
  })

  it('takes a browser there with and without script', () => {
    expect(stub).toContain('<meta http-equiv="refresh" content="0; url=/work/proof">')
    expect(stub).toContain('<script>location.replace("/work/proof")</script>')
  })

  it('has no words of its own: its one link says the address it leads to', () => {
    expect(stub).toContain('<body><a href="/work/proof">/work/proof</a></body>')
  })

  it('is in the language it is written in', () => {
    expect(redirectStub({ to: '/ru/work/proof', locale: 'ru' })).toContain('<html lang="ru">')
  })

  it('names an https address as it is', () => {
    const away = redirectStub({ to: 'https://example.com/a?b=1&c=2' })
    expect(away).toContain('<link rel="canonical" href="https://example.com/a?b=1&amp;c=2">')
    expect(away).toContain('<a href="https://example.com/a?b=1&amp;c=2">')
  })

  it('writes a path that is a server\'s, as it is', () => {
    expect(redirectStub({ to: '/lab/' })).toContain('<link rel="canonical" href="https://norav.dev/lab/">')
  })

  it('escapes the address in the script, so it can not close the tag', () => {
    const tricky = redirectStub({ to: '/a</script><b>"' })
    expect(tricky).toContain('location.replace("/a\\u003c/script>\\u003cb>\\"")')
    expect(tricky.match(/<\/script>/g)).toHaveLength(1)
    expect(tricky).toContain('href="/a&lt;/script&gt;&lt;b&gt;&quot;"')
  })

  it.each(['//example.com', '/\\example.com', '/\t/example.com', 'http://example.com', 'javascript:alert(1)', '', 'old'])(
    'refuses to lead anywhere but this site or https: %j',
    (to) => {
      expect(() => redirectStub({ to })).toThrow()
    },
  )
})

describe('writeRedirects', () => {
  const inDist = (run: (dist: string) => void) => {
    const dist = mkdtempSync(join(tmpdir(), 'redirects-'))
    try {
      run(dist)
    } finally {
      rmSync(dist, { recursive: true, force: true })
    }
  }

  it('writes a stub at each old address, as the folder a page would be', () => {
    inDist((dist) => {
      const written = writeRedirects(dist, [
        { from: '/old', to: '/work/proof', permanent: true, locale: 'en' },
        { from: '/ru/old', to: '/ru/work/proof', permanent: true, locale: 'ru' },
      ])
      expect(written).toBe(2)
      expect(readFileSync(join(dist, 'old', 'index.html'), 'utf8')).toContain('location.replace("/work/proof")')
      expect(readFileSync(join(dist, 'ru', 'old', 'index.html'), 'utf8')).toContain('<html lang="ru">')
    })
  })

  it('never replaces a page that is already there', () => {
    inDist((dist) => {
      mkdirSync(join(dist, 'about'))
      writeFileSync(join(dist, 'about', 'index.html'), 'the page')
      const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
      try {
        expect(writeRedirects(dist, [{ from: '/about', to: '/', permanent: false }])).toBe(0)
        expect(quiet).toHaveBeenCalledTimes(1)
      } finally {
        quiet.mockRestore()
      }
      expect(readFileSync(join(dist, 'about', 'index.html'), 'utf8')).toBe('the page')
    })
  })

  it('never writes outside the build, and goes on to the next', () => {
    inDist((dist) => {
      const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
      try {
        const written = writeRedirects(dist, [
          { from: '/../escaped', to: '/' },
          { from: '/fine', to: '/' },
        ])
        expect(written).toBe(1)
      } finally {
        quiet.mockRestore()
      }
      expect(existsSync(join(dist, '..', 'escaped'))).toBe(false)
      expect(existsSync(join(dist, 'fine', 'index.html'))).toBe(true)
    })
  })

  it('reports a stub it can not write and leaves it out, rather than failing', () => {
    inDist((dist) => {
      const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
      try {
        expect(writeRedirects(dist, [{ from: '/bad', to: 'javascript:alert(1)' }])).toBe(0)
        expect(quiet).toHaveBeenCalledWith(expect.stringContaining('/bad has no redirect'))
      } finally {
        quiet.mockRestore()
      }
      expect(existsSync(join(dist, 'bad'))).toBe(false)
    })
  })
})

describe('vercel.json', () => {
  const config = JSON.parse(readFileSync(resolve(__dirname, '../../../vercel.json'), 'utf8')) as {
    rewrites?: { source: string; destination: string }[]
    headers: { source: string; headers: { key: string; value: string }[] }[]
  }

  const LAB = `${LAB_DEPLOYMENT}/lab/`
  const MISSING_ASSET = { source: '/assets/(.*)', destination: '/api/missing-asset' }
  const FRAME = ['/lab/embed', '/lab/assets/(.*)', '/lab/posters/(.*)']

  it('rewrites only the Lab frame and its files, so an unknown address is a real 404', () => {
    const rewrites = (config.rewrites ?? []).filter((rewrite) => rewrite.source !== MISSING_ASSET.source)
    // The site draws /lab and every exhibit's page itself (G7), from the baked snapshot.
    expect((en as { pages: { slug: string }[] }).pages.some((page) => page.slug === 'lab')).toBe(true)
    expect(rewrites.map((rewrite) => rewrite.source)).toEqual(FRAME)
    expect(rewrites[0]).toEqual({ source: '/lab/embed', destination: LAB })
    for (const rewrite of rewrites) expect(rewrite.destination.startsWith(LAB)).toBe(true)
  })

  // A header rule can't see the answer's status, so the year below went out with a 404 too, and a
  // browser that asked for a file between two deploys was left without it. A real file still wins
  // over a rewrite, and what a function says of caching wins over the rule.
  it('answers a build file that isn’t there with a 404 nothing keeps', async () => {
    expect(config.rewrites).toContainEqual(MISSING_ASSET)
    const answer = missingAsset()
    expect(answer.status).toBe(404)
    expect(answer.headers.get('Cache-Control')).toBe('no-store')
  })

  it('sends the same paths to the Lab from the dev and preview servers', () => {
    for (const path of ['/lab/embed', '/lab/embed?embed=1', '/lab/assets/index-x.js', '/lab/posters/thermal.webp']) {
      expect(LAB_SERVED.test(path), path).toBe(true)
    }
    for (const path of ['/lab', '/lab/', '/lab/thermal', '/lab/embedded', '/lab/assets-x', '/ru/lab/embed']) {
      expect(LAB_SERVED.test(path), path).toBe(false)
    }
  })

  it('leaves the frame paths to the Lab: no page takes one', () => {
    const taken = LAB_RESERVED_IDS.map((id) => `lab/${id}`)
    for (const snapshot of [en, ru] as { pages: { slug: string }[] }[]) {
      expect(snapshot.pages.filter((page) => taken.includes(page.slug))).toEqual([])
    }
    expect(FRAME.map((source) => source.split('/')[2])).toEqual([...LAB_RESERVED_IDS])
  })

  const rule = config.headers.find((header) => header.source.startsWith('/assets/'))!
  const hashed = new RegExp(`^${rule.source}$`)

  it('caches hashed build output for a year', () => {
    expect(rule.headers).toContainEqual({ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' })
    expect(hashed.test('/assets/index-BzQZM9QA.js')).toBe(true)
    expect(hashed.test('/assets/index-BaD0ML-K.css')).toBe(true)
    expect(hashed.test('/assets/inter-latin-400-normal-C38fXH4l.woff2')).toBe(true)
  })

  it('leaves files without a hash alone', () => {
    expect(hashed.test('/assets/img/logo-new.svg')).toBe(false)
    expect(hashed.test('/assets/img/portrait-abcdefgh.js')).toBe(false)
    expect(hashed.test('/assets/illustrations/a-picture.svg')).toBe(false)
  })

  it('sends the baseline security headers on every address', () => {
    const everywhere = config.headers.find((header) => header.source === '/(.*)')!
    expect(everywhere.headers).toEqual(
      expect.arrayContaining([
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'self' https://cms.norav.dev" },
      ]),
    )
  })

  it('lets only the site and the live CMS frame it, the CMS for its preview beside the editor', () => {
    const everywhere = config.headers.find((header) => header.source === '/(.*)')!
    expect(everywhere.headers.some((header) => header.key === 'X-Frame-Options')).toBe(false)
    expect(JSON.stringify(config.headers)).not.toContain('localhost')
  })
})
