import { describe, expect, it } from 'vitest'
import { readClassSources, type ReadModule } from './class-sources'

const classesIn = (code: string, readModule?: ReadModule) =>
  [...new Set(readClassSources('src/x.tsx', code, readModule).classes.map((use) => use.name))].sort()

const hooksIn = (code: string) => readClassSources('src/x.tsx', code).hooks.sort()

describe('readClassSources', () => {
  it('reads a className string', () => {
    expect(classesIn(`<div className="flex  p-4" />`)).toEqual(['flex', 'p-4'])
  })

  it('reads both branches of a conditional, never its condition', () => {
    expect(classesIn(`<i className={tone === 'highlight' ? 'text-primary-400' : undefined} />`)).toEqual(['text-primary-400'])
  })

  it('reads the class after &&, and both sides of ||', () => {
    expect(classesIn(`<i className={open && 'is-open'} />; <b className={given || 'p-2'} />`)).toEqual(['is-open', 'p-2'])
  })

  it('reads a template, skipping the tokens a substitution completes', () => {
    expect(classesIn('<i className={`p-4 ${on ? "block" : "hidden"} text-${size} m-2 ${x}-y`} />')).toEqual(['block', 'hidden', 'm-2', 'p-4'])
  })

  it('follows a constant in the same file', () => {
    expect(classesIn(`const LINK = 'underline text-body-small'; <a className={LINK} />`)).toEqual(['text-body-small', 'underline'])
  })

  it('reads the values of a map it indexes, never the keys or the index', () => {
    expect(classesIn(`const TONES = { low: 'opacity-40', high: 'opacity-90' }; <i className={TONES[level]} />`)).toEqual([
      'opacity-40',
      'opacity-90',
    ])
  })

  it('reads one property of a map it names', () => {
    expect(classesIn(`const S = { card: 'rounded-xl', label: 'Card' }; <i className={S.card} />`)).toEqual(['rounded-xl'])
  })

  it('reads the returns of a function it calls, never the arguments', () => {
    expect(classesIn(`function tone(x: string) { if (x) return 'text-a'; return 'text-b' }; <i className={tone('loud')} />`)).toEqual([
      'text-a',
      'text-b',
    ])
    expect(classesIn(`const tone = (x: boolean) => (x ? 'text-c' : 'text-d'); <i className={tone(true)} />`)).toEqual(['text-c', 'text-d'])
  })

  it('reads an array joined into a class', () => {
    expect(classesIn(`<i className={['a', on && 'b'].filter(Boolean).join(' ')} />`)).toEqual(['a', 'b'])
  })

  it('reads *ClassName props and their defaults', () => {
    expect(classesIn(`<Shell panelClassName="max-w-lg" />; function Shell({ backdropClassName = 'bg-tertiary-shade/70' }) {}`)).toEqual([
      'bg-tertiary-shade/70',
      'max-w-lg',
    ])
  })

  it('reads a className property in an options object, and nothing else in it', () => {
    expect(classesIn(`L.divIcon({ className: 'map-node', html: '<b>label</b>' })`)).toEqual(['map-node'])
  })

  it('reads classList changes, including through a constant', () => {
    const code = `const PENDING = 'reveal--pending'; el.classList.add('plate--loading'); el.classList.remove(PENDING); el.classList.toggle('on', x)`
    expect(classesIn(code)).toEqual(['on', 'plate--loading', 'reveal--pending'])
  })

  it('reads nothing from a method every object has', () => {
    expect(classesIn(`const s = el.classList.toString(); x.constructor(y); <i className="grid" />`)).toEqual(['grid'])
  })

  it('follows an import into the module that exports it', () => {
    const readModule: ReadModule = (specifier) =>
      specifier === '@/ui/styles' ? { file: 'src/ui/styles.ts', code: `export const CARD = 'rounded-2xl border'` } : undefined
    expect(classesIn(`import { CARD } from '@/ui/styles'; <i className={CARD} />`, readModule)).toEqual(['border', 'rounded-2xl'])
  })

  it('says where each class is', () => {
    const [use] = readClassSources('src/x.tsx', `const A = 1;\n\n<i className="grid" />`).classes
    expect(use).toEqual({ name: 'grid', where: 'src/x.tsx:3' })
  })

  it('takes the classes that code selects as hooks', () => {
    const code = `useReveal(ref, '.cap-card, .quote-card > p'); el.querySelector('.lab-plate img'); el.closest('[data-x]')`
    expect(hooksIn(code)).toEqual(['cap-card', 'lab-plate', 'quote-card'])
  })
})
