import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { LOCALES } from '@norav/content-schema'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Diagram } from '../kit/Diagram'
import type { DiagramLabels, DiagramSpec } from '../kit/types'
import { DIAGRAMS } from '../registry'

const SPEC: DiagramSpec = {
  id: 'small',
  nodes: ['a', 'b', 'c'],
  zones: [
    { id: 'left', nodes: ['a', 'b'] },
    { id: 'right', nodes: ['c'] },
  ],
  edges: [
    { from: 'a', to: 'b' },
    { from: 'b', to: 'c' },
    { from: 'c', to: 'left', request: true },
  ],
  layouts: {
    wide: { node: { width: 100, height: 40 }, gap: { x: 60, y: 20 }, place: { a: [0, 0], b: [0, 1], c: [1, 0] } },
    narrow: { node: { width: 100, height: 40 }, gap: { x: 0, y: 20 }, place: { a: [0, 0], b: [0, 1], c: [0, 3] } },
  },
  scenarios: [
    { id: 'go', stops: ['a', 'b', 'c'], keep: ['c'] },
    { id: 'stop', stops: ['a', 'b'], refused: true, keep: ['b'] },
    { id: 'lost', stops: ['c', 'left'], down: 'left', keep: ['c'] },
  ],
}

const LABELS: DiagramLabels = {
  nodes: { a: 'Write', b: 'Check', c: 'Show' },
  zones: { left: 'Office', right: 'Shop' },
  scenarios: { go: 'Go', stop: 'Stop', lost: 'Lose it' },
  outcomes: { go: 'It went.', stop: 'It stopped.', lost: 'It was lost.' },
}

const never = () => new Promise<never>(() => {})

