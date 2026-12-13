import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { resolve } from 'node:path'
import { cardTree, drawCard, drawShellCard, HEIGHT, paletteOf, SHELL_CARD, shellCardTree, WIDTH } from '../../../scripts/share-cards.mjs'
import { drawCards, writeCovers } from '../../../scripts/prerender.mjs'

const pngSize = (bytes: Buffer) => [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
const palette = paletteOf()
const text = (node: unknown): string[] => {
  if (typeof node === 'string') return [node]
  if (!node || typeof node !== 'object') return []
  const children = (node as { props?: { children?: unknown } }).props?.children
  return Array.isArray(children) ? children.flatMap(text) : text(children)
}

describe('share cards', () => {
  it('draws a 1200×630 PNG, the size unfurlers expect', async () => {
    const png = await drawCard({ title: 'Proof App', description: 'A Telegram fitness app.', name: 'Norayr Avetisyan', palette })
    expect(png.toString('ascii', 1, 4)).toBe('PNG')
    expect(pngSize(png)).toEqual([WIDTH, HEIGHT])
  })

  it('takes its colours from the published theme, and D5’s without one', () => {
    expect(paletteOf()).toEqual({ background: '#0F131E', ink: '#F1EEE8', accent: '#FF6A4D' })
    expect(paletteOf({ '--color-background': '#000000', '--color-crimson-500': '#b51a2b' })).toMatchObject({
      background: '#000000',
      accent: '#b51a2b',
    })
  })

  it('says only the page’s title and description, the name and the site', () => {
    const tree = cardTree({ title: 'Proof App', description: 'Built alone.', name: 'Norayr Avetisyan', palette })
    expect(text(tree)).toEqual(['Proof App', 'Built alone.', 'Norayr Avetisyan', 'norav.dev'])
  })

  it('draws a post’s cover where the description would be, with the title under it', () => {
    const cover = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 300"></svg>'
    const tree = cardTree({ title: 'A post', description: 'Its excerpt.', name: 'Norayr Avetisyan', palette, cover })
    expect(text(tree)).toEqual(['A post', 'Norayr Avetisyan', 'norav.dev'])
    expect(JSON.stringify(tree)).toContain(`data:image/svg+xml;base64,${Buffer.from(cover).toString('base64')}`)
  })

  it('leaves the description out when the page has none', () => {
    const tree = cardTree({ title: 'Contact', description: '', name: 'Norayr Avetisyan', palette })
    expect(text(tree)).toEqual(['Contact', 'Norayr Avetisyan', 'norav.dev'])
  })
})

describe('the shell’s card, og.png', () => {
  it('says the name, the headline, the thesis and the site', () => {
    expect(text(shellCardTree({ palette }))).toEqual([SHELL_CARD.name, SHELL_CARD.headline, SHELL_CARD.thesis, 'norav.dev'])
  })

  it('is described by index.html as what it says', () => {
    const shell = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8')
    expect(shell).toContain(`<meta property="og:image:alt" content="${SHELL_CARD.name}, ${SHELL_CARD.headline}" />`)
  })

  it('is drawn by the same renderer, at 1200×630', async () => {
    expect(pngSize(await drawShellCard({ palette }))).toEqual([WIDTH, HEIGHT])
  })
})

describe('writeCovers', () => {
  const root = mkdtempSync(join(tmpdir(), 'covers-'))
  const dist = join(root, 'dist')
  mkdirSync(dist)
  afterAll(() => rmSync(root, { recursive: true, force: true }))
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>'
  const post = { path: '/writing/a', cover: { src: '/covers/writing/a.0000beef.svg', svg } }

  it('writes each drawn cover once, where the page asks for it', () => {
    writeCovers(dist, [post, { ...post, path: '/ru/writing/a' }, { path: '/about' }])
    expect(readFileSync(join(dist, 'covers/writing/a.0000beef.svg'), 'utf8')).toBe(svg)
  })

  it('writes nothing outside the build', () => {
    writeCovers(dist, [{ path: '/writing/b', cover: { src: '/covers/../../escaped.svg', svg } }])
    expect(existsSync(join(root, 'escaped.svg'))).toBe(false)
  })

  it('goes on past a cover it can’t write', () => {
    const notAFolder = join(dist, 'file')
    writeFileSync(notAFolder, '')
    expect(() => writeCovers(notAFolder, [post])).not.toThrow()
    expect(existsSync(join(notAFolder, 'covers'))).toBe(false)
  })
})

describe('drawCards', () => {
  const dist = mkdtempSync(join(tmpdir(), 'cards-'))
  afterAll(() => rmSync(dist, { recursive: true, force: true }))
  const card = { path: '/about', title: 'About', description: 'Bio.', canonical: 'x', image: 'https://norav.dev/og/about.png', imageAlt: 'About', card: '/og/about.png' }
  const plain = { path: '/', title: 'Home', canonical: 'y' }

  it('writes each page’s card where its og:image points, and passes other pages through', async () => {
    const routes = await drawCards(dist, [card, plain], { name: 'Norayr Avetisyan', tokens: {} })
    expect(routes).toEqual([card, plain])
    expect(pngSize(readFileSync(join(dist, 'og/about.png')))).toEqual([WIDTH, HEIGHT])
  })

  it('leaves a page whose card can’t be written on the shell’s card', async () => {
    const notAFolder = join(dist, 'file')
    writeFileSync(notAFolder, '')
    const [route] = await drawCards(notAFolder, [card], { name: 'Norayr Avetisyan', tokens: {} })
    expect(route).toMatchObject({ path: '/about', image: undefined, imageAlt: undefined, card: undefined })
  })
})
