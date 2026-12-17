import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OmniGridWidget } from '../OmniGridWidget'
import { SHIPMENTS } from '../omnigrid.data'

const useShipments = vi.hoisted(() => vi.fn())
vi.mock('../useShipments', () => ({ useShipments }))

vi.mock('@/content/ContentProvider', () => ({
  useBlock: () => ({
    content: { sectionLabel: '', title: 'OmniGrid', description: '', techStack: [], screenshots: [] },
    settings: { galleryStyle: 'grid' },
    anchorId: null,
  }),
}))

describe('OmniGridWidget', () => {
  afterEach(() => vi.restoreAllMocks())

  it('settles while the query has no data', () => {
    useShipments.mockReturnValue({ data: undefined, cacheStatus: 'FETCHING', dataUpdatedAt: 0 })
    // The render-time effect stops looping if two measurements round to the
    // same value. Making every one differ means the test can't pass by luck.
    let now = 0
    let step = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (now += ++step))

    render(<OmniGridWidget />)

    expect(screen.getByText('0 rows')).toBeInTheDocument()
    // One call per render: the first, then one more to show the measured time.
    expect(useShipments).toHaveBeenCalledTimes(2)
  })

  it('sorts from a header and opens a shipment from its ID, both buttons a keyboard reaches (S32)', async () => {
    const shipments = SHIPMENTS.slice(0, 3)
    useShipments.mockReturnValue({ data: shipments, cacheStatus: 'FRESH', dataUpdatedAt: 1 })
    // The app's root, as the page has it: the modal's portal goes beside it, into the body.
    const page = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' }))
    render(<OmniGridWidget />, { container: page })

    const table = screen.getByRole('table', { name: 'OmniGrid' })
    const id = within(table).getByRole('columnheader', { name: 'ID' })
    expect(id).toHaveAttribute('aria-sort', 'none')
    fireEvent.click(within(id).getByRole('button', { name: 'ID' }))
    expect(id).toHaveAttribute('aria-sort', 'ascending')

    const first = [...shipments].sort((a, b) => a.id.localeCompare(b.id))[0]!
    // A keyboard's Enter on a button is a click with no pointer: detail 0.
    const opener = within(table).getByRole('button', { name: first.id })
    opener.focus()
    fireEvent.click(opener, { detail: 0 })
    // Named for the shipment, focused, and the page under it inert, so Tab stays in the dialog.
    const dialog = await screen.findByRole('dialog', { name: first.id })
    expect(dialog).toHaveFocus()
    expect(page.inert).toBe(true)
    // Escape closes it, and focus goes back to the ID once it has left.
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(opener).toHaveFocus())
    expect(page.inert).toBe(false)
    page.remove()
  })
})
