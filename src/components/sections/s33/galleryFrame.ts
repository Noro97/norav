/** A picture's frame: comp B's corners, the raised ground under it while it loads, and a shadow. */
export const FRAME =
  'group relative isolate block overflow-hidden rounded-lg bg-tertiary-raised shadow-[0_28px_70px_-28px_rgb(0_0_0/0.75)]'

/** The picture filling its frame from the top, easing larger under the pointer. */
export const IMAGE =
  'absolute inset-0 h-full w-full object-cover object-top transition-transform duration-slow ease-arrive motion-safe:pointer-fine:group-hover:scale-[1.04]'
