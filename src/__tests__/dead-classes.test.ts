import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { beforeAll, expect, it } from 'vitest'
import { readClassSources, type ClassUse, type ReadModule } from './class-sources'
import { hasRuleFor, loadStylesheet, root } from './stylesheet'

/**
 * Every class the site puts on an element produces CSS, or is selected by the
 * code that put it there.
 *
 * Tailwind compiles a class it doesn't know to nothing and the build stays
 * green, so a typo, a utility from another version or a custom name nobody
 * defined just does nothing. This reads the classes from the AST
 * (`class-sources.ts`), compiles them with the site's stylesheet, and checks
 * the stylesheets components import as well. A class the code selects
 * (`useReveal(sectionRef, '.quote-card')`) is a hook and needs no rule; finding it in
 * the selector rather than in a list here means a hook whose caller goes
 * becomes dead too.
 */

/** Classes meant to have no rule, and why. */
const NO_RULE = new Map([
  ['group', "Tailwind's marker for `group-*` variants: it styles the children, not itself"],
  ['peer', "Tailwind's marker for `peer-*` variants"],
])

/** Stylesheets components import besides `src/index.css`. */
const IMPORTED_STYLESHEETS = [
  'src/styles/site-map.css',
  'src/components/sections/lanyard-portrait.css',
  'src/components/sections/terminal.css',
  'node_modules/leaflet/dist/leaflet.css',
  'src/components/sections/s33/radar-scope.css',
  'src/components/sections/work-stack.css',
  'src/components/sections/lab/lab-carousel.css',
]

const isSource = (file: string) => /\.tsx?$/.test(file) && !file.endsWith('.d.ts') && !file.includes('__tests__') && !/\.test\.tsx?$/.test(file)

const isFile = (file: string) => existsSync(file) && statSync(file).isFile()

/** Resolves `@/…` and relative imports inside `src/`; anything from a package is left alone. */
const readModule: ReadModule = (specifier, from) => {
  const base = specifier.startsWith('@/')
    ? path.join(root, 'src', specifier.slice(2))
    : specifier.startsWith('.')
      ? path.resolve(root, path.dirname(from), specifier)
      : undefined
  if (!base) return undefined
  const file = [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')].find(isFile)
  return file ? { file: path.relative(root, file), code: readFileSync(file, 'utf8') } : undefined
}

const uses: ClassUse[] = []
const hooks = new Set<string>()

beforeAll(() => {
  const files = readdirSync(path.join(root, 'src'), { recursive: true, encoding: 'utf8' })
    .map((file) => path.join('src', file))
    .filter(isSource)
  for (const file of files) {
    const found = readClassSources(file, readFileSync(path.join(root, file), 'utf8'), readModule)
    uses.push(...found.classes)
    found.hooks.forEach((hook) => hooks.add(hook))
  }
})

it('reads the source', () => {
  const names = new Set(uses.map((use) => use.name))
  expect(names.size).toBeGreaterThan(300)
  expect(names).toContain('reveal') // through useReveal's REVEAL_CLASS constant
  expect(names).toContain('map-node') // a Leaflet icon's options object
  expect(hooks).toContain('story-part') // CaseStudy's useReveal selector
})

it('finds CSS for every class, or code that selects it', async () => {
  const names = [...new Set(uses.map((use) => use.name))]
  const css = (await loadStylesheet())(names)
  const imported = IMPORTED_STYLESHEETS.map((file) => readFileSync(path.join(root, file), 'utf8')).join('\n')
  const dead = names
    .filter((name) => !NO_RULE.has(name) && !hooks.has(name) && !hasRuleFor(css, name) && !hasRuleFor(imported, name))
    .map((name) => `${name}  ${uses.filter((use) => use.name === name).map((use) => use.where).join(', ')}`)
  expect(dead, 'These produce no CSS. Fix or remove each; one meant to have no rule goes in NO_RULE with its reason').toEqual([])
})
