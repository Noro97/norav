import { lazy, Suspense } from 'react'
import { useAppStore } from '@/store/useAppStore'
import type { BlockComponentProps } from '@/content/blocks'
import { redrawFromServer } from '@/content/redraw'
import { loadNamespaces } from '@/i18n/lazy-namespaces'

// Its strings answer every command, so they come with it.
const TerminalFooter = lazy(() =>
  Promise.all([import('./TerminalFooter'), loadNamespaces(['terminal'])])
    .then(([module]) => ({ default: module.TerminalFooter }))
    .catch(redrawFromServer),
)

/**
 * Where the terminal block is placed on the `site` page: the terminal's window, while it's
 * open, and nothing at all until then, its code not fetched. It's an easter egg, and nobody who
 * doesn't open it should pay for it. The button that opens it sits in the footer's "Reach me"
 * column (SiteFooter), and the window is a modal in the middle of the screen, so where the
 * block sits in the footer's grid draws nothing (owner, 2026-12-17).
 */
export function TerminalSlot({ blockId }: BlockComponentProps) {
  const open = useAppStore((state) => state.terminalOpen)
  const setOpen = useAppStore((state) => state.setTerminalOpen)
  if (!open) return null
  return (
    <Suspense fallback={null}>
      <TerminalFooter blockId={blockId} onClose={() => setOpen(false)} />
    </Suspense>
  )
}
