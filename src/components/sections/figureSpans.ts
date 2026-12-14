/** How much of the twelve columns a case study's figure takes from md up. */
export type FigureSpan = 'row' | 'pair-wide' | 'pair-narrow' | 'third'

/**
 * A wide capture followed by an upright one is the same screen at desktop and phone width,
 * so the two share a row. Any other upright capture sits three to a row, and a wide one on
 * its own takes the row.
 */
export function figureSpans(figures: ReadonlyArray<{ portrait: boolean }>): FigureSpan[] {
  return figures.map((figure, index) => {
    if (!figure.portrait) return figures[index + 1]?.portrait ? 'pair-wide' : 'row'
    const previous = figures[index - 1]
    return previous && !previous.portrait ? 'pair-narrow' : 'third'
  })
}
