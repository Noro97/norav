import type { LightboxPicture } from './Lightbox'
import { LazyLightbox, useLightbox } from './LazyLightbox'
import type { Tone } from './tone'

/**
 * A gallery part: the pictures in a grid of frames the page holds from the first paint, each a
 * button that opens it large. The lightbox is fetched the first time one is opened.
 */
export function ComposerGallery({ pictures, tone }: { pictures: readonly LightboxPicture[]; tone: Tone }) {
  const lightbox = useLightbox()
  return (
    <>
      <ul className="grid w-full grid-cols-2 gap-4 text-left md:grid-cols-3">
        {pictures.map((picture, index) => (
          <li key={index}>
            <figure>
              <button
                type="button"
                aria-haspopup="dialog"
                className="group relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-tertiary-raised"
                onClick={(event) => lightbox.show(index, event.currentTarget)}
              >
                <img
                  src={picture.image}
                  alt={picture.alt}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-slow ease-arrive motion-safe:pointer-fine:group-hover:scale-[1.04]"
                />
              </button>
              {picture.caption && (
                <figcaption className={`mt-2 text-body-small text-pretty ${tone.muted}`}>{picture.caption}</figcaption>
              )}
            </figure>
          </li>
        ))}
      </ul>
      <LazyLightbox pictures={pictures} state={lightbox} />
    </>
  )
}
