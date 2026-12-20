import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, expect, it, vi } from 'vitest'
import { getBlockDefinition } from '@norav/content-schema'
import { ProofWidget } from '../ProofWidget'

const useBlock = vi.hoisted(() => vi.fn())
vi.mock('@/content/ContentProvider', () => ({ useBlock }))

beforeAll(async () => {
  await import('@/i18n')
  // The page's section loader fetches these in the site (src/content/blocks.tsx).
  await (await import('@/i18n/lazy-namespaces')).loadNamespaces(['projects'])
})

it('says which activity is chosen, not only in colour', () => {
  useBlock.mockReturnValue({ ...getBlockDefinition('proof')!.defaults, anchorId: null })
  render(<ProofWidget />)
  const group = screen.getByRole('group', { name: 'Activity Type' })
  const squats = within(group).getByRole('button', { name: 'Squats' })
  const pushups = within(group).getByRole('button', { name: 'Push-ups' })
  expect(squats).toHaveAttribute('aria-pressed', 'true')
  expect(pushups).toHaveAttribute('aria-pressed', 'false')

  fireEvent.click(pushups)
  expect(pushups).toHaveAttribute('aria-pressed', 'true')
  expect(squats).toHaveAttribute('aria-pressed', 'false')
})
