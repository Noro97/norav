const PERCENT = '(?:100|[1-9]?\\d)%'
const FOCUS = new RegExp(`^${PERCENT} ${PERCENT}$`)

/**
 * A focal point the CMS published beside an image, as a CSS `object-position`, or nothing.
 * The site doesn't validate the snapshot again, so only `<0–100>% <0–100>%` in whole numbers passes.
 */
export function focusOf(value: unknown): string | undefined {
  return typeof value === 'string' && FOCUS.test(value) ? value : undefined
}

/** The focal point published beside the image `source[key]`, under `${key}Focus`. */
export function focusBeside(source: object, key: string): string | undefined {
  return focusOf((source as Record<string, unknown>)[`${key}Focus`])
}

/** The inline style that keeps a focal point in view when `object-cover` crops, or none to leave the class's own position. */
export function focusStyle(focus: string | undefined): { objectPosition: string } | undefined {
  return focus ? { objectPosition: focus } : undefined
}
