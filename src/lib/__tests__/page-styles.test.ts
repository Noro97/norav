import { afterEach, describe, expect, it } from 'vitest'
import { loadPageStyles } from '@/lib/page-styles'

const SHEET = '/assets/index-b2.css'

function headWith(html: string) {
  document.head.innerHTML = html
  return document.querySelector('link')
}

describe('loadPageStyles', () => {
  afterEach(() => {
    document.head.innerHTML = ''
  })

  it.each(['load', 'error'])('turns the whole stylesheet on and waits for its %s', async (event) => {
    const link = headWith(`<link rel="stylesheet" href="${SHEET}" disabled>`)!
    let ready = false
    const done = loadPageStyles().then(() => {
      ready = true
    })
    expect(link.disabled).toBe(false)
    await Promise.resolve()
    expect(ready).toBe(false)
    link.dispatchEvent(new Event(event))
    await done
    expect(ready).toBe(true)
  })

  it('waits for nothing on a page that links its stylesheet, or in the dev server, which has none', async () => {
    headWith(`<link rel="stylesheet" href="${SHEET}">`)
    await expect(loadPageStyles()).resolves.toBeUndefined()
    headWith('')
    await expect(loadPageStyles()).resolves.toBeUndefined()
  })
})
