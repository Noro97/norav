// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ConflictPanel, type ConflictLine } from '../ConflictPanel'

afterEach(cleanup)

function Harness({ initial }: { initial: ConflictLine[] }) {
  const [lines, setLines] = useState(initial)
  return (
    <ConflictPanel
      lines={lines}
      onUse={(key) => setLines((all) => all.filter((line) => line.key !== key))}
      onDismiss={() => setLines([])}
    />
  )
}

describe('ConflictPanel', () => {
  it('keeps the focus in the panel as each line is brought back', async () => {
    const user = userEvent.setup()
    render(
      <Harness
        initial={[
          { key: 'title', label: 'Title', mine: 'Mine' },
          { key: 'body', label: 'Body', mine: 'Mine too' },
        ]}
      />,
    )

    const [first, second] = screen.getAllByRole('button', { name: 'Use mine' })
    await user.click(first!)
    expect(document.activeElement).toBe(second)

    await user.click(second!)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }))
  })
})
