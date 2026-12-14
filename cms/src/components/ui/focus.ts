/**
 * Where focus goes when the thing that had it is busy or gone. A button that
 * turns disabled while its request runs drops focus to the page, and a
 * keyboard user would start again from the top; these put it back.
 */
export function canTakeFocus(element: Element | null | undefined): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected) return false
  if ((element as HTMLButtonElement).disabled) return false
  return !element.closest('[inert]')
}

/** Focus the element, or the fallback when it can't take focus any more. */
export function focusBack(element: Element | null | undefined, fallback?: () => HTMLElement | null): void {
  if (canTakeFocus(element)) {
    element.focus({ preventScroll: true })
    return
  }
  const other = fallback?.()
  if (canTakeFocus(other)) other.focus({ preventScroll: true })
}

/** The focus has nowhere to be: the page itself holds it. */
export function focusIsLost(): boolean {
  return !document.activeElement || document.activeElement === document.body
}

/** The main region: the last place to put focus that is still near the work. */
export const mainRegion = (): HTMLElement | null => document.getElementById('main')
