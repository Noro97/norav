import { Component, lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react'
import type { LightboxPicture } from './Lightbox'
import type { Tone } from './tone'

const Lightbox = lazy(() => import('./Lightbox').then((module) => ({ default: module.Lightbox })))

/**
 * A lightbox whose chunk fails to load (a tab kept open across a deploy, a dropped connection)
 * leaves the page standing. React has already reported the error by the time this renders.
 */
class OrNothing extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onFail()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * A gallery part: the pictures in a grid of frames the page holds from the first paint, each a
 * button that opens it large. The lightbox is fetched the first time one is opened.
 */
export function ComposerGallery({ pictures, tone }: { pictures: readonly LightboxPicture[]; tone: Tone }) {
  const [open, setOpen] = useState<number | null>(null)
  // Kept at the click, since Safari doesn't focus a button that is clicked.
  const opener = useRef<HTMLButtonElement | null>(null)
  const close = useCallback(() => {
    setOpen(null)
    opener.current?.focus()
  }, [])
  // Without its lightbox, a picture still opens: the browser shows the file.
  const fallBack = useCallback(() => {
    const picture = open === null ? undefined : pictures[open]
    setOpen(null)
    if (picture) window.location.assign(picture.image)
  }, [open, pictures])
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
                onClick={(event) => {
                  opener.current = event.currentTarget
                  setOpen(index)
                }}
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
      {open !== null && (
        <OrNothing onFail={fallBack}>
          <Suspense fallback={null}>
            <Lightbox pictures={pictures} index={open} onIndex={setOpen} onClose={close} />
          </Suspense>
        </OrNothing>
      )}
    </>
  )
}
