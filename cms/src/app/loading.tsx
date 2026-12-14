import { Brand } from '@/components/ui/Brand'

/** While a route's code loads: the same placeholder the admin shows while it boots. */
export default function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="grid w-full max-w-sm justify-items-start gap-5">
        <Brand />
        <div className="grid w-full gap-2" role="status" aria-busy="true" aria-label="Loading">
          <div className="skeleton" style={{ height: 14, width: '60%' }} />
          <div className="skeleton" style={{ height: 14, width: '40%' }} />
        </div>
      </div>
    </div>
  )
}
