'use client'

import { useCallback, useSyncExternalStore } from 'react'

/**
 * How the preview beside the editor was left: open or not, how wide, and at
 * which device's width. Kept on this device, the same for every screen, so
 * the panel comes back as it was after a reload or on the next screen.
 *
 * On a screen too narrow for two columns the panel covers the form, so it
 * starts closed there whatever was remembered, and opening it there isn't
 * remembered either.
 */
export type Device = 'phone' | 'tablet' | 'desktop'

export const DEVICE_WIDTHS: Record<Device, number> = { phone: 375, tablet: 768, desktop: 1440 }

export interface PreviewSettings {
  open: boolean
  width: number
  device: Device
}

const KEY = 'norav-cms:preview'
export const PANEL_MIN = 340
export const PANEL_DEFAULT = 560
/** Below this the panel covers the form instead of sitting beside it (frame.css says the same). */
export const SIDE_BY_SIDE = '(min-width: 1100px)'

const DEFAULTS: PreviewSettings = { open: false, width: PANEL_DEFAULT, device: 'desktop' }

function isDevice(value: unknown): value is Device {
  return value === 'phone' || value === 'tablet' || value === 'desktop'
}

/** What was stored, each part checked: an old or hand-edited value falls back to the default. */
export function parseSettings(raw: string | null): PreviewSettings {
  try {
    const stored = JSON.parse(raw ?? '{}') as Partial<PreviewSettings>
    return {
      open: typeof stored.open === 'boolean' ? stored.open : DEFAULTS.open,
      width: typeof stored.width === 'number' && Number.isFinite(stored.width) ? Math.max(PANEL_MIN, Math.round(stored.width)) : DEFAULTS.width,
      device: isDevice(stored.device) ? stored.device : DEFAULTS.device,
    }
  } catch {
    return DEFAULTS
  }
}

const listeners = new Set<() => void>()
let current: PreviewSettings | null = null
let openHere: boolean | null = null

function sideBySide(): boolean {
  return typeof window.matchMedia !== 'function' || window.matchMedia(SIDE_BY_SIDE).matches
}

function read(): PreviewSettings {
  if (!current) {
    let raw: string | null = null
    try {
      raw = window.localStorage.getItem(KEY)
    } catch {
      // Storage refused (private mode, a policy): the defaults, for this visit.
    }
    current = parseSettings(raw)
    openHere = current.open && sideBySide()
  }
  return { ...current, open: openHere ?? false }
}

let snapshot: PreviewSettings = DEFAULTS
function getSnapshot(): PreviewSettings {
  const next = read()
  if (next.open !== snapshot.open || next.width !== snapshot.width || next.device !== snapshot.device) snapshot = next
  return snapshot
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function write(change: Partial<PreviewSettings>) {
  read()
  const remembered = { ...current!, ...change }
  if ('open' in change) {
    openHere = Boolean(change.open)
    // Opened over the form on a narrow screen: for now, not for the next visit.
    if (!sideBySide()) remembered.open = current!.open
  }
  current = remembered
  try {
    window.localStorage.setItem(KEY, JSON.stringify(remembered))
  } catch {
    // Kept for this visit only.
  }
  for (const listener of listeners) listener()
}

/** The id of the bar's Preview button, where focus goes when the panel closes from inside. */
export const PREVIEW_TOGGLE_ID = 'preview-toggle'

/** The bar's button, P and the palette all flip the same switch. */
export function togglePreview(): void {
  if (getSnapshot().open) closePreview({ refocus: true })
  else write({ open: true })
}

/** `refocus`: focus inside the panel moves to the Preview button, so it isn't lost with the panel. */
export function closePreview({ refocus = false } = {}): void {
  const inside = refocus && document.activeElement?.closest('.preview-panel')
  write({ open: false })
  if (inside) requestAnimationFrame(() => document.getElementById(PREVIEW_TOGGLE_ID)?.focus())
}

export function usePreviewSettings(): [PreviewSettings, (change: Partial<PreviewSettings>) => void] {
  const settings = useSyncExternalStore(subscribe, getSnapshot, () => DEFAULTS)
  const update = useCallback((change: Partial<PreviewSettings>) => write(change), [])
  return [settings, update]
}
