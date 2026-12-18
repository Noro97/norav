import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { LightboxPicture } from './Lightbox'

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

export interface LightboxState {
  /** The picture open, or null. */
  open: number | null
  /** Opens a picture, keeping what opened it to give focus back to. */
  show: (index: number, from: HTMLElement) => void
  step: (index: number) => void
  close: () => void
}

/** Which picture is open, and focus back on what opened it when it closes. */
export function useLightbox(): LightboxState {
  const [open, setOpen] = useState<number | null>(null)
  // Kept at the click, since Safari doesn't focus a button that is clicked.
  const opener = useRef<HTMLElement | null>(null)
  const show = useCallback((index: number, from: HTMLElement) => {
    opener.current = from
    setOpen(index)
  }, [])
  const close = useCallback(() => setOpen(null), [])
  // After the dialog has left the page: while a modal is open the browser refuses focus outside it.
  useEffect(() => {
    if (open !== null) return
    opener.current?.focus()
    opener.current = null
  }, [open])
  return { open, show, step: setOpen, close }
}

/**
 * The lightbox, fetched the first time a picture is opened, so no page pays for it before then.
 * Without its chunk, a picture still opens: the browser shows the file.
 */
export function LazyLightbox({ pictures, state }: { pictures: readonly LightboxPicture[]; state: LightboxState }) {
  const { open, step, close } = state
  if (open === null) return null
  const fallBack = () => {
    const picture = pictures[open]
    close()
    if (picture) window.location.assign(picture.image)
  }
  return (
    <OrNothing onFail={fallBack}>
      <Suspense fallback={null}>
        <Lightbox pictures={pictures} index={open} onIndex={step} onClose={close} />
      </Suspense>
    </OrNothing>
  )
}
