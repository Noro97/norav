import { useEffect, useRef, useState } from 'react'
import { focusStyle } from '@/content/focus'
import { Enhance } from '@/motion/Enhance'
import { canRunHeavy } from '@/motion/canRunHeavy'
import { SpecimenPoster } from './SpecimenPoster'

/** The site's one WebGL piece, in a chunk of its own under the gl budget. Module scope keeps one identity for `Enhance`. */
const loadSpecimen = () => import('@/gl/lab-specimen')

export interface PlateImage {
  src: string
  caption: string
  /** Where the plate's subject is, as an `object-position`, for the crop its box makes. */
  focus?: string
}

/**
 * A generated atmosphere image (D12): never the work, always captioned as
 * generated, so a plate without its caption isn't shown at all. Its black is
 * the page's own background, so it has no edge to frame.
 *
 * It fades in only if it is still loading when the page mounts. One that loaded
 * before, or a page without script, shows it at once. One that fails says so,
 * and the drawn poster comes back.
 */
function Plate({ src, caption, focus, onFail }: PlateImage & { onFail: (src: string) => void }) {
  const image = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const element = image.current
    if (!element) return
    if (element.complete) {
      if (element.naturalWidth === 0) onFail(src)
      return
    }
    element.classList.add('plate--loading')
    const shown = () => element.classList.remove('plate--loading')
    const failed = () => {
      shown()
      onFail(src)
    }
    element.addEventListener('load', shown, { once: true })
    element.addEventListener('error', failed, { once: true })
    return () => {
      element.removeEventListener('load', shown)
      element.removeEventListener('error', failed)
      shown()
    }
  }, [src, onFail])

  return (
    <figure className="lab-plate">
      <img ref={image} src={src} alt="" width={1600} height={686} loading="lazy" decoding="async" style={focusStyle(focus)} />
      <figcaption className="text-caption text-tertiary-ink/55">{caption}</figcaption>
    </figure>
  )
}

/**
 * The Lab teaser's specimen: five glass vessels on one copper wire, in a box
 * the page reserves, so nothing moves when the canvas arrives. The poster is
 * in the prerendered HTML; the owner's plate, once published, is the poster
 * instead. The shader comes only after `load`, near the viewport, on a device
 * that `canRunHeavy` lets carry it, and fades in over whichever poster shows,
 * drawn where the drawn poster sits.
 */
export function LabSpecimen({ plate }: { plate: PlateImage | null }) {
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null)
  const shown = plate && plate.src !== brokenSrc ? plate : null
  return (
    <Enhance load={loadSpecimen} when={canRunHeavy} className="lab-specimen text-secondary-500">
      <SpecimenPoster covered={shown !== null} />
      {shown && <Plate {...shown} onFail={setBrokenSrc} />}
    </Enhance>
  )
}
