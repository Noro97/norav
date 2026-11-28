import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import en from '../locales/en/terminal.json'
import ru from '../locales/ru/terminal.json'

/**
 * `neofetch` describes the site's own code, so it has to change when the code
 * does. It still named GSAP after S4 removed it, and counted 216 packages
 * against package.json's 20. Each line that names a library or a version is
 * checked against package.json. "Shell: zsh 5.9" is left alone: it plays the
 * part the terminal's published title bar gives it.
 */
const ROOT = resolve(__dirname, '../../..')
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
}
const DECLARED = { ...PKG.dependencies, ...PKG.devDependencies }

/** "^5.9.3" → "5.9" with `parts` 2, "5" with 1. */
function version(name: string, parts: number): string {
  const range = DECLARED[name]
  if (!range) throw new Error(`${name} is not in package.json`)
  return range.replace(/^[\^~]/, '').split('.').slice(0, parts).join('.')
}

describe.each([
  ['en', en as Record<string, string>],
  ['ru', ru as Record<string, string>],
])('the %s terminal', (_, strings) => {
  it('counts the dependencies package.json declares', () => {
    expect(strings['neofetch.packages']).toMatch(new RegExp(`\\b${Object.keys(PKG.dependencies).length} \\(npm\\)`))
  })

  it('names the versions package.json declares', () => {
    expect(strings['neofetch.host']).toContain(`React ${version('react', 1)} + Vite ${version('vite', 1)}`)
    expect(strings['neofetch.kernel']).toContain(`TypeScript ${version('typescript', 2)}`)
    expect(strings['neofetch.de']).toContain(`Tailwind CSS ${version('tailwindcss', 2)}`)
  })

  it('names libraries the site depends on', () => {
    expect(strings['neofetch.wm']).toContain('framer-motion')
    expect(PKG.dependencies['framer-motion']).toBeDefined()
    expect(strings['neofetch.memory']).toContain('Zustand')
    expect(PKG.dependencies.zustand).toBeDefined()
  })

  it('names nothing the site has removed', () => {
    expect(JSON.stringify(strings)).not.toMatch(/gsap/i)
  })
})