/** Where a cross is centred: the middle of its first stroke, whatever its size. */
function crossAt(svg: Element, id: string) {
  const [x1, y1, x2, y2] = svg.querySelector(`[data-mark="${id}"]`)!.getAttribute('d')!.match(/^M([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)/)!.slice(1).map(Number)
  return { x: (x1! + x2!) / 2, y: (y1! + y2!) / 2 }
}

const draw = (caption = 'How a thing gets done') =>
  render(<Diagram spec={SPEC} labels={LABELS} caption={caption} load={never} className="story-part" />)

/** A list's items as a screen reader meets them: a step's name, or a system's name and its steps. */
function grouped(list: Element): (string | [string, string[]])[] {
  return [...list.children].map((item) => {
    const inner = item.querySelector('ol')
    if (!inner) return item.textContent!
    return [item.firstChild!.textContent!, [...inner.children].map((step) => step.textContent!)]
  })
}

/** The server's HTML, placed in this document, so its elements are this realm's. */
function serverMarkup() {
  const host = document.createElement('div')
  host.innerHTML = renderToString(<Diagram spec={SPEC} labels={LABELS} caption="Caption" load={never} />)
  return host
}

beforeAll(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

describe('a diagram', () => {
  it('is a figure, named by its caption', () => {
    draw()
    const figure = screen.getByRole('figure', { name: 'How a thing gets done' })
    expect(figure).toHaveClass('story-part')
  })

  it('has no name without a caption, and points at nothing', () => {
    const { container } = draw('')
    expect(screen.getByRole('figure')).not.toHaveAttribute('aria-labelledby')
    expect(container.querySelector('figcaption, [aria-labelledby]')).toBeNull()
  })

  it('reads its steps in order, each under the system it runs in, from a list only a screen reader sees', () => {
    draw()
    const list = within(screen.getByRole('figure')).getAllByRole('list')[0]!
    expect(list).toHaveClass('sr-only')
    expect(list).not.toHaveAttribute('aria-labelledby')
    expect(grouped(list)).toEqual([
      ['Office', ['Write', 'Check']],
      ['Shop', ['Show']],
    ])
  })

  it('lists a step that runs in no system on its own', () => {
    const loose: DiagramSpec = { ...SPEC, zones: [{ id: 'right', nodes: ['c'] }], edges: SPEC.edges.slice(0, 2), scenarios: SPEC.scenarios.slice(0, 2) }
    render(<Diagram spec={loose} labels={LABELS} load={never} />)
    expect(grouped(within(screen.getByRole('figure')).getAllByRole('list')[0]!)).toEqual(['Write', 'Check', ['Shop', ['Show']]])
  })

  it('hydrates the HTML the server rendered without a mismatch, its names intact', async () => {
    const ui = <Diagram spec={SPEC} labels={LABELS} caption="Caption" load={never} />
    const host = document.createElement('div')
    host.innerHTML = renderToString(ui)
    document.body.append(host)
    const errors: unknown[] = []
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})

    let root: Root | undefined
    await act(async () => {
      root = hydrateRoot(host, ui, { onRecoverableError: (error) => errors.push(error) })
    })

    expect(errors).toEqual([])
    expect(logged).not.toHaveBeenCalled()
    expect(within(host).getByRole('figure', { name: 'Caption' })).toBeInTheDocument()
    logged.mockRestore()
    act(() => root!.unmount())
    host.remove()
  })

  it('draws both layouts into the HTML, and lets the stylesheet pick one by width', () => {
    const drawings = [...serverMarkup().querySelectorAll('svg[data-drawing="small"]')]
    expect(drawings.map((svg) => svg.getAttribute('data-layout'))).toEqual(['wide', 'narrow'])
    expect(drawings[0]).toHaveClass('hidden', 'md:block')
    expect(drawings[1]).toHaveClass('md:hidden')
    for (const svg of drawings) {
      expect(svg).toHaveAttribute('aria-hidden', 'true')
      expect([...svg.querySelectorAll('text')].map((text) => text.textContent)).toEqual(
        expect.arrayContaining(['Write', 'Check', 'Show', 'Office', 'Shop']),
      )
      expect(svg.querySelectorAll('[data-edge]')).toHaveLength(3)
      expect(svg.querySelector('[data-edge="c>left"] path')).toHaveAttribute('stroke-dasharray')
    }
  })

  it('reserves its box: each drawing has its size and viewBox', () => {
    for (const svg of serverMarkup().querySelectorAll('svg[data-drawing]')) {
      expect(svg).toHaveAttribute('width')
      expect(svg).toHaveAttribute('height')
      expect(svg.getAttribute('viewBox')).toBe(`0 0 ${svg.getAttribute('width')} ${svg.getAttribute('height')}`)
    }
  })

  it('keeps the moving parts hidden until the motion shows them', () => {
    const { container } = draw()
    const moving = container.querySelectorAll('[data-packet], [data-glow], [data-cut], [data-mark]')
    expect(moving.length).toBeGreaterThan(0)
    for (const part of moving) expect(part).toHaveAttribute('opacity', '0')
  })

  it("has a button for each way to run it, that says what it'll show", () => {
    draw()
    const buttons = screen.getAllByRole('button')
    expect(buttons.map((button) => button.textContent)).toEqual(['Go', 'Stop', 'Lose it'])
    for (const button of buttons) expect(button).toHaveAttribute('type', 'button')
    expect(screen.getByRole('button', { name: 'Stop' })).toHaveAttribute('data-outcome', 'It stopped.')
  })

  it('has somewhere to say what a run showed, empty until one has', () => {
    const { container } = draw()
    const live = container.querySelector('[aria-live="polite"]')
    expect(live).toBeEmptyDOMElement()
  })

  it('says what a press shows even before its motion arrives, and keeps the press for the motion to play', () => {
    const { container } = draw()
    fireEvent.click(screen.getByRole('button', { name: 'Lose it' }))
    expect(container.querySelector('[data-diagram="small"]')).toHaveAttribute('data-pending', 'lost')
    expect(container.querySelector('[aria-live="polite"]')).toHaveTextContent('It was lost.')
  })

  it('leaves a press to the motion once the motion is there', () => {
    const { container } = draw()
    const diagram = container.querySelector('[data-diagram="small"]')!
    diagram.setAttribute('data-ready', '')
    fireEvent.click(screen.getByRole('button', { name: 'Go' }))
    expect(diagram).not.toHaveAttribute('data-pending')
    expect(container.querySelector('[aria-live="polite"]')).toBeEmptyDOMElement()
  })

  it('refuses to draw a part it has no word for, rather than draw it blank', () => {
    const missing = { ...LABELS, nodes: { a: 'Write', b: 'Check' } }
    expect(() => renderToString(<Diagram spec={SPEC} labels={missing} caption="Caption" load={never} />)).toThrow(
      'small: no label for c',
    )
  })

  it('marks a refusal on the border the packet arrives through, clear of the step it names', () => {
    const backAgain: DiagramSpec = {
      ...SPEC,
      scenarios: [...SPEC.scenarios, { id: 'back', stops: ['a', 'b', 'a'], refused: true, keep: ['a'] }],
    }
    const host = document.createElement('div')
    host.innerHTML = renderToString(<Diagram spec={backAgain} labels={{ ...LABELS, scenarios: { ...LABELS.scenarios, back: 'Back' }, outcomes: { ...LABELS.outcomes, back: 'Sent back.' } }} caption="Caption" load={never} />)
    const narrow = host.querySelector('svg[data-layout="narrow"]')!
    const box = (id: string) => {
      const rect = narrow.querySelector(`[data-part="${id}"] rect`)!
      const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((side) => Number(rect.getAttribute(side)))
      return { x: x!, y: y!, width: width!, height: height! }
    }
    const [a, b] = [box('a'), box('b')]
    expect(crossAt(narrow, 'stop')).toEqual({ x: b.x + b.width / 2, y: b.y })
    expect(crossAt(narrow, 'back')).toEqual({ x: a.x + a.width / 2, y: a.y + a.height })
  })

  it('dims a step that is down, and marks where a run is lost at its border', () => {
    const lostStep: DiagramSpec = {
      ...SPEC,
      scenarios: [{ id: 'lost', stops: ['a', 'b'], down: 'b', resume: ['c', 'b'], keep: ['c'] }],
    }
    const host = document.createElement('div')
    host.innerHTML = renderToString(<Diagram spec={lostStep} labels={LABELS} caption="Caption" load={never} />)
    const narrow = host.querySelector('svg[data-layout="narrow"]')!
    const step = narrow.querySelector('[data-part="b"] rect')!
    const cut = narrow.querySelector('[data-cut="b"]')!
    for (const side of ['x', 'y', 'width', 'height']) expect(cut.getAttribute(side)).toBe(step.getAttribute(side))
    expect(crossAt(narrow, 'lost')).toEqual({
      x: Number(step.getAttribute('x')) + Number(step.getAttribute('width')) / 2,
      y: Number(step.getAttribute('y')),
    })
  })
})

describe.each(Object.entries(DIAGRAMS))('the %s diagram on the server', (_, { spec, labels }) => {
  it.each(LOCALES)('draws every word it has in %s', (locale) => {
    const html = renderToString(<Diagram spec={spec} labels={labels[locale]} caption="Caption" load={never} />)
    const host = document.createElement('div')
    host.innerHTML = html
    const drawn = [...host.querySelectorAll('svg[data-layout="narrow"] text')].map((text) => text.textContent)
    expect(drawn).toEqual(expect.arrayContaining([...Object.values(labels[locale].nodes), ...Object.values(labels[locale].zones)]))
    expect([...host.querySelectorAll('button')].map((button) => button.textContent)).toEqual(
      spec.scenarios.map((scenario) => labels[locale].scenarios[scenario.id]),
    )
  })
})
