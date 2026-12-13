import { lazy, Suspense } from 'react'
import { useBlock } from '@/content/ContentProvider'
import { TERMINAL_ID, useAppStore } from '@/store/useAppStore'
import type { BlockComponentProps } from '@/content/blocks'
import type { SiteFooterContent } from '@norav/content-schema'
import { loadNamespaces } from '@/i18n/lazy-namespaces'

// Its strings answer every command, so they come with it.
const TerminalFooter = lazy(async () => {
  const [module] = await Promise.all([import('./TerminalFooter'), loadNamespaces(['terminal'])])
  return { default: module.TerminalFooter }
})

/**
 * The terminal's row of the footer, across all twelve columns: the button that
 * opens it, and under that the terminal itself. Empty, and its code not
 * fetched, until the button asks for it: it's an easter egg, and nobody who
 * doesn't open it should pay for it.
 *
 * The button's words are the footer block's (`terminalOpenLabel`), and without
 * them nothing could open the terminal, so the row isn't drawn. It sits here
 * rather than among the footer's links so that the Lab, which the `site` page
 * puts between the two (migration 0051), comes before it in reading order at
 * every width, and the terminal opens right under what opened it.
 */
export function TerminalSlot({ blockId }: BlockComponentProps) {
  const footer = useBlock<SiteFooterContent>('site_footer')
  const open = useAppStore((state) => state.terminalOpen)
  const setOpen = useAppStore((state) => state.setTerminalOpen)
  const openLabel = footer?.content.terminalOpenLabel
  if (!openLabel) return null
  return (
    <div className="col-span-full">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={TERMINAL_ID}
        onClick={() => setOpen(!open)}
        className="font-mono text-body-small text-tertiary-muted transition-colors duration-quick hover:text-primary-500"
      >
        {open ? footer.content.terminalCloseLabel || openLabel : openLabel}
      </button>
      <div id={TERMINAL_ID} className="mt-10 empty:hidden">
        {open && (
          <Suspense fallback={null}>
            <TerminalFooter blockId={blockId} />
          </Suspense>
        )}
      </div>
    </div>
  )
}
