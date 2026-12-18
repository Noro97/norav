/**
 * The About portrait's reveal (owner, 2026-12-16), ported from his standalone card: at rest the
 * clean portrait; under the pointer the second one shows through a soft radial mask that blooms
 * and collapses; press and hold opens it over the whole card; on touch a sideways drag scrubs it and
 * a swipe up or down still scrolls the page; Space or Enter toggles it from the keyboard. Smoothing is exponential, so it feels the same at 60 and
 * 144 Hz, and the frame loop runs only while something still moves.
 *
 * The card's CSS reads five custom properties this writes: `--reveal-x`, `--reveal-y`,
 * `--reveal-rx`, `--reveal-ry` and `--reveal-opacity`. `data-radius` (the ellipse's width as a
 * share of the card's) and `data-aspect` (its height to its width) tune it on the element.
 */
export interface RevealCardOptions {
  radiusRatio?: number
  aspectRatio?: number
  posSpeed?: number
  scaleSpeed?: number
  opacitySpeed?: number
  maxVelBoost?: number
  /** Told when a held press opens the whole card, and when it lets go. */
  onHold?: (held: boolean) => void
}

const MIN_RADIUS = 60
/** How far past the card's diagonal a held press opens the mask, so its feathered edge clears the corners. */
const EXPANDED_OVERSHOOT = 1.18
const TOUCH_SCALE = 1.08
/** A finger that stays within this distance for this long is holding, not scrubbing or scrolling. */
const TOUCH_HOLD_MS = 200
const TOUCH_SLOP = 10
const KEYBOARD_SCALE = 1.25
/** Where the keyboard opens the mask: the middle, a little above, where the face is. */
const KEYBOARD_Y = 0.42
const CLOSED = 0.04
/** How much slower a card that was held closes, so the rain behind him has the time to fade with it. */
const RELEASE_PACE = 0.22

