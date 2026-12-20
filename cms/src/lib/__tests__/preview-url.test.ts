import { describe, expect, it } from 'vitest'
import { framedUrl, localizedPath, localizedPreviewUrl } from '../preview-url'

describe('preview addresses', () => {
  it('gives the source language no prefix and every other its code', () => {
    expect(localizedPath('', 'en', 'en')).toBe('')
    expect(localizedPath('/about', 'en', 'en')).toBe('/about')
    expect(localizedPath('', 'ru', 'en')).toBe('/ru')
    expect(localizedPath('/work/merch', 'ru', 'en')).toBe('/ru/work/merch')
  })

  it('keeps a Lab page at its English address, which is all a Russian reader is shown', () => {
    expect(localizedPath('/lab', 'ru', 'en')).toBe('/lab')
    expect(localizedPath('/lab/thermal', 'ru', 'en')).toBe('/lab/thermal')
    expect(localizedPath('/laboratory', 'ru', 'en')).toBe('/ru/laboratory')
    expect(localizedPreviewUrl('https://norav.dev/lab/thermal/#preview=k', 'ru', 'en')).toBe('https://norav.dev/lab/thermal/#preview=k')
  })

  it('frames the page with the key in the fragment, where no server sees it', () => {
    expect(framedUrl('https://norav.dev', '/about', 'ru', 'en', 'a+b')).toBe('https://norav.dev/ru/about/#preview=a%2Bb')
    expect(framedUrl('http://localhost:5173', '', 'en', 'en', 'k')).toBe('http://localhost:5173/#preview=k')
  })

  it('moves a link the server made into another language, keeping the key', () => {
    expect(localizedPreviewUrl('https://norav.dev/about/#preview=k', 'ru', 'en')).toBe('https://norav.dev/ru/about/#preview=k')
    expect(localizedPreviewUrl('https://norav.dev/#preview=k', 'ru', 'en')).toBe('https://norav.dev/ru/#preview=k')
    expect(localizedPreviewUrl('https://norav.dev/#preview=k', 'en', 'en')).toBe('https://norav.dev/#preview=k')
  })
})
