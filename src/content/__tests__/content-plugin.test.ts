import { describe, expect, it } from 'vitest'
import type { Snapshot } from '@norav/content-schema'
import { chunkNameOf, contentModule, pageModule, shellModule } from '../../../vite-content-plugin'
import ru from '../snapshot.ru.json'

const snapshot = ru as unknown as Snapshot

/** The module's default export, as the browser would read it. */
const exported = (code: string) => {
  const json = /^export default JSON\.parse\((".*")\)$/m.exec(code)?.[1]
  return json && JSON.parse(JSON.parse(json))
}

describe('contentModule', () => {
  it("reads a shell's language and a page's slug, resolved or not", () => {
    expect(contentModule('virtual:baked-content/ru')).toEqual({ locale: 'ru' })
    expect(contentModule('\0virtual:baked-content/ru/work/yerkir')).toEqual({ locale: 'ru', slug: 'work/yerkir' })
  })

  it('names no other module', () => {
    expect(contentModule('/src/content/baked.ts')).toBeUndefined()
    expect(contentModule(null)).toBeUndefined()
  })
})

describe('chunkNameOf', () => {
  it('names the chunk of a shell and of a page, and of nothing else', () => {
    expect(chunkNameOf('\0virtual:baked-content/en')).toBe('content.en')
    expect(chunkNameOf('\0virtual:baked-content/ru/demos/omnigrid')).toBe('content.ru.demos.omnigrid')
    expect(chunkNameOf('/src/main.tsx')).toBeUndefined()
  })
})

describe('shellModule', () => {
  const code = shellModule(snapshot)

  it('exports the shell, with a loader for each page it summarises', () => {
    const shell = exported(code) as Snapshot
    expect(shell.version).toBe(snapshot.version)
    expect(shell.pages.map((page) => page.slug)).toEqual(snapshot.pages.map((page) => page.slug))
    expect(code).toContain('"work/yerkir": () => import("virtual:baked-content/ru/work/yerkir")')
    expect(code).not.toContain('import("virtual:baked-content/ru/site")')
  })
})

describe('pageModule', () => {
  it('exports one page whole', () => {
    const page = exported(pageModule(snapshot, 'work/yerkir')!)
    expect(page).toEqual(snapshot.pages.find((candidate) => candidate.slug === 'work/yerkir'))
  })

  it('has nothing for the chrome, which the shell holds, or for a page that is not there', () => {
    expect(pageModule(snapshot, 'site')).toBeUndefined()
    expect(pageModule(snapshot, 'nowhere')).toBeUndefined()
  })
})
