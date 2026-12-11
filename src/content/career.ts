/**
 * The career as data: where each role sits on one time axis, and which roles a
 * tool in the stack was used in. Pure, so the prerendered page and the browser
 * compute the same thing.
 */

/** A role as the axis needs it: dates as `YYYY-MM`, an empty or missing end for the current role. */
export interface DatedRole {
  key: string
  start?: string
  end?: string
}

/** A role's bar, as fractions of the axis from its start (0) to the publication (1). */
export interface AxisBar {
  key: string
  lane: number
  from: number
  to: number
  current: boolean
}

export interface CareerAxis {
  lanes: number
  bars: AxisBar[]
  /** Each January inside the axis. */
  ticks: { year: number; at: number }[]
}

const YEAR_MONTH = /^(\d{4})-(\d{2})$/
/** The shortest a bar gets, in months, so a role begun this month can still be seen. */
const SHORTEST = 0.5

/**
 * A year and a month as months since year 0, at the middle of the month: a
 * month-precise date means some day in that month, and the middle makes a role
 * that ends in the month the next one starts meet it rather than overlap it.
 */
function monthAt(value: string | undefined): number | undefined {
  const match = value ? YEAR_MONTH.exec(value) : null
  return match ? Number(match[1]) * 12 + Number(match[2]) - 1 + 0.5 : undefined
}

/** An instant as months since year 0, to the day, read in UTC like the publication's stamp. */
function instantAt(iso: string): number {
  const date = new Date(iso)
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return year * 12 + month + (date.getUTCDate() - 1) / days
}

const fixed = (value: number) => Math.round(value * 10_000) / 10_000

/**
 * The roles on one axis, from the first start to "Present", which is the
 * snapshot's `publishedAt` and never the clock, so hydration matches. A role
 * without a start is left off; with none, there is no axis. Roles that overlap
 * take their own lane, and the others share the first.
 */
export function careerAxis(roles: readonly DatedRole[], publishedAt: string): CareerAxis | undefined {
  const present = instantAt(publishedAt)
  if (!Number.isFinite(present)) return undefined
  const spans = roles.flatMap((role) => {
    const start = monthAt(role.start)
    if (start === undefined) return []
    const end = monthAt(role.end)
    const current = end === undefined
    return [{ key: role.key, start, end: Math.max(current ? present : end, start + SHORTEST), current }]
  })
  if (spans.length === 0) return undefined

  const origin = Math.min(...spans.map((span) => span.start))
  const length = Math.max(...spans.map((span) => span.end)) - origin
  const at = (month: number) => fixed((month - origin) / length)

  const laneEnds: number[] = []
  const laneOf = new Map<string, number>()
  for (const span of [...spans].sort((a, b) => a.start - b.start || a.end - b.end)) {
    const free = laneEnds.findIndex((end) => end <= span.start)
    const lane = free === -1 ? laneEnds.length : free
    laneEnds[lane] = span.end
    laneOf.set(span.key, lane)
  }

  const ticks: CareerAxis['ticks'] = []
  for (let year = Math.floor(origin / 12) + 1; year * 12 < origin + length; year += 1) {
    ticks.push({ year, at: at(year * 12) })
  }

  return {
    lanes: laneEnds.length,
    bars: spans.map((span) => ({
      key: span.key,
      lane: laneOf.get(span.key) ?? 0,
      from: at(span.start),
      to: at(span.end),
      current: span.current,
    })),
    ticks,
  }
}

/** A group of the stack, "React 19, Next.js 16, Supabase (Edge Functions, RLS, pgmq)", as its items. */
export function splitTools(items: string): string[] {
  const tools: string[] = []
  let depth = 0
  let current = ''
  for (const character of items) {
    if (character === '(') depth += 1
    if (character === ')') depth = Math.max(0, depth - 1)
    if (character === ',' && depth === 0) {
      tools.push(current)
      current = ''
    } else {
      current += character
    }
  }
  tools.push(current)
  return tools.map((tool) => tool.trim()).filter(Boolean)
}

/**
 * The name a role's stack gives the tool a stack item is about: the item
 * itself, or its first words, as "React" is to "React 19" and "Gemini" to
 * "Gemini API". The longest name wins, so "React Native" stays itself.
 */
export function toolFor(item: string, names: Iterable<string>): string | undefined {
  let best: string | undefined
  for (const name of names) {
    const matches = item === name || item.startsWith(`${name} `)
    if (matches && name.length > (best?.length ?? 0)) best = name
  }
  return best
}

/** The tools a reader can choose: named in a role's stack, and shown in the profile's. */
export function choosableTools(
  stack: readonly { items: string }[],
  stacks: readonly (readonly string[])[],
): Set<string> {
  const names = new Set(stacks.flat())
  const tools = new Set<string>()
  for (const group of stack) {
    for (const item of splitTools(group.items)) {
      const tool = toolFor(item, names)
      if (tool) tools.add(tool)
    }
  }
  return tools
}

/** `?tool=` as one of the tools that can be chosen, in any case; anything else is no choice. */
export function findTool(param: string | null, tools: ReadonlySet<string>): string | undefined {
  if (!param) return undefined
  const wanted = param.toLowerCase()
  for (const tool of tools) if (tool.toLowerCase() === wanted) return tool
  return undefined
}

export function usesTool(stack: readonly { name: string }[], tool: string | undefined): boolean {
  return tool !== undefined && stack.some((entry) => entry.name === tool)
}
