import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HERO_PHOTO_DEFAULT } from '@norav/content-schema/hero-photo'
import { imageSize } from '../../../scripts/image-sizes.mjs'
import { heroFigure, heroPhoto, splitEyebrow } from '../hero'

const PUBLIC = join(__dirname, '..', '..', '..', 'public')

describe('splitEyebrow', () => {
  it('takes the name before the first " · " and the role after it', () => {
    expect(splitEyebrow('Norayr Avetisyan · Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js')).toEqual({
      name: ['Norayr', 'Avetisyan'],
      role: 'Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js',
    })
  })

  it('splits the Russian name the same way', () => {
    expect(splitEyebrow('Норайр Аветисян · Senior Fullstack Engineer')).toEqual({
      name: ['Норайр', 'Аветисян'],
      role: 'Senior Fullstack Engineer',
    })
  })

  it('keeps any later " · " in the role', () => {
    expect(splitEyebrow('Norayr Avetisyan · Engineer · Yerevan').role).toBe('Engineer · Yerevan')
  })

  it('reads a line without the separator as the role alone', () => {
    expect(splitEyebrow('Senior Fullstack Engineer')).toEqual({ name: [], role: 'Senior Fullstack Engineer' })
  })

  it('splits at a separator with non-breaking spaces, as a pasted line may have', () => {
    expect(splitEyebrow('Norayr\u00a0Avetisyan\u00a0·\u00a0Engineer')).toEqual({ name: ['Norayr', 'Avetisyan'], role: 'Engineer' })
  })

  it('leaves the role empty after a trailing separator, and the name empty before a leading one', () => {
    expect(splitEyebrow('Norayr Avetisyan · ')).toEqual({ name: ['Norayr', 'Avetisyan'], role: '' })
    expect(splitEyebrow(' · Engineer')).toEqual({ name: [], role: 'Engineer' })
  })

  it('trims stray spaces and drops empty words', () => {
    expect(splitEyebrow('  Norayr   Avetisyan  ·  Engineer ')).toEqual({ name: ['Norayr', 'Avetisyan'], role: 'Engineer' })
  })
})

describe('heroPhoto', () => {
  it("falls back to the About page's photo when the snapshot has none, as one published before the field", () => {
    expect(heroPhoto(undefined).src).toBe(HERO_PHOTO_DEFAULT)
    expect(heroPhoto('').src).toBe(HERO_PHOTO_DEFAULT)
  })

  it('gives the default photo a srcset of its copy for a phone and itself', () => {
    expect(heroPhoto(HERO_PHOTO_DEFAULT)).toEqual({
      src: '/assets/img/norayr-avetisyan.webp',
      srcSet: '/assets/img/norayr-avetisyan.360w.webp 360w, /assets/img/norayr-avetisyan.webp 680w',
    })
  })

  it('names in the srcset the widths the files really have', () => {
    const entries = [heroPhoto(undefined), heroFigure(undefined)].flatMap(({ srcSet }) => srcSet?.split(', ') ?? [])
    expect(entries).toHaveLength(4)
    for (const entry of entries) {
      const [path = '', width] = entry.split(' ')
      expect(`${imageSize(readFileSync(join(PUBLIC, path)))?.width}w`, path).toBe(width)
    }
  })

  it('gives another photo its address alone', () => {
    expect(heroPhoto('/assets/img/other.webp')).toEqual({ src: '/assets/img/other.webp' })
    expect(heroFigure('/assets/img/other.webp')).toEqual({ src: '/assets/img/other.webp', isRobot: false })
  })
})

describe('heroFigure', () => {
  it("is the robot where the hero names no photo, or the About page's", () => {
    for (const path of [undefined, '', HERO_PHOTO_DEFAULT]) {
      expect(heroFigure(path)).toMatchObject({ src: '/assets/img/hero-robot-v1.webp', isRobot: true })
    }
  })
})
