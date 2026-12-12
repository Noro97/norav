import type { DiagramLabels, DiagramSpec } from '@/diagrams/kit/types'

/**
 * The most characters a line holds in the terminal at 320 px: its output is
 * 232 px wide there, inside its padding and scrollbar, in a 14 px mono whose
 * letters are 8.4 px.
 */
export const PIPELINE_WIDTH = 27

const INDENT = '  '
/** What a boxed line adds around its text: the indent, `│ ` and ` │`. */
const FRAME = INDENT.length + 4

/**
 * A diagram as the terminal prints it: each system a box headed by its name,
 * its steps down the box in the order they happen, and a request to a whole
 * system beside the step that sends it, or under it when the line would be too
 * wide. Read straight down, as the narrow drawing on the page is: the spec's
 * zones are already in the order the steps run.
 */
export function drawPipeline(spec: DiagramSpec, labels: DiagramLabels): string[] {
  const room = PIPELINE_WIDTH - FRAME
  const requests = new Map(
    spec.edges
      .filter((edge) => edge.request)
      .map((edge) => [edge.from, `↔ ${labels.zones[edge.to] ?? labels.nodes[edge.to] ?? edge.to}`] as const),
  )

  const rowsOf = (node: string): string[] => {
    const label = labels.nodes[node] ?? node
    const request = requests.get(node)
    if (!request) return [label]
    const beside = `${label} ${request}`
    return beside.length <= room ? [beside] : [label, `  ${request}`]
  }

  const zones = spec.zones.map((zone) => ({
    name: labels.zones[zone.id] ?? zone.id,
    rows: zone.nodes.flatMap((node, index) => [...(index > 0 ? ['↓'] : []), ...rowsOf(node)]),
  }))
  // Wide enough for the longest step, and for a name with three dashes after it.
  const inner = Math.max(...zones.flatMap(({ name, rows }) => [name.length + 3, ...rows.map((row) => row.length)]))

  return [
    '',
    ...zones.flatMap(({ name, rows }, index) => {
      const last = index === zones.length - 1
      return [
        `${INDENT}┌ ${name} ${'─'.repeat(inner - name.length)}┐`,
        ...rows.map((row) => `${INDENT}│ ${row.padEnd(inner)} │`),
        last ? `${INDENT}└${'─'.repeat(inner + 2)}┘` : `${INDENT}└─┬${'─'.repeat(inner)}┘`,
        ...(last ? [] : [`${INDENT}  ↓`]),
      ]
    }),
    '',
  ]
}
