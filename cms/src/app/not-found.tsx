import Link from 'next/link'
import { Brand } from '@/components/ui/Brand'

/** An address the admin has no page for. Its screens live after the #, so this is a mistyped path. */
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="grid w-full max-w-[26rem] justify-items-start gap-6">
        <Brand />
        <div>
          <h1 className="screen-title">Not found</h1>
          <p className="screen-lede">Nothing in the admin lives at this address.</p>
        </div>
        <Link className="btn btn-primary" href="/">
          Open the admin
        </Link>
      </div>
    </main>
  )
}
