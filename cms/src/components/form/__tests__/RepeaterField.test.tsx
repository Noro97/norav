// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ToastProvider } from '@/components/ui/toast'
import { RepeaterField } from '../RepeaterField'

afterEach(cleanup)

function Harness({ initial }: { initial: string[] }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>(initial.map((title) => ({ title })))
  return (
    <ToastProvider>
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
      <output data-testid="order">{rows.map((row) => String(row.title)).join(',')}</output>
    </ToastProvider>
  )
}

function renderList(initial: string[]) {
  render(<Harness initial={initial} />)
  return userEvent.setup()
}

const open = () => screen.getAllByRole('button').filter((button) => button.getAttribute('aria-expanded') === 'true')
const order = () => screen.getByTestId('order').textContent
const toggle = (name: string) => screen.getByRole('button', { name: new RegExp(`\\d{2}\\s*${name}`) })

describe('RepeaterField', () => {
  it('keeps the open row open when it moves: its key follows it, not its position', async () => {
    const user = renderList(['Alpha', 'Beta', 'Gamma'])
    await user.click(toggle('Beta'))
    expect(screen.getByText('Fields of Beta')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Move Beta up' }))

    expect(open()).toHaveLength(1)
    expect(open()[0]?.textContent).toContain('Beta')
    expect(open()[0]?.textContent).toContain('01')
    expect(screen.getByText('Fields of Beta')).toBeTruthy()
  })

  it('moves a row with Alt+arrows, says where it went, keeps the focus on it, and Undo puts it back', async () => {
    const user = renderList(['Alpha', 'Beta', 'Gamma'])
    toggle('Alpha').focus()

    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(order()).toBe('Beta,Alpha,Gamma')
    expect(screen.getByText('“Alpha” moved to position 2 of 3.')).toBeTruthy()
    expect(document.activeElement).toBe(toggle('Alpha'))

    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(order()).toBe('Beta,Gamma,Alpha')
    // One toast for the run of moves; its Undo goes back to before the first.
    expect(screen.getAllByRole('button', { name: 'Undo' })).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(order()).toBe('Alpha,Beta,Gamma')
  })

  it('does not move past either end', async () => {
    const user = renderList(['Alpha', 'Beta'])
    toggle('Alpha').focus()
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}')
    expect(order()).toBe('Alpha,Beta')
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
  })

  it('removes a row at once, leaves the next row closed, and Undo puts it back where it was', async () => {
    const user = renderList(['Alpha', 'Beta', 'Gamma'])
    await user.click(toggle('Alpha'))

    await user.click(screen.getByRole('button', { name: 'Remove Alpha' }))
    expect(order()).toBe('Beta,Gamma')
    // Beta took Alpha's place but not its open state.
    expect(open()).toHaveLength(0)
    expect(screen.getByText('Removed “Alpha” from Items.')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(order()).toBe('Alpha,Beta,Gamma')
  })

  it('duplicates a row just below itself and opens the copy', async () => {
    const user = renderList(['Alpha', 'Beta'])
    await user.click(screen.getByRole('button', { name: 'Duplicate Alpha' }))
    expect(order()).toBe('Alpha,Alpha,Beta')
    expect(open()).toHaveLength(1)
    expect(open()[0]?.textContent).toContain('02')
  })

  it('opens the row it adds', async () => {
    const user = renderList(['Alpha'])
    await user.click(screen.getByRole('button', { name: 'Add to Items' }))
    expect(open()).toHaveLength(1)
    expect(open()[0]?.textContent).toContain('Item 2')
    expect(screen.getByText('Fields of the new row')).toBeTruthy()
  })
})
