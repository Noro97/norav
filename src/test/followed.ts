import { fireEvent } from '@testing-library/react'

/**
 * Clicks a link and says whether the browser would follow it: true unless
 * something, such as the router, stopped it first. jsdom can't load another
 * document, so the click is stopped at `document` after it is read.
 */
export function followed(link: HTMLElement): boolean {
  let prevented = true
  const listen = (event: Event) => {
    prevented = event.defaultPrevented
    event.preventDefault()
  }
  document.addEventListener('click', listen)
  fireEvent.click(link)
  document.removeEventListener('click', listen)
  return !prevented
}
