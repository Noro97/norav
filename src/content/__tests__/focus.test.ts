import { describe, expect, it } from 'vitest'
import { focusBeside, focusOf, focusStyle } from '../focus'

describe('focusOf', () => {
  it.each(['0% 0%', '30% 20%', '50% 50%', '100% 100%', '7% 93%'])('keeps %s', (value) => {
    expect(focusOf(value)).toBe(value)
  })

  it.each([
    '101% 50%',
    '50% 101%',
    '-1% 50%',
    '50.5% 50%',
    '50% 50',
    '50 50',
    '50%  50%',
    ' 50% 50%',
    '50% 50% ',
    '50%,50%',
    '1e1% 50%',
    '0050% 50%',
    '050% 50%',
    'center',
    'left top',
    '',
    '50% 50%; background: red',
    '50% 50%\n',
  ])('refuses %j', (value) => {
    expect(focusOf(value)).toBeUndefined()
  })

  it.each([undefined, null, 50, true, {}, ['50% 50%']])('refuses a value that is not a string: %j', (value) => {
    expect(focusOf(value)).toBeUndefined()
  })
})

describe('focusBeside', () => {
  it('reads the key named for the image, with Focus after it', () => {
    expect(focusBeside({ image: 'a.png', imageFocus: '30% 20%' }, 'image')).toBe('30% 20%')
    expect(focusBeside({ cover: 'a.png', coverFocus: '50% 10%' }, 'cover')).toBe('50% 10%')
  })

  it('is none when the key is missing, another image’s, or malformed', () => {
    expect(focusBeside({ image: 'a.png' }, 'image')).toBeUndefined()
    expect(focusBeside({ image: 'a.png', posterFocus: '1% 1%' }, 'image')).toBeUndefined()
    expect(focusBeside({ image: 'a.png', imageFocus: 'top' }, 'image')).toBeUndefined()
  })
})

describe('focusStyle', () => {
  it('is an object-position for a focal point, and nothing without one', () => {
    expect(focusStyle('30% 20%')).toEqual({ objectPosition: '30% 20%' })
    expect(focusStyle(undefined)).toBeUndefined()
  })
})
