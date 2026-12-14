// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { FormField } from '@norav/content-schema'
import { fakeAdmin, pageSummary, Shell } from '@/test/admin'
import { BlockForm } from '../BlockForm'
import { stepNumber } from '../NumberInput'
import { contrastVerdict } from '../ColorField'
import { blankRow, rowTitle, withChangedField } from '../form-values'

afterEach(cleanup)

function Harness({
  fields,
  initial,
  errors,
  content = {},
}: {
  fields: FormField[]
  initial: Record<string, unknown>
  errors?: Record<string, string>
  content?: Record<string, unknown>
}) {
  const [settings, setSettings] = useState(initial)
  return (
    <>
      <BlockForm
        fields={fields.map((field) => ({ source: 'settings', ...field }))}
        content={content}
        settings={settings}
        errors={errors}
        locale="en"
        sourceLocale="en"
        onChange={(_source, path, value) => setSettings((current) => ({ ...current, [path]: value }))}
      />
      <output data-testid="stored">{JSON.stringify(settings)}</output>
    </>
  )
}

function renderForm(
  fields: FormField[],
  initial: Record<string, unknown> = {},
  errors?: Record<string, string>,
  content?: Record<string, unknown>,
) {
  render(
    <Shell admin={fakeAdmin({ pages: [pageSummary('home'), pageSummary('work')] })}>
      <Harness fields={fields} initial={initial} errors={errors} content={content} />
    </Shell>,
  )
  return userEvent.setup()
}

const stored = () => JSON.parse(screen.getByTestId('stored').textContent ?? '{}')

describe('a link', () => {
  const fields: FormField[] = [{ field: 'cta', label: 'Button', control: 'link' }]

  it('stores its words and a page picked from the list', async () => {
    const user = renderForm(fields)
    await user.type(screen.getByLabelText('Words'), 'See the work')
    await user.selectOptions(screen.getByLabelText('Goes to'), 'work')
    expect(stored()).toEqual({ cta: { label: 'See the work', href: '/work' } })
  })

  it('takes a typed address when the list has no page for it', async () => {
    const user = renderForm(fields, { cta: { label: 'Mail', href: '' } })
    await user.selectOptions(screen.getByLabelText('Goes to'), 'An address I type…')
    await user.type(screen.getByLabelText('Address'), 'mailto:hi@example.test')
    expect(stored().cta).toEqual({ label: 'Mail', href: 'mailto:hi@example.test' })
  })

  it('says which half of the link is wrong', () => {
    renderForm(fields, { cta: { label: 'Go', href: '' } }, { 'cta.href': 'Say where it goes, or clear the words.' })
    expect(screen.getByText('Address: Say where it goes, or clear the words.')).toBeTruthy()
  })
})

describe('tags', () => {
  it('toggles words from a fixed list and stops at the most allowed', async () => {
    const user = renderForm([
      {
        field: 'stack',
        label: 'Stack',
        control: 'tags',
        max: 2,
        options: [
          { value: 'react', label: 'React' },
          { value: 'node', label: 'Node' },
          { value: 'go', label: 'Go' },
        ],
      },
    ])
    await user.click(screen.getByRole('button', { name: 'React' }))
    await user.click(screen.getByRole('button', { name: 'Go' }))
    expect(stored()).toEqual({ stack: ['react', 'go'] })
    expect((screen.getByRole('button', { name: 'Node' }) as HTMLButtonElement).disabled).toBe(true)
    await user.click(screen.getByRole('button', { name: 'React' }))
    expect(stored()).toEqual({ stack: ['go'] })
  })

  it('turns typed words into chips on Enter or a comma, and Backspace takes the last back', async () => {
    const user = renderForm([{ field: 'tags', label: 'Tags', control: 'tags' }])
    const box = screen.getByPlaceholderText('Type a word, then Enter')
    await user.type(box, 'design{Enter}motion,')
    expect(stored()).toEqual({ tags: ['design', 'motion'] })
    await user.type(screen.getByPlaceholderText('Another…'), '{Backspace}')
    expect(stored()).toEqual({ tags: ['design'] })
    expect(screen.getByRole('button', { name: 'Remove design' })).toBeTruthy()
  })
})

describe('a colour', () => {
  it('says how the colour reads on the page’s ground', async () => {
    const user = renderForm([{ field: 'tint', label: 'Tint', control: 'color' }])
    await user.type(screen.getByLabelText('Tint'), '#ffffff')
    expect(stored()).toEqual({ tint: '#ffffff' })
    expect(screen.getByText(/on the page’s ground: reads as body text, even small/)).toBeTruthy()
  })

  it('names what a ratio is good for', () => {
    expect(contrastVerdict(7.2)).toMatch(/even small/)
    expect(contrastVerdict(4.6)).toBe('reads as body text')
    expect(contrastVerdict(3.1)).toMatch(/large text/)
    expect(contrastVerdict(1.4)).toMatch(/too faint/)
  })
})

