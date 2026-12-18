import type { WorkPicture } from '@/content/work'

const still = (file: string): WorkPicture => ({ src: `/assets/work/${file}.webp`, width: 640, height: 400 })

/** The demo in use, by the slug of the page that opens it. */
const DEMO_STILLS: ReadonlyMap<string, WorkPicture> = new Map([
  ['demos/nexusroute', still('nexusroute-v2')],
  ['demos/omnigrid', still('omnigrid-v2')],
  ['demos/filtergraph', still('filtergraph-v2')],
  ['demos/merchforge', still('merchforge-v2')],
])

/** The page's still, if it is a live demo. */
export function demoStill(page: string): WorkPicture | undefined {
  return DEMO_STILLS.get(page)
}
