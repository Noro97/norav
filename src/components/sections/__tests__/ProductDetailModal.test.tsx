import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MotionGlobalConfig } from 'framer-motion'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from 'i18next'
import type { Product } from '@/types'
import { ProductDetailModal } from '../ProductDetailModal'

const confetti = vi.hoisted(() => vi.fn())
vi.mock('canvas-confetti', () => ({ default: confetti }))

const PRODUCT: Product = { id: 7, name: 'Trail runner', category: 'Sports', subcategory: 'Shoes', price: 120, image: '' }

const label = (key: string, options?: Record<string, unknown>) => i18n.t(`projects:ecommerce.modal.${key}`, options)

function prefersReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query === '(prefers-reduced-motion: reduce)',
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
}

/** Fills the card form and pays, then lets the 1.5 s of "processing" pass. */
async function payFor(product: Product) {
  fireEvent.click(screen.getByRole('button', { name: label('buyNow') }))
  fireEvent.change(await screen.findByPlaceholderText('0000 0000 0000 0000'), { target: { value: '4242424242424242' } })
  fireEvent.change(screen.getByPlaceholderText('John Doe'), { target: { value: 'Ada Lovelace' } })
  fireEvent.change(screen.getByPlaceholderText('MM/YY'), { target: { value: '1230' } })
  fireEvent.change(screen.getByPlaceholderText('***'), { target: { value: '123' } })
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  fireEvent.click(screen.getByRole('button', { name: label('payNow', { total: product.price.toFixed(2) }) }))
  act(() => vi.advanceTimersByTime(1500))
  vi.useRealTimers()
  await screen.findByText(label('orderConfirmed'))
}

beforeAll(async () => {
  await import('@/i18n')
  // The page's section loader fetches these in the site (src/content/blocks.tsx).
  await (await import('@/i18n/lazy-namespaces')).loadNamespaces(['projects'])
  // The steps slide on a spring; skipping it lets the next step mount at once.
  MotionGlobalConfig.skipAnimations = true
})

beforeEach(() => confetti.mockReset())

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('ProductDetailModal', () => {
  it('throws confetti on Add to Cart for a reader who allows motion', () => {
    prefersReducedMotion(false)
    render(<ProductDetailModal product={PRODUCT} onClose={() => {}} />)
    // The words themselves, not label(): without its strings the modal shows keys, and so would label().
    fireEvent.click(screen.getByRole('button', { name: 'Add to Cart' }))
    expect(confetti).toHaveBeenCalledTimes(1)
  })

  it('throws no confetti on Add to Cart under reduced motion, and still closes', () => {
    prefersReducedMotion(true)
    const onClose = vi.fn()
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    render(<ProductDetailModal product={PRODUCT} onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: label('addToCart') }))
    act(() => vi.advanceTimersByTime(600))
    expect(confetti).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('celebrates a confirmed order for a reader who allows motion', async () => {
    prefersReducedMotion(false)
    render(<ProductDetailModal product={PRODUCT} onClose={() => {}} />)
    await payFor(PRODUCT)
    await waitFor(() => expect(confetti).toHaveBeenCalledTimes(1))
  })

  it('confirms the order without confetti under reduced motion', async () => {
    prefersReducedMotion(true)
    render(<ProductDetailModal product={PRODUCT} onClose={() => {}} />)
    await payFor(PRODUCT)
    expect(screen.getByText(label('orderConfirmed'))).toBeInTheDocument()
    expect(confetti).not.toHaveBeenCalled()
  })
})
