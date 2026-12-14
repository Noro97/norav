'use client'

import { useMemo } from 'react'
import { encodeQr } from '@/lib/qr'

/** The quiet zone the standard asks for around a code, in modules. */
const QUIET = 4

/**
 * A QR code as one SVG path. Dark on white whatever the admin's theme is:
 * cameras read a dark code on a light ground, and some refuse the reverse.
 */
export function QrCode({ value, label, size = 200 }: { value: string; label: string; size?: number }) {
  const drawn = useMemo(() => {
    const modules = encodeQr(value)
    if (!modules) return null
    let path = ''
    modules.forEach((row, y) =>
      row.forEach((dark, x) => {
        if (dark) path += `M${x + QUIET} ${y + QUIET}h1v1h-1z`
      }),
    )
    return { path, extent: modules.length + QUIET * 2 }
  }, [value])

  if (!drawn) return null
  return (
    <svg
      className="qr-code"
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${drawn.extent} ${drawn.extent}`}
      shapeRendering="crispEdges"
    >
      <rect width={drawn.extent} height={drawn.extent} fill="#fff" />
      <path d={drawn.path} fill="#000" />
    </svg>
  )
}
