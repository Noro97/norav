// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ConfirmProvider } from '@/components/ui/confirm'
import { RepeaterField } from '../RepeaterField'

afterEach(cleanup)

function Harness({ initial }: { initial: string[] }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>(initial.map((title) => ({ title })))
  return (
    <ConfirmProvider>
      <RepeaterField
        label="Items"
        rows={rows}
        itemLabel="title"
        mediaFields={[]}
        canAdd
        canRemove
        onChange={setRows}
        onAdd={() => setRows((current) => [...current, { title: '' }])}
        renderFields={(index) => <p>Fields of {String(rows[index]?.title || 'the new row')}</p>}
      />
    </ConfirmProvider>
  )
}

function renderList(initial: string[]) {
  render(<Harness initial={initial} />)
  return userEvent.setup()
}

const open = () => screen.getAllByRole('button').filter((button) => button.getAttribute('aria-expanded') === 'true')

describe('RepeaterField', () => {
  it('keeps the open row open when it moves: its key follows it, not its position', async () => {
    const user = renderList(['Alpha', 'Beta', 'Gamma'])
    await user.click(screen.getByRole('button', { name: /02\s*Beta/ }))
    expect(screen.getByText('Fields of Beta')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Move Beta up' }))

    expect(open()).toHaveLength(1)
    expect(open()[0]?.textContent).toContain('Beta')
    expect(open()[0]?.textContent).toContain('01')
    expect(screen.getByText('Fields of Beta')).toBeTruthy()
  })

  it('asks before removing a row, keeps it on Cancel, and leaves the next row closed', async () => {
    const user = renderList(['Alpha', 'Beta', 'Gamma'])
    await user.click(screen.getByRole('button', { name: /01\s*Alpha/ }))

    await user.click(screen.getByRole('button', { name: 'Remove Alpha' }))
    const dialog = screen.getByRole('dialog', { name: 'Remove “Alpha”?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('Fields of Alpha')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Remove Alpha' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove' }))

    expect(screen.queryByText(/Alpha/)).toBeNull()
    // Beta took Alpha's place but not its open state.
    expect(open()).toHaveLength(0)
  })

  it('opens the row it adds', async () => {
    const user = renderList(['Alpha'])
    await user.click(screen.getByRole('button', { name: 'Add to Items' }))
    expect(open()).toHaveLength(1)
    expect(open()[0]?.textContent).toContain('Item 2')
    expect(screen.getByText('Fields of the new row')).toBeTruthy()
  })
})
