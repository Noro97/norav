interface Connection {
  saveData?: boolean
}

/**
 * Whether motion that answers a pointer may run here: a mouse or a trackpad, a
 * reader who hasn't asked for less motion, and one not saving data. Ask it when
 * someone points or tabs in, or as `Enhance`'s `when`, never on render: the
 * page's HTML must not depend on the device.
 */
export function mayMoveOnHover(): boolean {
  const connection = (navigator as Navigator & { connection?: Connection }).connection
  return (
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !connection?.saveData
  )
}
