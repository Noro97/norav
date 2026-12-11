import { describe, expect, it } from 'vitest'
import { experienceCollection, validateEntryData } from '../collections'

const data = { stack: [{ name: 'React' }], image: '' }

describe('experience collection: dates', () => {
  it('still accepts a row with no dates, as every published row has', () => {
    expect(validateEntryData('experience', data)).toMatchObject({ ok: true })
    expect(validateEntryData('experience', experienceCollection.defaults.data)).toMatchObject({ ok: true })
  })

  it('takes a start and an end as year and month', () => {
    expect(validateEntryData('experience', { ...data, start: '2018-08', end: '2020-05' })).toMatchObject({ ok: true })
  })

  it('leaves the end out for the current role', () => {
    expect(validateEntryData('experience', { ...data, start: '2026-09' })).toMatchObject({ ok: true })
  })

  it('reads an emptied field as no date, which is what the admin saves', () => {
    expect(validateEntryData('experience', { ...data, start: '2026-09', end: '' })).toMatchObject({ ok: true })
    expect(validateEntryData('experience', { ...data, start: '', end: '' })).toMatchObject({ ok: true })
  })

  it('refuses a date that is not a year and a month', () => {
    for (const start of ['2018-8', '2018-13', '2018-00', 'Aug 2018', '2018-08-01', '18-08']) {
      const result = validateEntryData('experience', { ...data, start })
      expect(result.ok, start).toBe(false)
      if (!result.ok) expect(result.issues[0]?.path).toBe('start')
    }
  })

  it('refuses an end before its start, or an end with no start', () => {
    const backwards = validateEntryData('experience', { ...data, start: '2020-05', end: '2018-08' })
    expect(backwards.ok).toBe(false)
    if (!backwards.ok) expect(backwards.issues[0]?.path).toBe('end')
    expect(validateEntryData('experience', { ...data, end: '2020-05' })).toMatchObject({ ok: false })
    // A role can start and end in the same month.
    expect(validateEntryData('experience', { ...data, start: '2020-05', end: '2020-05' })).toMatchObject({ ok: true })
  })

  it('edits the dates beside the stack, where data that is the same in every language lives', () => {
    const dates = experienceCollection.form.filter((field) => field.field === 'start' || field.field === 'end')
    expect(dates.map((field) => [field.field, field.source])).toEqual([
      ['start', 'data'],
      ['end', 'data'],
    ])
  })
})
