'use client'

import { PAGES_VIEW } from '@/lib/admin-route'
import { useAdmin } from './admin-context'
import { ScreenBar, ScreenHead } from '../ui/screen'

/** An address the admin can't open: said plainly, with the way back. */
export function MissingScreen({ what }: { what: string }) {
  const { go } = useAdmin()
  return (
    <>
      <ScreenBar crumbs={['Not found']} />
      <div className="screen">
        <ScreenHead title="Not found" lede={what} />
        <div className="empty">
          <h2>Nothing to edit here</h2>
          <p>It may have been renamed, or the link is old. Every page and collection is in the menu.</p>
          <button type="button" className="btn btn-primary" onClick={() => go(PAGES_VIEW)}>
            Open Pages
          </button>
        </div>
      </div>
    </>
  )
}
