'use client'

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { isLinkTarget, LINK_TARGET_MESSAGE } from '@norav/content-schema'
import { elementToRichText, richTextToFragment } from './rich-text-dom'
import { LinkTargetPicker } from './LinkTargetPicker'

/**
 * Inline rich text: bold, italic, links and line breaks, in a box that looks
 * like the other inputs. The box is the browser's own editable element, read
 * back through `elementToRichText` on every change, so only the allowed subset
 * is ever stored. A paste arrives as plain text, and Enter breaks the line
 * rather than starting a paragraph, since the field is inline.
 *
 * ⌘B and ⌘I are the browser's; ⌘K opens the link editor.
 */

type Mark = 'bold' | 'italic'

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** The link the caret or selection sits in, if any. */
function linkAround(node: Node | null, box: HTMLElement): HTMLAnchorElement | null {
  let current: Node | null = node
  while (current && current !== box) {
    if (current instanceof HTMLAnchorElement) return current
    current = current.parentNode
  }
  return null
}

function marksAt(box: HTMLElement): Record<Mark, boolean> {
  const selection = typeof window === 'undefined' ? null : window.getSelection()
  const node = selection?.anchorNode ?? null
  const found = { bold: false, italic: false }
  if (!node || !box.contains(node)) return found
  let current: Node | null = node
  while (current && current !== box) {
    if (current instanceof HTMLElement) {
      if (current.tagName === 'STRONG' || current.tagName === 'B') found.bold = true
      if (current.tagName === 'EM' || current.tagName === 'I') found.italic = true
    }
    current = current.parentNode
  }
  return found
}

