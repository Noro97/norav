import { lazy, useEffect, useState, type ComponentType } from 'react'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getBlockDefinition } from '@norav/content-schema'
import '@/i18n'
import { demoBlock, type DemoProps } from '../demo/DemoFrame'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock }))

/*
 * The viewport, under the test's control: each observer reports, as a real one does when
 * it starts watching, whether its target is inside the viewport grown by its root margin.
 */
let near: boolean
const margins: string[] = []
const watching = new Set<FakeIntersectionObserver>()

class FakeIntersectionObserver {
  private readonly targets = new Set<Element>()
  constructor(
    private readonly callback: IntersectionObserverCallback,
    options: IntersectionObserverInit = {},
  ) {
    margins.push(options.rootMargin ?? '')
  }
  observe(target: Element) {
    this.targets.add(target)
    watching.add(this)
    queueMicrotask(() => this.report())
  }
  unobserve(target: Element) {
    this.targets.delete(target)
  }
  disconnect() {
    this.targets.clear()
    watching.delete(this)
  }
  report() {
    if (!watching.has(this)) return
    const entries = [...this.targets].map((target) => ({ target, isIntersecting: near }) as IntersectionObserverEntry)
    this.callback(entries, this as unknown as IntersectionObserver)
  }
}

const Blueprint = () => <svg data-testid="blueprint" />

/** A demo whose chunk arrives when the test says so, and which says it has arrived when told to. */
function deferredDemo() {
  let resolve!: (module: { default: ComponentType<DemoProps> }) => void
  const chunk = new Promise<{ default: ComponentType<DemoProps> }>((done) => (resolve = done))
  let arrive: DemoProps['onArrive']
  const Demo = ({ onArrive }: DemoProps) => {
    useEffect(() => {
      arrive = onArrive
    })
    return <button type="button">Start</button>
  }
  const Section = lazy(() => chunk)
  return {
    Section,
    load: () => act(async () => resolve({ default: Demo })),
    arrive: () => act(() => arrive?.(true)),
  }
}

beforeEach(() => {
  near = false
  margins.length = 0
  window.IntersectionObserver = FakeIntersectionObserver as unknown as typeof IntersectionObserver
  const { defaults } = getBlockDefinition('proof')!
  useBlock.mockReturnValue({
    content: { ...(defaults.content as object), title: 'Proof App', description: 'A fitness app.', sectionLabel: 'Case study 01', techStack: [{ name: 'Supabase' }, { name: 'Gemini' }] },
    settings: defaults.settings,
    anchorId: null,
  })
})

afterEach(() => {
  watching.clear()
})

describe('a demo while it loads', () => {
  it("opens with the demo's own words, its title the page's h1 when the demo opens the page", () => {
    const Block = demoBlock('proof', deferredDemo().Section, Blueprint)
    render(<Block first />)
    expect(screen.getByRole('heading', { level: 1, name: 'Proof App' })).toBeInTheDocument()
    expect(screen.getByText('A fitness app.')).toBeInTheDocument()
  })

  it('draws no eyebrow over the title, and its tools as one line (comp B)', () => {
    const Block = demoBlock('proof', deferredDemo().Section, Blueprint)
    const { container } = render(<Block first />)
    expect(screen.queryByText(/Case study/)).toBeNull()
    expect(container.querySelector('.label-mono')).toBeNull()
    expect(screen.getByText('Supabase · Gemini')).toBeInTheDocument()
  })

  it('names it with an h2 further down the page', () => {
    const Block = demoBlock('proof', deferredDemo().Section, Blueprint)
    render(<Block />)
    expect(screen.getByRole('heading', { level: 2, name: 'Proof App' })).toBeInTheDocument()
  })

  it('draws its blueprint, hidden from screen readers', () => {
    const Block = demoBlock('proof', deferredDemo().Section, Blueprint)
    render(<Block first />)
    expect(screen.getByTestId('blueprint').closest('[aria-hidden="true"]')).not.toBeNull()
  })
})

