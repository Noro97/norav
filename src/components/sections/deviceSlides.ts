/** One step of the device carousel, as places in the study's figures: a desktop capture, and its phone capture when it has one. */
export interface DeviceSlide {
  desktop: number
  phone?: number
}

interface SlideFigure {
  portrait: boolean
  video?: string
}

/**
 * Splits a study's figures between the devices and the grid under them. A wide still goes on the
 * laptop, and the upright still right after it, the same screen at phone width, on the phone.
 * A clip, or an upright still with no desktop capture before it, stays in the grid.
 */
export function deviceSlides(figures: readonly SlideFigure[]): { slides: DeviceSlide[]; rest: number[] } {
  const isStill = (index: number, portrait: boolean) => {
    const figure = figures[index]
    return figure !== undefined && !figure.video && figure.portrait === portrait
  }
  const slides = figures.flatMap((_, index): DeviceSlide[] => {
    if (!isStill(index, false)) return []
    return [isStill(index + 1, true) ? { desktop: index, phone: index + 1 } : { desktop: index }]
  })
  const onDevice = new Set(slides.flatMap((slide) => [slide.desktop, slide.phone]))
  return { slides, rest: figures.flatMap((_, index) => (onDevice.has(index) ? [] : [index])) }
}
