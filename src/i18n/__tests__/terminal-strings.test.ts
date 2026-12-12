import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import en from '../locales/en/terminal.json'
import ru from '../locales/ru/terminal.json'
import { PUBLISH_PIPELINE } from '@/diagrams/publish-pipeline/spec'
import { PUBLISH_PIPELINE_LABELS } from '@/diagrams/publish-pipeline/labels'
import { PIPELINE_WIDTH, drawPipeline } from '@/lib/terminal-pipeline'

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

/**
 * `pipeline` prints S15's publish pipeline from the diagram's own spec and
 * words, so the terminal can't tell it differently from `/work/norav`.
 */
describe.each(['en', 'ru'] as const)('pipeline in %s', (locale) => {
  const labels = PUBLISH_PIPELINE_LABELS[locale]
  const lines = drawPipeline(PUBLISH_PIPELINE, labels)
  const text = lines.join('\n')

  it('names every step, in the order they happen', () => {
    const at = PUBLISH_PIPELINE.nodes.map((node) => text.indexOf(labels.nodes[node]!))
    expect(at.every((index) => index >= 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('draws each system as a box headed by its name, around its own steps', () => {
    for (const zone of PUBLISH_PIPELINE.zones) {
      const top = lines.findIndex((line) => line.includes('┌') && line.includes(` ${labels.zones[zone.id]} `))
      const bottom = lines.findIndex((line, index) => index > top && line.includes('└'))
      expect(top).toBeGreaterThanOrEqual(0)
      const inside = lines.slice(top + 1, bottom).join('\n')
      for (const node of zone.nodes) expect(inside).toContain(labels.nodes[node])
    }
  })

  it("shows the idle checksum's request to the CMS", () => {
    const checksum = lines.findIndex((line) => line.includes(labels.nodes.checksum!))
    const request = lines.slice(checksum, checksum + 2).find((line) => line.includes('↔'))
    expect(request).toContain(labels.zones.cms)
  })

  it('fits the terminal at 320 px, every border lined up', () => {
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(PIPELINE_WIDTH)
    const boxed = lines.filter((line) => /^ {2}[┌│└]/.test(line))
    expect(new Set(boxed.map((line) => line.length)).size).toBe(1)
  })
})

describe.each([
  ['en', en as Record<string, string>, 'How a publish reaches the page'],
  ['ru', ru as Record<string, string>, 'Как публикация попадает на страницу'],
])('the %s help', (_, strings, caption) => {
  it("lists pipeline in the diagram's published caption", () => {
    expect(strings['help.pipeline']).toMatch(/^ {2}pipeline {2,}/)
    expect(strings['help.pipeline']).toContain(caption)
  })
})
