import type { HoverClip } from '@/hooks/useHoverClip'
import type { WorkClip } from './workClips'

/** A demo's still is a frame of its clip, recorded at this size (`workClips.ts`). */
export const CLIP_POSTER = { width: 640, height: 400 }

/**
 * A demo's still, then its clip over it once someone points at it or tabs to it, the way the Lab
 * cards play theirs. The still is the clip's first frame, so the clip fades in over the same
 * picture. It fills the box it's put in, which holds its place whatever it holds.
 */
export function DemoClip({ clip, hover }: { clip: WorkClip; hover: HoverClip }) {
  return (
    <>
      {/* The title names the link, so the picture adds nothing for a screen reader. */}
      <img
        src={clip.poster}
        alt=""
        width={CLIP_POSTER.width}
        height={CLIP_POSTER.height}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
      {hover.mounted && (
        <video
          {...hover.video}
          aria-hidden="true"
          tabIndex={-1}
          muted
          loop
          playsInline
          preload="auto"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-quick ${hover.showing ? 'opacity-100' : 'opacity-0'}`}
        >
          <source src={clip.webm} type="video/webm" />
          <source src={clip.mp4} type="video/mp4" />
        </video>
      )}
    </>
  )
}