export function initRevealCard(card: HTMLElement, overrides: RevealCardOptions = {}): () => void {
  const radiusRatio = Number(overrides.radiusRatio ?? card.dataset.radius ?? 0.22)
  const aspectRatio = Number(overrides.aspectRatio ?? card.dataset.aspect ?? 1.16)
  const posSpeed = overrides.posSpeed ?? 15
  const scaleSpeed = overrides.scaleSpeed ?? 10
  const opacitySpeed = overrides.opacitySpeed ?? 14
  const maxVelBoost = overrides.maxVelBoost ?? 0.14

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const controller = new AbortController()
  const { signal } = controller

  let rect = card.getBoundingClientRect()
  let baseRx = Math.max(MIN_RADIUS, rect.width * radiusRatio)
  let baseRy = baseRx * aspectRatio
  let targetX = rect.width * 0.5
  let targetY = rect.height * 0.5
  let currX = targetX
  let currY = targetY
  let targetScale = 0
  let currScale = 0
  let targetOpacity = 0
  let currOpacity = 0
  let velBoost = 0
  let lastPointerX = 0
  let lastPointerY = 0
  let lastPointerTime = 0
  let isHovered = false
  let isPressed = false
  let isKeyboardOpen = false
  let activePointerId: number | null = null
  let downX = 0
  let downY = 0
  let holdTimer: ReturnType<typeof setTimeout> | undefined
  let rafId = 0
  let lastFrameTime = 0

  function updateMetrics() {
    rect = card.getBoundingClientRect()
    baseRx = Math.max(MIN_RADIUS, rect.width * radiusRatio)
    baseRy = baseRx * aspectRatio
  }

  const expandedScale = () => (Math.hypot(rect.width, rect.height) / Math.min(baseRx, baseRy)) * EXPANDED_OVERSHOOT

  function syncActive() {
    card.dataset.active = isHovered || isPressed || isKeyboardOpen ? 'true' : 'false'
  }

  function setPressed(pressed: boolean) {
    clearTimeout(holdTimer)
    if (pressed === isPressed) return
    isPressed = pressed
    overrides.onHold?.(pressed)
  }

  function applyStyles() {
    const scale = currScale * (1 + velBoost)
    const open = currOpacity > 0.002
    const rx = open ? Math.max(0.5, baseRx * scale) : 0
    const ry = open ? Math.max(0.5, baseRy * scale) : 0
    card.style.setProperty('--reveal-x', `${currX.toFixed(2)}px`)
    card.style.setProperty('--reveal-y', `${currY.toFixed(2)}px`)
    card.style.setProperty('--reveal-rx', `${rx.toFixed(2)}px`)
    card.style.setProperty('--reveal-ry', `${ry.toFixed(2)}px`)
    card.style.setProperty('--reveal-opacity', currOpacity.toFixed(4))
  }

  function settle() {
    currX = targetX
    currY = targetY
    currScale = targetScale
    currOpacity = targetOpacity
    velBoost = 0
    applyStyles()
    rafId = 0
  }

  function tick(now: number) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000))
    lastFrameTime = now
    if (reducedMotion.matches) return settle()

    currX += (targetX - currX) * (1 - Math.exp(-posSpeed * dt))
    currY += (targetY - currY) * (1 - Math.exp(-posSpeed * dt))
    // Only a hold opens the mask past the keyboard's size.
    const pace = !isPressed && currScale > KEYBOARD_SCALE ? RELEASE_PACE : 1
    currScale += (targetScale - currScale) * (1 - Math.exp(-scaleSpeed * pace * dt))
    currOpacity += (targetOpacity - currOpacity) * (1 - Math.exp(-opacitySpeed * pace * dt))
    velBoost *= Math.exp(-8 * dt)

    const settled =
      Math.abs(targetX - currX) < 0.2 &&
      Math.abs(targetY - currY) < 0.2 &&
      Math.abs(targetScale - currScale) < 0.003 &&
      Math.abs(targetOpacity - currOpacity) < 0.003 &&
      velBoost < 0.002
    if (settled) return settle()
    applyStyles()
    rafId = requestAnimationFrame(tick)
  }

  function ensureLoop() {
    if (rafId) return
    lastFrameTime = performance.now()
    rafId = requestAnimationFrame(tick)
  }

  function aimAt(event: PointerEvent, snapIfClosed: boolean) {
    updateMetrics()
    const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left))
    const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top))
    const now = performance.now()
    if (snapIfClosed && currOpacity < CLOSED) {
      currX = x
      currY = y
      velBoost = 0
    } else if (lastPointerTime > 0) {
      const speed = Math.hypot(x - lastPointerX, y - lastPointerY) / Math.max(8, now - lastPointerTime)
      velBoost = Math.max(velBoost, Math.min(maxVelBoost, speed * 0.12))
    }
    lastPointerX = x
    lastPointerY = y
    lastPointerTime = now
    targetX = x
    targetY = y
  }

  function open(scale: number) {
    targetScale = scale
    targetOpacity = 1
    syncActive()
    ensureLoop()
  }

  function close() {
    targetScale = 0
    targetOpacity = 0
    syncActive()
    ensureLoop()
  }

  const on = <K extends keyof HTMLElementEventMap>(type: K, listener: (event: HTMLElementEventMap[K]) => void) =>
    card.addEventListener(type, listener, { signal })

  on('pointerenter', (event) => {
    if (event.pointerType === 'touch') return
    isHovered = true
    isKeyboardOpen = false
    aimAt(event, true)
    open(isPressed ? expandedScale() : 1)
  })

  on('pointermove', (event) => {
    if (event.pointerType === 'touch' && activePointerId !== event.pointerId) return
    const wasClosed = currOpacity < CLOSED
    if (event.pointerType !== 'touch') isHovered = true
    else if (Math.hypot(event.clientX - downX, event.clientY - downY) > TOUCH_SLOP) clearTimeout(holdTimer)
    isKeyboardOpen = false
    aimAt(event, wasClosed)
    open(isPressed ? expandedScale() : 1)
  })

  on('pointerdown', (event) => {
    // Control and a click is a Mac's right click: its menu would swallow the release.
    if (event.pointerType === 'mouse' && (event.button !== 0 || event.ctrlKey)) return
    activePointerId = event.pointerId
    isKeyboardOpen = false
    try {
      card.setPointerCapture(event.pointerId)
    } catch {
      // A synthetic event has no pointer to capture.
    }
    aimAt(event, true)
    isHovered = true
    // A mouse or pen held down opens the mask over the whole card. A finger starts with a small one
    // to scrub, and opens the card once it has stayed put.
    if (event.pointerType !== 'touch') {
      setPressed(true)
      return open(expandedScale())
    }
    downX = event.clientX
    downY = event.clientY
    open(TOUCH_SCALE)
    clearTimeout(holdTimer)
    holdTimer = setTimeout(() => {
      setPressed(true)
      open(expandedScale())
    }, TOUCH_HOLD_MS)
  })

  const release = (event: PointerEvent) => {
    if (activePointerId !== null && event.pointerId !== activePointerId) return
    activePointerId = null
    setPressed(false)
    if (event.pointerType === 'touch') isHovered = false
    if (isHovered) open(1)
    else close()
  }
  on('pointerup', release)
  on('pointercancel', release)

  // A long press is the hold itself here, so it opens no menu. A right click keeps its own.
  on('contextmenu', (event) => {
    if (activePointerId !== null) event.preventDefault()
  })

  on('pointerleave', (event) => {
    if (event.pointerType === 'touch') return
    isHovered = false
    setPressed(false)
    lastPointerTime = 0
    close()
  })

  on('keydown', (event) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      isKeyboardOpen = !isKeyboardOpen
      updateMetrics()
      targetX = rect.width * 0.5
      targetY = rect.height * KEYBOARD_Y
      if (currOpacity < CLOSED) {
        currX = targetX
        currY = targetY
      }
      if (isKeyboardOpen) open(KEYBOARD_SCALE)
      else close()
    } else if (event.key === 'Escape' && isKeyboardOpen) {
      isKeyboardOpen = false
      close()
    }
  })

  // focusout rather than its non-bubbling twin, whose name Tailwind would take for a utility and
  // add to the head's stylesheet. The card holds nothing focusable, so the two fire alike.
  on('focusout', () => {
    if (!isKeyboardOpen) return
    isKeyboardOpen = false
    if (!isHovered) close()
  })

  const resize = new ResizeObserver(() => {
    updateMetrics()
    if (isPressed) targetScale = expandedScale()
    applyStyles()
  })
  resize.observe(card)
  applyStyles()

  return () => {
    controller.abort()
    setPressed(false)
    resize.disconnect()
    if (rafId) cancelAnimationFrame(rafId)
    rafId = 0
  }
}
