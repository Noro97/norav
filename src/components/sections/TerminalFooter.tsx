import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { TerminalFooterContent, TerminalFooterSettings } from '@norav/content-schema'
import { useTerminal } from '@/hooks/useTerminal'
import { ScrambleText } from '@/components/ui/effects/ScrambleText'
import { TERMINAL_ID } from '@/store/useAppStore'
import { powerOn } from './terminal-power-on'
import './terminal.css'

interface TerminalFooterProps extends BlockComponentProps {
  /** Called once the window has closed: Escape, the red light, or a click on the scrim. */
  onClose: () => void
}

/**
 * The footer's button that opened the window, which focus goes back to as it closes. The dialog
 * returns focus to whatever had it when it opened, which in Safari, where a click doesn't focus
 * a button, is the page. Found here rather than handed down, so the footer, on every page's
 * first load, carries none of it.
 */
const opener = () => document.querySelector<HTMLElement>('footer button[aria-haspopup="dialog"]')

/**
 * The terminal, opened from the footer as a window in the middle of the screen (owner,
 * 2026-12-17). A native modal `<dialog>`: the browser keeps the keyboard inside it, closes it on
 * Escape, makes the page behind it inert and gives focus back to the button that opened it, so
 * none of that is ours to get wrong. The input takes the keyboard as it opens, because the
 * reader just asked to type, and draws no focus ring: its caret is the sign that it has focus.
 */
export function TerminalFooter({ blockId, onClose }: TerminalFooterProps) {
  const block = useBlock<TerminalFooterContent, TerminalFooterSettings>('terminal_footer', blockId)
  const { t } = useTranslation(['terminal', 'common'])
  const dialogRef = useRef<HTMLDialogElement>(null)
  const outputRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const { lines, input, setInput, handleKeyDown } = useTerminal()
  // Where the last press began: a selection dragged out of the window and let go over the scrim is not a click on it.
  const pressedScrim = useRef(false)
  const openedFrom = useRef<HTMLElement | null>(null)

  // Before its first paint, or the window would flash open and then collapse to the line it
  // powers on from. It waits for its block when the content arrives after it.
  const hasBlock = block !== null
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!hasBlock || !dialog) return
    // A browser without modal dialogs still shows it, as a plain dialog.
    openedFrom.current ??= opener()
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (screenRef.current) powerOn(screenRef.current, still ? 'gentle' : 'full')
    inputRef.current?.focus({ preventScroll: true })
  }, [hasBlock])

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight
  }, [lines])

  if (!block) return null
  const { content, settings } = block
  const commands = lines.filter((line) => line.type === 'input').length

  // The scrim is the dialog's own box around the window: a press and a release on it, not on the window, close.
  const closeOnScrim = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (pressedScrim.current && event.target === event.currentTarget) dialogRef.current?.close()
  }

  return (
    <dialog
      ref={dialogRef}
      id={TERMINAL_ID}
      aria-label={content.title}
      onClose={() => {
        openedFrom.current?.focus({ preventScroll: true })
        onClose()
      }}
      onPointerDown={(event) => {
        pressedScrim.current = event.target === event.currentTarget
      }}
      onClick={closeOnScrim}
      className="terminal-dialog"
    >
      <div ref={screenRef} className="terminal-window">
        {/* A desktop window's three lights. Only the red one does anything: it closes. */}
        <div className="terminal-bar">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={t('terminal:window.close')}
            className="terminal-light terminal-light-close"
          >
            <svg viewBox="0 0 8 8" aria-hidden="true">
              <path d="M1.5 1.5l5 5M6.5 1.5l-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </button>
          <span aria-hidden="true" className="terminal-light terminal-light-wait" />
          <span aria-hidden="true" className="terminal-light terminal-light-grow" />
          <p aria-hidden="true" className="terminal-title">
            {content.titleBar}
          </p>
        </div>

        {/* A click anywhere on the screen puts the caret back in the prompt, as in a real terminal. */}
        <div ref={outputRef} onClick={() => inputRef.current?.focus({ preventScroll: true })} className="terminal-screen">
          {content.subtitle && <p className="mb-2 text-tertiary-muted">{content.subtitle}</p>}
          {lines.map((line, i) =>
            line.type === 'input' ? (
              <div key={i} className="flex gap-2">
                <span className="shrink-0 text-primary-500">{content.prompt}</span>
                <span className="break-all text-tertiary-ink">{line.content}</span>
              </div>
            ) : (
              // Wraps rather than scrolling sideways: at 375px a long line of command output
              // used to push the box wider than the screen.
              <div key={i} className="whitespace-pre-wrap break-words text-tertiary-muted">
                {settings.outputTextEffect === 'none' ? line.content : <ScrambleText text={line.content} variant={settings.outputTextEffect} />}
              </div>
            ),
          )}

          <div className="flex items-center gap-2">
            <span className="shrink-0 text-primary-500">{content.prompt}</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              aria-label={content.title}
              className="terminal-input"
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              enterKeyHint="send"
              placeholder={content.placeholder}
            />
          </div>
        </div>

        <div className="terminal-status">
          <span>
            {commands} {t('common:labels.commands')}
          </span>
          <span>zsh</span>
        </div>
      </div>
    </dialog>
  )
}