export function RichTextField({
  id,
  value,
  disabled,
  invalid,
  describedBy,
  labelledBy,
  required,
  placeholder,
  onChange,
}: {
  id: string
  value: string
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
  /** A label can't name an editable box by `for`, so the box points at it. */
  labelledBy?: string
  required?: boolean
  placeholder?: string
  onChange: (next: string) => void
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  /** The last text this box handed up, so its own change isn't drawn back over the caret. */
  const emitted = useRef<string | null>(null)
  const saved = useRef<Range | null>(null)
  const [marks, setMarks] = useState<Record<Mark, boolean>>({ bold: false, italic: false })
  const [linking, setLinking] = useState<{ href: string; editing: boolean } | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const popover = useRef<HTMLDivElement>(null)
  const linkOpen = linking !== null

  // The link editor takes focus when it opens, so a keyboard is already in it.
  useEffect(() => {
    if (linkOpen) popover.current?.querySelector<HTMLElement>('select, input')?.focus()
  }, [linkOpen])

  // Text from outside (another language, a reload, an earlier version) replaces the box's.
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box || value === emitted.current) return
    box.replaceChildren(richTextToFragment(value, document))
    emitted.current = value
  }, [value])

  useEffect(() => {
    const update = () => {
      const box = boxRef.current
      if (!box || document.activeElement !== box) return
      setMarks(marksAt(box))
      setHint(null)
    }
    document.addEventListener('selectionchange', update)
    return () => document.removeEventListener('selectionchange', update)
  }, [])

  const read = () => {
    const box = boxRef.current
    if (!box) return
    const next = elementToRichText(box)
    emitted.current = next
    if (next !== value) onChange(next)
  }

  const run = (command: string, argument?: string) => {
    boxRef.current?.focus()
    // execCommand is old, and still the only way to change an editable
    // selection that keeps the browser's own undo history.
    document.execCommand(command, false, argument)
    read()
    if (boxRef.current) setMarks(marksAt(boxRef.current))
  }

  const openLink = () => {
    const box = boxRef.current
    const selection = window.getSelection()
    if (!box || !selection || selection.rangeCount === 0 || !box.contains(selection.anchorNode)) {
      setHint('Put the caret in the text first.')
      return
    }
    const around = linkAround(selection.anchorNode, box)
    if (selection.isCollapsed && !around) {
      setHint('Select the words to link first.')
      return
    }
    setHint(null)
    if (around && selection.isCollapsed) {
      const range = document.createRange()
      range.selectNodeContents(around)
      selection.removeAllRanges()
      selection.addRange(range)
    }
    saved.current = selection.getRangeAt(0).cloneRange()
    setLinking({ href: around?.getAttribute('href') ?? '', editing: Boolean(around) })
  }

  const restore = () => {
    const range = saved.current
    const selection = window.getSelection()
    boxRef.current?.focus()
    if (range && selection) {
      selection.removeAllRanges()
      selection.addRange(range)
    }
  }

  const applyLink = (href: string) => {
    restore()
    run('createLink', href)
    setLinking(null)
  }

  const removeLink = () => {
    restore()
    run('unlink')
    setLinking(null)
  }

  const cancelLink = () => {
    setLinking(null)
    restore()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const mod = isMac() ? event.metaKey : event.ctrlKey
    if (event.key === 'Enter') {
      event.preventDefault()
      run('insertLineBreak')
      return
    }
    if (mod && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      openLink()
    }
  }

  const linkProblem = linking && linking.href !== '' && !isLinkTarget(linking.href) ? LINK_TARGET_MESSAGE : null

  return (
    <div className="rich-text" data-disabled={disabled || undefined}>
      <div className="rich-toolbar" role="toolbar" aria-label="Formatting" aria-controls={id}>
        <button
          type="button"
          className="rich-tool"
          aria-pressed={marks.bold}
          disabled={disabled}
          title={`Bold (${isMac() ? '⌘' : 'Ctrl+'}B)`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run('bold')}
        >
          <strong aria-hidden="true">B</strong>
          <span className="sr-only">Bold</span>
        </button>
        <button
          type="button"
          className="rich-tool"
          aria-pressed={marks.italic}
          disabled={disabled}
          title={`Italic (${isMac() ? '⌘' : 'Ctrl+'}I)`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run('italic')}
        >
          <em aria-hidden="true">I</em>
          <span className="sr-only">Italic</span>
        </button>
        <button
          type="button"
          className="rich-tool rich-tool-wide"
          disabled={disabled}
          aria-expanded={linking !== null}
          title={`Link (${isMac() ? '⌘' : 'Ctrl+'}K)`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={openLink}
        >
          Link
        </button>
        {hint && (
          <span className="field-help" role="status">
            {hint}
          </span>
        )}
      </div>

      <div
        ref={boxRef}
        id={id}
        className="input rich-box"
        role="textbox"
        aria-multiline="true"
        aria-labelledby={labelledBy}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-required={required || undefined}
        aria-disabled={disabled || undefined}
        aria-placeholder={placeholder}
        data-placeholder={placeholder}
        data-empty={value === '' || undefined}
        contentEditable={!disabled}
        suppressContentEditableWarning
        tabIndex={disabled ? -1 : 0}
        onInput={read}
        onBlur={read}
        onKeyDown={onKeyDown}
        onPaste={(event) => {
          event.preventDefault()
          const text = event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n')
          document.execCommand('insertText', false, text)
          read()
        }}
        onDrop={(event) => event.preventDefault()}
      />

      {linking && (
        <div
          ref={popover}
          className="rich-link"
          role="group"
          aria-label={linking.editing ? 'Edit the link' : 'Add a link'}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              cancelLink()
            } else if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
              event.preventDefault()
              if (linking.href && !linkProblem) applyLink(linking.href)
            }
          }}
        >
          <LinkTargetPicker
            id={`${id}-link`}
            label="Goes to"
            value={linking.href}
            invalid={Boolean(linkProblem)}
            onChange={(href) => setLinking({ ...linking, href })}
          />
          {linkProblem && <p className="field-error">{linkProblem}</p>}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!linking.href || Boolean(linkProblem)}
              onClick={() => applyLink(linking.href)}
            >
              {linking.editing ? 'Update link' : 'Add link'}
            </button>
            {linking.editing && (
              <button type="button" className="btn btn-outline btn-sm" onClick={removeLink}>
                Remove link
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={cancelLink}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
