// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { FormField } from '@norav/content-schema'
import { fakeAdmin, pageSummary, Shell } from '@/test/admin'
import { BlockForm } from '../BlockForm'
import { parseNumber } from '../NumberInput'

afterEach(cleanup)

/** A form with its own state, recording every value it is handed. */
function Harness({ fields, initial }: { fields: FormField[]; initial: Record<string, unknown> }) {
  const [settings, setSettings] = useState(initial)
  return (
    <>
      <BlockForm
        fields={fields}
        content={{}}
        settings={settings}
        locale="en"
        sourceLocale="en"
        onChange={(_source, path, value) => {
          committed.push(value)
          setSettings((current) => ({ ...current, [path]: value }))
        }}
      />
      <output data-testid="stored">{JSON.stringify(settings)}</output>
    </>
  )
}

let committed: unknown[] = []

function renderForm(fields: FormField[], initial: Record<string, unknown>) {
  committed = []
  render(
    <Shell admin={fakeAdmin({ pages: [pageSummary('home'), pageSummary('work')] })}>
      <Harness fields={fields} initial={initial} />
    </Shell>,
  )
  return userEvent.setup()
}

const stored = () => JSON.parse(screen.getByTestId('stored').textContent ?? '{}')

describe('parseNumber', () => {
  it('reads numbers, says empty is no value, and leaves half-typed text alone', () => {
    expect(parseNumber('12')).toBe(12)
    expect(parseNumber('-1.5')).toBe(-1.5)
    expect(parseNumber('1,25')).toBe(1.25)
    expect(parseNumber('.5')).toBe(0.5)
    expect(parseNumber('1.')).toBe(1)
    expect(parseNumber('  ')).toBeUndefined()
    expect(parseNumber('-')).toBeNull()
    expect(parseNumber('.')).toBeNull()
    expect(parseNumber('1e5')).toBeNull()
  })
})

describe('the number field', () => {
  const fields: FormField[] = [{ field: 'count', label: 'Count', control: 'number', source: 'settings' }]

  it('takes a minus sign, a trailing point and decimals while typing, and never stores NaN', async () => {
    const user = renderForm(fields, { count: 3 })
    const box = screen.getByLabelText('Count') as HTMLInputElement

    await user.clear(box)
    expect(stored()).toEqual({})
    await user.type(box, '-')
    expect(box.value).toBe('-')
    await user.type(box, '2.')
    expect(box.value).toBe('-2.')
    await user.type(box, '5')
    expect(box.value).toBe('-2.5')
    expect(stored()).toEqual({ count: -2.5 })
    expect(committed.some((value) => Number.isNaN(value))).toBe(false)

    await user.type(box, 'x')
    expect(box.value).toBe('-2.5')
  })

  it('settles on blur, and an emptied optional field stores no value', async () => {
    const user = renderForm(fields, { count: 3 })
    const box = screen.getByLabelText('Count') as HTMLInputElement

    await user.clear(box)
    await user.type(box, '7.')
    await user.tab()
    expect(box.value).toBe('7')
    expect(stored()).toEqual({ count: 7 })

    await user.clear(box)
    await user.tab()
    expect(box.value).toBe('')
    expect(stored()).toEqual({})
    expect(committed.at(-1)).toBeUndefined()
  })
})

describe('the select and page fields', () => {
  const fields: FormField[] = [
    {
      field: 'tone',
      label: 'Tone',
      control: 'select',
      source: 'settings',
      options: [
        { value: 'calm', label: 'Calm' },
        { value: 'loud', label: 'Loud' },
      ],
    },
    { field: 'target', label: 'Target', control: 'page', source: 'settings' },
  ]

  it('shows a blank for a value that is no longer a choice, and says so', async () => {
    const user = renderForm(fields, { tone: 'shouty', target: 'gone' })
    const tone = screen.getByLabelText('Tone') as HTMLSelectElement
    const target = screen.getByLabelText('Target') as HTMLSelectElement

    expect(tone.value).toBe('')
    expect(tone.getAttribute('aria-invalid')).toBe('true')
    const toneNote = document.getElementById(tone.getAttribute('aria-describedby') ?? '')
    expect(toneNote?.textContent).toContain('“shouty” is no longer one of the choices. Choose one.')

    expect(target.value).toBe('')
    expect(document.getElementById(target.getAttribute('aria-describedby') ?? '')?.textContent).toContain(
      '/gone is not a page any more. Choose one.',
    )

    // Nothing was written by showing the blank.
    expect(stored()).toEqual({ tone: 'shouty', target: 'gone' })

    await user.selectOptions(tone, 'loud')
    expect(stored().tone).toBe('loud')
    expect(tone.getAttribute('aria-invalid')).toBeNull()
  })

  it('shows a value that is a choice as chosen, with no note', () => {
    renderForm(fields, { tone: 'calm', target: 'work' })
    const tone = screen.getByLabelText('Tone') as HTMLSelectElement
    expect(tone.value).toBe('calm')
    expect(tone.getAttribute('aria-describedby')).toBeNull()
    expect((screen.getByLabelText('Target') as HTMLSelectElement).value).toBe('work')
  })
})
