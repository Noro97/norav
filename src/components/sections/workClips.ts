/**
 * A live demo's row plays a few seconds of the demo in use: a still first,
 * then the clip while someone points at the row or tabs into it. Recorded by
 * `npm run record:demos`; a new take gets a new version in its file names.
 */
export interface WorkClip {
  webm: string
  mp4: string
  /** The clip's first frame, so the hover starts on the picture already there. */
  poster: string
}

const take = (demo: string, version: string): WorkClip => {
  const base = `/assets/work/${demo}-${version}`
  return { webm: `${base}.webm`, mp4: `${base}.mp4`, poster: `${base}.webp` }
}

/** By the slug of the page the row opens. */
export const WORK_CLIPS: Readonly<Record<string, WorkClip>> = {
  'demos/nexusroute': take('nexusroute', 'v1'),
  'demos/omnigrid': take('omnigrid', 'v1'),
  'demos/filtergraph': take('filtergraph', 'v1'),
  'demos/merchforge': take('merchforge', 'v1'),
}

/** The page's clip, if it has one; a slug that names something on every object finds nothing. */
export function clipFor(page: string): WorkClip | undefined {
  return Object.prototype.hasOwnProperty.call(WORK_CLIPS, page) ? WORK_CLIPS[page] : undefined
}