describe('when a demo mounts', () => {
  it('mounts one that opens the page at once, without watching for it to come near', async () => {
    const demo = deferredDemo()
    const Block = demoBlock('proof', demo.Section, Blueprint)
    render(<Block first />)
    await demo.load()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
    expect(margins).toEqual([])
  })

  it('mounts one further down only once it comes within a screen of the viewport', async () => {
    const demo = deferredDemo()
    const Block = demoBlock('proof', demo.Section, Blueprint)
    render(<Block />)
    await demo.load()
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
    expect(margins).toEqual(['100% 0px'])

    near = true
    await act(async () => watching.forEach((observer) => observer.report()))
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })
})

describe("when a demo's code fails", () => {
  it('keeps the blueprint and the words, and the page around them', async () => {
    const Section = lazy(() => Promise.reject(new Error('chunk failed')))
    const Block = demoBlock('proof', Section, Blueprint)
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<Block first />)
    await act(async () => {})
    quiet.mockRestore()
    expect(screen.getByTestId('blueprint')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Proof App' })).toBeInTheDocument()
  })

  it('says the demo did not load, over its blueprint, and offers to reload the page', async () => {
    const Section = lazy(() => Promise.reject(new Error('chunk failed')))
    const Block = demoBlock('proof', Section, Blueprint)
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<Block first />)
    await act(async () => {})
    quiet.mockRestore()
    const message = screen.getByRole('status')
    expect(message).toHaveTextContent("The live demo didn't load.")
    expect(screen.getByRole('button', { name: 'Reload' })).toHaveAttribute('type', 'button')
    expect(message.closest('[aria-hidden]')).toBeNull()
  })

  it('says nothing while the demo loads or once it works', async () => {
    const { Section, load, arrive } = deferredDemo()
    const Block = demoBlock('proof', Section, Blueprint)
    render(<Block first />)
    expect(screen.queryByRole('status')).toBeNull()
    await load()
    await arrive()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('brings the blueprint back if the demo breaks after it arrived', async () => {
    let arrive: DemoProps['onArrive']
    let breakIt!: () => void
    const Demo = ({ onArrive }: DemoProps) => {
      const [broken, setBroken] = useState(false)
      useEffect(() => {
        arrive = onArrive
        breakIt = () => setBroken(true)
      })
      if (broken) throw new Error('demo broke')
      return <button type="button">Start</button>
    }
    const Block = demoBlock('proof', Demo, Blueprint)
    render(<Block first />)
    await act(async () => arrive?.(true))
    expect(screen.queryByTestId('blueprint')).toBeNull()

    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    await act(async () => breakIt())
    quiet.mockRestore()
    expect(screen.getByTestId('blueprint')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent("The live demo didn't load.")
  })
})

describe('when a demo arrives', () => {
  it('keeps the header it was drawn with, so nothing above the demo is painted again', async () => {
    const demo = deferredDemo()
    const Block = demoBlock('proof', demo.Section, Blueprint)
    render(<Block first />)
    const heading = screen.getByRole('heading', { level: 1 })
    const description = screen.getByText('A fitness app.')

    await demo.load()
    await demo.arrive()
    expect(screen.getByRole('heading', { level: 1 })).toBe(heading)
    expect(screen.getByText('A fitness app.')).toBe(description)
  })

  it('keeps the blueprint under the demo until the demo says it has arrived, then takes it away', async () => {
    const demo = deferredDemo()
    const Block = demoBlock('proof', demo.Section, Blueprint)
    render(<Block first />)
    await demo.load()
    expect(screen.getByTestId('blueprint')).toBeInTheDocument()

    await demo.arrive()
    expect(screen.queryByTestId('blueprint')).toBeNull()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })

  it('puts the demo and its blueprint in the same place, the demo on top', async () => {
    const demo = deferredDemo()
    const Block = demoBlock('proof', demo.Section, Blueprint)
    render(<Block first />)
    await demo.load()
    const drawing = screen.getByTestId('blueprint').closest('[aria-hidden="true"]') as HTMLElement
    const stage = drawing.parentElement!
    expect(stage).toHaveClass('grid')
    expect(drawing.style.gridArea).toBe('1 / 1')
    expect(stage.lastElementChild).toContainElement(screen.getByRole('button', { name: 'Start' }))
  })
})
