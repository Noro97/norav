import { fireEvent, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Diagram } from '../kit/Diagram'
import type { DiagramLabels, DiagramSpec } from '../kit/types'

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

const draw = (caption?: string) =>
  render(<Diagram spec={SPEC} labels={LABELS} caption={caption} load={never} className="story-part" />)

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
  it('is a figure, captioned', () => {
    draw('How a thing gets done')
    const figure = screen.getByRole('figure', { name: 'How a thing gets done' })
    expect(figure).toHaveClass('story-part')
  })

  it('reads its steps, in order, from a list only a screen reader sees', () => {
    draw()
    const list = screen.getByRole('list')
    expect(list).toHaveClass('sr-only')
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Write', 'Check', 'Show'])
  })

  it('draws both layouts into the HTML, and lets the stylesheet pick one by width', () => {
    const html = renderToString(<Diagram spec={SPEC} labels={LABELS} load={never} />)
    const page = new DOMParser().parseFromString(html, 'text/html')
    const drawings = [...page.querySelectorAll('svg[data-drawing="small"]')]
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

  it('remembers a press made before its motion arrives, so the motion can play it', () => {
    const { container } = draw()
    fireEvent.click(screen.getByRole('button', { name: 'Lose it' }))
    expect(container.querySelector('[data-diagram="small"]')).toHaveAttribute('data-pending', 'lost')
  })

  it('leaves a press to the motion once the motion is there', () => {
    const { container } = draw()
    const diagram = container.querySelector('[data-diagram="small"]')!
    diagram.setAttribute('data-ready', '')
    fireEvent.click(screen.getByRole('button', { name: 'Go' }))
    expect(diagram).not.toHaveAttribute('data-pending')
  })
})
