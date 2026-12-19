import { HERO_PHOTO_DEFAULT } from '@norav/content-schema/hero-photo'

export interface HeroName {
  /** The name's words. Empty when the line holds no name. */
  name: string[]
  role: string
}

/** A middle dot with space either side; `\s` takes a non-breaking space too. */
const SEPARATOR = /\s+·\s+/

/**
 * The hero's eyebrow holds the name and the role in one line, "Norayr Avetisyan · Senior
 * Fullstack Engineer", as it was published before comp B. Comp B sets the name large and the
 * role under it, so the line splits at its first " · ". Without one, it is all role.
 */
export function splitEyebrow(eyebrow: string): HeroName {
  const match = SEPARATOR.exec(eyebrow)
  if (!match) return { name: [], role: eyebrow.trim() }
  return {
    name: eyebrow.slice(0, match.index).split(/\s+/).filter(Boolean),
    role: eyebrow.slice(match.index + match[0].length).trim(),
  }
}

export interface HeroPhoto {
  src: string
  srcSet?: string
}

export interface HeroFigure extends HeroPhoto {
  /** The robot, whose still picture this is until `src/gl/hero` draws it moving in the same place. */
  isRobot: boolean
}

/** Its picture, and a copy 360 px wide for a phone, which draws it a third wide. */
const ROBOT: HeroFigure = {
  src: '/assets/img/hero-robot-v1.webp',
  srcSet: '/assets/img/hero-robot-v1.360w.webp 360w, /assets/img/hero-robot-v1.webp 680w',
  isRobot: true,
}

/**
 * Who stands beside the hero's words. The owner's face is on `/about` and not here (owner, 2026-12-19),
 * so the default photo gives way to the robot. Another photo is drawn as it is. The box gives the
 * picture its size whatever the file's, so it needs no width or height to hold the layout.
 */
export function heroFigure(path: string | undefined): HeroFigure {
  return !path || path === HERO_PHOTO_DEFAULT ? ROBOT : { src: path, isRobot: false }
}