describe('a slug', () => {
  it('fills itself from the field it is made from', async () => {
    const user = renderForm(
      [
        { field: 'title', label: 'Title', control: 'text' },
        { field: 'slug', label: 'Slug', control: 'slug', from: 'title' },
      ],
      { title: 'Proof App: Field Notes' },
    )
    await user.click(screen.getByRole('button', { name: 'From the title' }))
    expect(stored().slug).toBe('proof-app-field-notes')
  })

  it('reads a title kept in the words when the address is kept elsewhere', async () => {
    const user = renderForm(
      [
        { field: 'title', label: 'Title', control: 'text', source: 'content' },
        { field: 'slug', label: 'Slug', control: 'slug', from: 'title' },
      ],
      {},
      undefined,
      { title: 'Thermal <em>Zero</em>' },
    )
    await user.click(screen.getByRole('button', { name: 'From the title' }))
    expect(stored().slug).toBe('thermal-zero')
  })
})

describe('field rules', () => {
  it('shows a field only while another holds the value it waits for', async () => {
    const user = renderForm(
      [
        {
          field: 'kind',
          label: 'Kind',
          control: 'select',
          options: [
            { value: 'text', label: 'Text' },
            { value: 'quote', label: 'Quote' },
          ],
        },
        { field: 'cite', label: 'Who said it', control: 'text', when: { field: 'kind', is: 'quote' } },
      ],
      { kind: 'text' },
    )
    expect(screen.queryByLabelText('Who said it')).toBeNull()
    await user.selectOptions(screen.getByLabelText('Kind'), 'quote')
    expect(screen.getByLabelText('Who said it')).toBeTruthy()
  })

  it('counts characters against the limit and marks a required field', async () => {
    const user = renderForm([{ field: 'title', label: 'Title', control: 'text', maxLength: 10, required: true }])
    await user.type(screen.getByLabelText(/Title/), 'Hello')
    expect(screen.getByText('5/10')).toBeTruthy()
    expect(screen.getByText('Required')).toBeTruthy()
    await user.type(screen.getByLabelText(/Title/), ' there, all')
    expect(screen.getByText('16/10').getAttribute('data-over')).toBe('true')
  })

  it('lays a half-width field in a half cell', () => {
    const { container } = render(
      <Shell admin={fakeAdmin()}>
        <Harness fields={[{ field: 'a', label: 'A', control: 'text', width: 'half' }]} initial={{}} />
      </Shell>,
    )
    expect(container.querySelector('.field-cell[data-width="half"]')).not.toBeNull()
  })

  it('steps a number within its bounds', () => {
    expect(stepNumber(4, 1, 2, 0, 5)).toBe(5)
    expect(stepNumber(1, -1, 2, 0, 5)).toBe(0)
    expect(stepNumber(undefined, 1, 1, 3, 9)).toBe(3)
  })
})

describe('rows with kinds', () => {
  const fields: FormField[] = [
    { field: 'kind', label: 'Kind', control: 'select' },
    { field: 'heading', label: 'Heading', control: 'text', when: { field: 'kind', is: 'heading' } },
    { field: 'images', label: 'Pictures', control: 'gallery', when: { field: 'kind', is: 'gallery' } },
  ]

  it('starts a row with only the fields its first values show', () => {
    expect(blankRow(fields)).toEqual({ kind: '' })
  })

  it('gives a row the blanks of the kind it becomes, and drops what the old kind held', () => {
    expect(withChangedField(fields, { kind: 'heading', heading: 'Hi' }, 'kind', 'gallery')).toEqual({
      kind: 'gallery',
      images: [],
    })
  })

  it('keeps what a field both kinds share holds', () => {
    const shared: FormField[] = [
      ...fields,
      { field: 'heading', label: 'Title', control: 'text', when: { field: 'kind', is: 'gallery' } },
    ]
    expect(withChangedField(shared, { kind: 'heading', heading: 'Hi' }, 'kind', 'gallery')).toEqual({
      kind: 'gallery',
      heading: 'Hi',
      images: [],
    })
  })
})

describe('a closed row’s name', () => {
  const card: FormField[] = [
    { field: 'ref', label: 'Made from', control: 'reference', to: ['page', 'post'] },
    { field: 'title', label: 'Title', control: 'text' },
  ]
  const WORK = 'page:00000000-0000-4000-8000-000000000001'
  const name = (value: string) => (value === WORK ? '/work' : undefined)

  it('is the row’s own words first', () => {
    expect(rowTitle(card, { ref: WORK, title: 'Selected work' }, undefined, 0, name)).toBe('Selected work')
  })

  it('is what the row is made from when it has no words', () => {
    expect(rowTitle(card, { ref: WORK, title: '' }, undefined, 0, name)).toBe('Made from /work')
    expect(rowTitle(card, { ref: 'page:00000000-0000-4000-8000-000000000002', title: '' }, undefined, 1, name)).toBe('Item 2')
  })

  it('reads a card restored from a publication by its id', () => {
    const restored = { ref: WORK, kind: 'page', title: 'Work', text: '', href: '/work', image: '' }
    expect(rowTitle(card, { ref: restored, title: '' }, undefined, 0, name)).toBe('Made from /work')
  })

  it('skips a label left over from the row’s earlier kind', () => {
    const part: FormField[] = [
      { field: 'kind', label: 'Part', control: 'select', options: [{ value: 'heading', label: 'Heading' }, { value: 'text', label: 'Rich text' }] },
      { field: 'heading', label: 'Heading', control: 'text', when: { field: 'kind', is: 'heading' } },
      { field: 'body', label: 'Text', control: 'richText', when: { field: 'kind', is: 'text' } },
    ]
    expect(rowTitle(part, { kind: 'text', heading: 'Old heading', body: 'Real body' }, 'heading', 0)).toBe('Rich text · Real body')
  })
})
