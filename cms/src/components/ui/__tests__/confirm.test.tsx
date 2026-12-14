// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ConfirmProvider, useConfirm } from '../confirm'

afterEach(cleanup)

function Asker() {
  const confirm = useConfirm()
  const [answer, setAnswer] = useState('none')
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          const yes = await confirm({ title: 'Remove “Hero”?', body: 'It comes off the page.', confirmLabel: 'Remove', danger: true })
          setAnswer(yes ? 'yes' : 'no')
        }}
      >
        Remove
      </button>
      <output>{answer}</output>
    </>
  )
}

function setup() {
  render(
    <ConfirmProvider>
      <Asker />
    </ConfirmProvider>,
  )
  return userEvent.setup()
}

describe('useConfirm', () => {
  it('asks in a dialog and resolves true when the action is confirmed', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    const dialog = screen.getByRole('dialog', { name: 'Remove “Hero”?' })
    expect(dialog.textContent).toContain('It comes off the page.')
    await user.click(screen.getAllByRole('button', { name: 'Remove' }).at(-1)!)

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('yes')
  })

  it('resolves false on Cancel, and a destructive question starts on Cancel', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    const cancel = screen.getByRole('button', { name: 'Cancel' })
    expect(document.activeElement).toBe(cancel)
    await user.click(cancel)

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('no')
  })

  it('resolves false on Escape, and gives focus back to what opened it', async () => {
    const user = setup()
    const opener = screen.getByRole('button', { name: 'Remove' })
    await user.click(opener)
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('no')
    expect(document.activeElement).toBe(opener)
  })

  it('refuses to work outside its provider', () => {
    expect(() => render(<Asker />)).toThrow(/ConfirmProvider/)
  })
})
