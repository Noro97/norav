import { describe, expect, it } from 'vitest'
import { careerAxis, choosableTools, findTool, splitTools, toolFor, usesTool } from '../career'

/** The roles in facts.md, newest first, as the collection lists them. */
const roles = [
  { key: 'fendr', start: '2026-09' },
  { key: 'proof-app', start: '2025-11', end: '2026-06' },
  { key: 'vizogen', start: '2025-09', end: '2026-02' },
  { key: 'mts-web-services', start: '2024-02', end: '2025-06' },
  { key: 'appfox', start: '2023-09', end: '2024-01' },
  { key: 'tirsoft-lead', start: '2020-05', end: '2023-09' },
  { key: 'tirsoft-frontend', start: '2018-08', end: '2020-05' },
]
/** Version 38's publication. */
const publishedAt = '2026-12-08T18:12:04.061Z'

const bar = (axis: ReturnType<typeof careerAxis>, key: string) => axis?.bars.find((each) => each.key === key)

describe('careerAxis', () => {
  it('draws nothing while no role has a start, as in every version before 0047', () => {
    expect(careerAxis([{ key: 'a' }, { key: 'b', start: '', end: '' }], publishedAt)).toBeUndefined()
    expect(careerAxis([], publishedAt)).toBeUndefined()
  })

  it('draws nothing when the publication date cannot be read, rather than bars with no place', () => {
    expect(careerAxis(roles, 'not a date')).toBeUndefined()
  })

  it('runs from the first start to the publication, with the bars in the list order', () => {
    const axis = careerAxis(roles, publishedAt)
    expect(axis?.bars.map((each) => each.key)).toEqual(roles.map((role) => role.key))
    expect(bar(axis, 'tirsoft-frontend')?.from).toBe(0)
    expect(bar(axis, 'fendr')?.to).toBe(1)
  })

  it('marks only the role with no end as current, and ends it at the publication', () => {
    const axis = careerAxis(roles, publishedAt)
    expect(axis?.bars.filter((each) => each.current).map((each) => each.key)).toEqual(['fendr'])
  })

  it('puts a month at its middle, so a role that ends in the month the next starts meets it', () => {
    const axis = careerAxis(roles, publishedAt)
    expect(bar(axis, 'tirsoft-lead')?.from).toBeGreaterThan(0)
    expect(bar(axis, 'tirsoft-frontend')?.to).toBe(bar(axis, 'tirsoft-lead')?.from)
    expect(bar(axis, 'tirsoft-lead')?.to).toBe(bar(axis, 'appfox')?.from)
  })

  it('gives roles that overlap their own lane, and lets the rest share one', () => {
    const axis = careerAxis(roles, publishedAt)
    expect(axis?.lanes).toBe(2)
    const lanes = Object.fromEntries(axis?.bars.map((each) => [each.key, each.lane]) ?? [])
    expect(lanes).toEqual({
      fendr: 0,
      'proof-app': 1,
      vizogen: 0,
      'mts-web-services': 0,
      appfox: 0,
      'tirsoft-lead': 0,
      'tirsoft-frontend': 0,
    })
  })

  it('measures widths in time: a 21-month role is wider than a 4-month one by as much', () => {
    const axis = careerAxis(roles, publishedAt)
    const width = (key: string) => (bar(axis, key)?.to ?? 0) - (bar(axis, key)?.from ?? 0)
    expect(width('tirsoft-frontend') / width('appfox')).toBeCloseTo(21 / 4, 1)
  })

  it('marks each January inside the axis with its year', () => {
    const axis = careerAxis(roles, publishedAt)
    expect(axis?.ticks.map((tick) => tick.year)).toEqual([2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026])
    const ticks = axis?.ticks ?? []
    expect(ticks.every((tick, index) => index === 0 || tick.at > (ticks[index - 1]?.at ?? 1))).toBe(true)
    expect(ticks.every((tick) => tick.at > 0 && tick.at < 1)).toBe(true)
  })

  it('keeps four decimals, so the prerendered page and the browser write the same style', () => {
    const axis = careerAxis(roles, publishedAt)
    const values = axis?.bars.flatMap((each) => [each.from, each.to]) ?? []
    expect(values).toHaveLength(14)
    expect(values.every((value) => Number(value.toFixed(4)) === value)).toBe(true)
  })

  it('leaves out a role without a start, and reads an emptied end as current', () => {
    const axis = careerAxis([{ key: 'now', start: '2024-01', end: '' }, { key: 'undated' }], publishedAt)
    expect(axis?.bars.map((each) => [each.key, each.current])).toEqual([['now', true]])
  })

  it('gives a role that starts in the month of the publication a bar that can be seen', () => {
    const axis = careerAxis(
      [
        { key: 'new', start: '2026-12' },
        { key: 'old', start: '2018-08', end: '2026-11' },
      ],
      publishedAt,
    )
    const fresh = bar(axis, 'new')
    expect(fresh?.to).toBe(1)
    expect((fresh?.to ?? 0) - (fresh?.from ?? 1)).toBeGreaterThan(0)
  })
})

describe('the stack as evidence', () => {
  const items = 'React 19, Next.js 16, TypeScript, Supabase (Edge Functions, RLS, pgmq), Gemini API, Hono'
  const names = ['React', 'Next.js', 'TypeScript', 'Supabase', 'Gemini', 'Redux']

  it('splits a group on the commas outside parentheses', () => {
    expect(splitTools(items)).toEqual([
      'React 19',
      'Next.js 16',
      'TypeScript',
      'Supabase (Edge Functions, RLS, pgmq)',
      'Gemini API',
      'Hono',
    ])
    expect(splitTools(' Vite ,, MSW ')).toEqual(['Vite', 'MSW'])
  })

  it('names the tool a role lists for each item, by the whole name or the name and a version', () => {
    expect(splitTools(items).map((item) => toolFor(item, names))).toEqual([
      'React',
      'Next.js',
      'TypeScript',
      'Supabase',
      'Gemini',
      undefined,
    ])
  })

  it('prefers the longest name, and never matches inside a word', () => {
    expect(toolFor('React Native', ['React', 'React Native'])).toBe('React Native')
    expect(toolFor('Reactor', ['React'])).toBeUndefined()
  })

  it('offers only the tools that a role lists and the stack shows', () => {
    const stack = [{ group: 'Frontend', items }]
    const tools = choosableTools(stack, [['React', 'Redux'], ['Gemini', 'Supabase']])
    expect([...tools].sort()).toEqual(['Gemini', 'React', 'Supabase'])
  })

  it('reads ?tool= in any case, and ignores a tool no one can choose', () => {
    const tools = new Set(['React', 'Next.js'])
    expect(findTool('react', tools)).toBe('React')
    expect(findTool('Next.js', tools)).toBe('Next.js')
    expect(findTool('Redux', tools)).toBeUndefined()
    expect(findTool(null, tools)).toBeUndefined()
    expect(findTool('', tools)).toBeUndefined()
  })

  it('says whether a role used a tool', () => {
    expect(usesTool([{ name: 'React' }, { name: 'Sass' }], 'React')).toBe(true)
    expect(usesTool([{ name: 'React' }], 'Next.js')).toBe(false)
    expect(usesTool([{ name: 'React' }], undefined)).toBe(false)
  })
})
