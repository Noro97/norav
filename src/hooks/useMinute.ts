import { useSyncExternalStore } from 'react'

const MINUTE = 60_000

/**
 * The device clock's current minute, as minutes since the epoch, renewed as
 * each minute begins and when the tab comes back into view. Undefined in the
 * server's render and while hydrating it, so the prerendered markup matches.
 */
export function useMinute(): number | undefined {
  return useSyncExternalStore(subscribe, currentMinute, serverMinute)
}

const currentMinute = () => Math.floor(Date.now() / MINUTE)
const serverMinute = () => undefined

function subscribe(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  const arm = () => {
    timer = setTimeout(
      () => {
        onChange()
        arm()
      },
      MINUTE - (Date.now() % MINUTE),
    )
  }
  arm()
  document.addEventListener('visibilitychange', onChange)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onChange)
  }
}
