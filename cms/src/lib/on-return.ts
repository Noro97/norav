/** Dispatched on `window` once an expired session is signed in to again. */
const SIGNED_IN_EVENT = 'norav:signed-in'

export function announceSignIn(): void {
  window.dispatchEvent(new Event(SIGNED_IN_EVENT))
}

/**
 * Calls `read` when the window gets the focus, and after a new sign-in: a read
 * nobody asked for is sent with plain `fetch`, so an expired session refuses it
 * without opening the dialog. Returns how to stop.
 */
export function onReturn(read: () => void): () => void {
  window.addEventListener('focus', read)
  window.addEventListener(SIGNED_IN_EVENT, read)
  return () => {
    window.removeEventListener('focus', read)
    window.removeEventListener(SIGNED_IN_EVENT, read)
  }
}
