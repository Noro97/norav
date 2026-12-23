import { useEffect } from 'react'

// Shared lock depth so stacked/nested modals don't unlock the page's scroll until the
// last one closes (a per-modal cleanup would otherwise reset overflow early).
let lockCount = 0

/**
 * Standard modal behavior: close on Escape and lock the page's scroll while mounted. The lock is on
 * the root element: index.css gives it an overflow, so the viewport scrolls by that one and not the body's.
 */
export function useModalChrome(onClose: () => void) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    if (lockCount === 0) document.documentElement.style.overflow = 'hidden'
    lockCount++
    return () => {
      document.removeEventListener('keydown', handleKey)
      lockCount = Math.max(0, lockCount - 1)
      if (lockCount === 0) document.documentElement.style.overflow = ''
    }
  }, [onClose])
}
