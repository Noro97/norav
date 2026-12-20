import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUTTON_DARK, BUTTON_PRIMARY, BUTTON_SMALL, ICON_BUTTON } from '@/components/ui/button'
import { root } from './stylesheet'

/** The stylesheet as written, less its comments. */
const css = readFileSync(path.join(root, 'src/index.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** What stands between the braces that open at `start`. */
function body(start: number): string {
  const open = css.indexOf('{', start)
  let depth = 0
  for (let at = open; at < css.length; at += 1) {
    if (css[at] === '{') depth += 1
    if (css[at] === '}' && --depth === 0) return css.slice(open + 1, at)
  }
  throw new Error(`No closing brace after ${css.slice(start, start + 40)}`)
}

/** Every block whose opening matches, with what it holds. */
const blocks = (opening: RegExp) => [...css.matchAll(opening)].map((match) => ({ name: match[0], holds: body(match.index) }))

describe('the buttons', () => {
  it('are all liquid metal, and all press', () => {
    for (const button of [BUTTON_PRIMARY, BUTTON_DARK, BUTTON_SMALL, ICON_BUTTON]) {
      expect(button.split(' ')).toEqual(expect.arrayContaining(['metal', 'press']))
    }
  })

  it('move nothing but the metal’s turn, which the compositor draws', () => {
    const turns = blocks(/@keyframes metal-[a-z]+/g)
    expect(turns.length).toBeGreaterThan(0)
    for (const { name, holds } of turns) {
      const moved = [...holds.matchAll(/([a-z-]+)\s*:/g)].map((match) => match[1])
      expect(moved.filter((property) => property !== 'transform' && property !== 'rotate'), name).toEqual([])
    }
  })

  it('keep the metal still for a reader who asked for less motion', () => {
    const allowed = blocks(/@media \(prefers-reduced-motion: no-preference\)[^{]*/g).map(({ holds }) => holds)
    const uses = css.match(/animation:\s*metal-/g) ?? []
    const within = allowed.flatMap((holds) => holds.match(/animation:\s*metal-/g) ?? [])
    expect(uses.length).toBeGreaterThan(0)
    expect(within).toHaveLength(uses.length)
  })

  it('run by themselves only until the page has settled: the endless turn waits for a hand', () => {
    const endless = css.match(/metal-[a-z]+[^,;]*\binfinite\b[^,;]*/g) ?? []
    expect(endless.length).toBeGreaterThan(0)
    for (const animation of endless) expect(animation).toContain('paused')
  })

  it('stay dark and still under the pointer when they can’t be pressed', () => {
    const hovers = css.match(/\.metal[^\s,{]*(?:\([^)]*\))?:hover::(?:before|after)/g) ?? []
    expect(hovers).toHaveLength(2)
    for (const selector of hovers) expect(selector).toContain(":not(:disabled, [aria-disabled='true'])")
  })
})

it('a glass card blurs nothing behind it, so a page of them costs no layers', () => {
  const glass = blocks(/\.glass[a-z-]*[^{}]*/g)
  expect(glass.length).toBeGreaterThan(0)
  for (const { name, holds } of glass) expect(holds, name).not.toContain('backdrop-filter')
})
