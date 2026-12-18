/** One step of the device carousel, as places in the study's figures: a desktop capture, and its phone capture when it has one. */
export interface DeviceSlide {
  desktop: number
  phone?: number
}

interface SlideFigure {
  portrait: boolean
}

/**
 * Splits a study's figures between the devices and the grid under them. A wide still goes on the
 * laptop, and the upright still right after it, the same screen at phone width, on the phone.
 * An upright still with no desktop capture before it stays in the grid.
 */
export function deviceSlides(figures: readonly SlideFigure[]): { slides: DeviceSlide[]; rest: number[] } {
  const slides = figures.flatMap((_, index): DeviceSlide[] => {
    if (figures[index]?.portrait !== false) return []
    return [figures[index + 1]?.portrait ? { desktop: index, phone: index + 1 } : { desktop: index }]
  })
  const onDevice = new Set(slides.flatMap((slide) => [slide.desktop, slide.phone]))
  return { slides, rest: figures.flatMap((_, index) => (onDevice.has(index) ? [] : [index])) }
}
