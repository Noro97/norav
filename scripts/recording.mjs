// =============================================================================
// The arithmetic behind `npm run record:demos` (scripts/record-demos.mjs): where
// a clip is cut from the screen, how its frames are timed, and what ffmpeg is
// asked for. Kept apart from the script, which only drives Chrome, writes and
// prints, so a test can read it.
// =============================================================================

/**
 * A work row's clip. The row shows it at most 320 by 200 CSS pixels, so it's
 * cut at twice that for a sharp screen, at the Lab clips' frame rate, and kept
 * within the brief's 400 KB a file.
 */
export const CLIP = { width: 640, height: 400, fps: 24, seconds: 5, maxBytes: 400_000 }

/** 16:10 in whole steps: a frame of 16k by 10k pixels is even both ways, as 4:2:0 video needs. */
const STEP = { width: 16, height: 10 }

const clamp = (value, low, high) => Math.min(Math.max(value, low), high)

/**
 * The 16:10 frame a clip is cut from: the element's box grown on its short
 * side round its middle, shrunk to the screen if it's larger, and moved, not
 * cut, to stay on it and below a fixed header `top` pixels tall.
 */
export function frameBox(rect, viewport) {
  const top = viewport.top ?? 0
  const wanted = Math.max(rect.width, rect.height * (STEP.width / STEP.height))
  const steps = Math.min(
    Math.ceil(wanted / STEP.width),
    Math.floor(viewport.width / STEP.width),
    Math.floor((viewport.height - top) / STEP.height),
  )
  const width = steps * STEP.width
  const height = steps * STEP.height
  return {
    x: clamp(Math.round(rect.x + rect.width / 2 - width / 2), 0, viewport.width - width),
    y: clamp(Math.round(rect.y + rect.height / 2 - height / 2), top, viewport.height - height),
    width,
    height,
  }
}

/**
 * An ffmpeg concat list for a screencast. Chrome sends a frame only when the
 * page changes, so each one is shown until the next, by their timestamps, and
 * the last is held to `end`. ffmpeg reads the last file's duration only when
 * the file is named again after it.
 */
export function concatList(frames, end) {
  if (frames.length === 0) throw new Error('The recording has no frames: the page never painted.')
  const sorted = [...frames].sort((a, b) => a.at - b.at)
  const lines = sorted.map((frame, index) => {
    const until = sorted[index + 1]?.at ?? end
    return `file '${frame.file}'\nduration ${Math.max(until - frame.at, 0).toFixed(3)}\n`
  })
  return `${lines.join('')}file '${sorted[sorted.length - 1].file}'\n`
}

/** ffmpeg's arguments for one clip: the frame cut out, scaled to the clip, timed evenly, and no sound. */
export function encodeArgs({ list, box, out, format, crf }) {
  const filter = [
    `crop=${box.width}:${box.height}:${box.x}:${box.y}`,
    `scale=${CLIP.width}:${CLIP.height}:flags=lanczos`,
    `fps=${CLIP.fps}`,
    'format=yuv420p',
  ].join(',')
  const input = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', filter, '-t', String(CLIP.seconds), '-an']
  if (format === 'mp4') {
    return [...input, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]
  }
  return [...input, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(crf), '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', out]
}

/** ffmpeg's arguments for a poster: the clip's first frame as WebP, so the hover starts on the picture it shows. */
export function posterArgs(video, out) {
  return ['-y', '-loglevel', 'error', '-i', video, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', out]
}
