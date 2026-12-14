'use client'

import { useEffect, useRef } from 'react'
import { Brand } from '@/components/ui/Brand'

/**
 * What a crash inside the admin shows instead of a blank page. Saved work is
 * on the server and safe; "Try again" re-renders without a reload, so text
 * that survived in memory has a chance to survive this too.
 */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="grid w-full max-w-[26rem] justify-items-start gap-6">
        <Brand />
        <div role="alert">
          <h1 ref={heading} tabIndex={-1} className="screen-title outline-none">
            Something broke
          </h1>
          <p className="screen-lede">
            The admin hit an error it did not expect. Everything saved is safe on the server. Try again, and if it
            happens again, reload the page.
          </p>
          {error.digest && <p className="label-mono mt-3">Reference {error.digest}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-primary" onClick={reset}>
            Try again
          </button>
          <button type="button" className="btn btn-outline" onClick={() => window.location.assign('/')}>
            Reload the admin
          </button>
        </div>
      </div>
    </main>
  )
}
