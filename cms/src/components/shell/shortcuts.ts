'use client'

import { useEffect, useRef } from 'react'

export type ShortcutName = 'palette' | 'help' | 'nextSection' | 'previousSection' | 'addSection' | 'preview' | 'publish'

export interface ShortcutHelp {
  keys: string[]
  label: string
}

/** What the "?" dialog lists. ⌘S and Alt+arrows belong to the screens and fields, but they are shortcuts too. */
export function shortcutList(mod: string): ShortcutHelp[] {
  return [
    { keys: [mod, 'K'], label: 'Find a screen, page, section, post, row or file, or run an action' },
    { keys: [mod, 'S'], label: 'Save all' },
    { keys: ['J'], label: 'Next section' },
    { keys: ['K'], label: 'Previous section' },
    { keys: ['A'], label: 'Add a section' },
    { keys: ['P'], label: 'Show or hide the preview beside the form' },
    { keys: ['Shift', 'P'], label: 'Publish' },
    { keys: ['Alt', '↑'], label: 'Move the focused section or row up' },
    { keys: ['Alt', '↓'], label: 'Move the focused section or row down' },
    { keys: ['?'], label: 'Show these shortcuts' },
  ]
}

export function modifierKey(): string {
  if (typeof navigator === 'undefined') return '⌘'
  return /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl'
}

/** Somewhere a letter is text: a field, a select, an editor. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]') !== null
}

const LETTERS: Record<string, ShortcutName> = {
  j: 'nextSection',
  k: 'previousSection',
  a: 'addSection',
  p: 'preview',
}

const SINGLE_KEYS = 'norav-cms:single-keys'

/** Whether the single-key shortcuts are on: they are unless turned off on this device. */
export function readSingleKeys(): boolean {
  try {
    return window.localStorage.getItem(SINGLE_KEYS) !== 'off'
  } catch {
    return true
  }
}

export function writeSingleKeys(on: boolean) {
  try {
    if (on) window.localStorage.removeItem(SINGLE_KEYS)
    else window.localStorage.setItem(SINGLE_KEYS, 'off')
  } catch {
    // A browser that keeps nothing: the choice lasts until the page reloads.
  }
}

/**
 * The shortcut a key press means, or null. ⌘K works anywhere outside a
 * dialog; the single keys only where a letter isn't text, so typing "a" in a
 * title never adds a section, and only while they are on: speech input types
 * letters too (WCAG 2.1.4).
 */
export function shortcutFor(event: KeyboardEvent, singleKeys = true): ShortcutName | null {
  if (event.defaultPrevented || event.isComposing) return null
  const key = event.key.toLowerCase()
  if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && key === 'k') return 'palette'
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return null
  if (!singleKeys || isTyping(event.target)) return null
  if (event.key === '?') return 'help'
  if (event.shiftKey) return key === 'p' ? 'publish' : null
  return LETTERS[key] ?? null
}

/** Listens for the shortcuts while `active`; a dialog on show keeps its keys to itself. */
export function useShortcuts(onShortcut: (name: ShortcutName) => void, active: boolean, singleKeys = true) {
  const handler = useRef(onShortcut)
  useEffect(() => {
    handler.current = onShortcut
  }, [onShortcut])

  useEffect(() => {
    if (!active) return
    function onKeyDown(event: KeyboardEvent) {
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return
      const name = shortcutFor(event, singleKeys)
      if (!name) return
      event.preventDefault()
      handler.current(name)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, singleKeys])
}
