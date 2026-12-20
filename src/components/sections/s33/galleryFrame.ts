/** A picture's frame: a pane of glass, which is all there is while it loads, and comp B's corners. */
export const FRAME = 'glass group relative isolate block overflow-hidden rounded-lg'

/** The picture filling its frame from the top, easing larger under the pointer. */
export const IMAGE =
  'absolute inset-0 h-full w-full object-cover object-top transition-transform duration-slow ease-arrive motion-safe:pointer-fine:group-hover:scale-[1.04]'
