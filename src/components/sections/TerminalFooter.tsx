import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { TerminalFooterContent, TerminalFooterSettings } from '@norav/content-schema'
import { useTerminal } from '@/hooks/useTerminal'
import { ScrambleText } from '@/components/ui/effects/ScrambleText'
import { powerOn } from './terminal-power-on'

/**
 * The terminal, opened from the footer. It takes the keyboard as it opens,
 * because the reader just asked to type.
 */
export function TerminalFooter({ blockId }: BlockComponentProps) {
  const block = useBlock<TerminalFooterContent, TerminalFooterSettings>('terminal_footer', blockId)
  const { t } = useTranslation(['terminal', 'common'])
  const outputRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const { lines, input, setInput, handleKeyDown } = useTerminal()

  // Before its first paint, or the screen would flash open and then collapse
  // to the line it powers on from. It only ever renders in the browser, and
  // waits for its block when the content arrives after it.
  const hasBlock = block !== null
  useLayoutEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (hasBlock && screenRef.current) powerOn(screenRef.current, still ? 'gentle' : 'full')
  }, [hasBlock])

  // After the frame it first paints in, so there is a box to scroll to.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      sectionRef.current?.scrollIntoView({ block: 'end', behavior: still ? 'auto' : 'smooth' })
      inputRef.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight
  }, [lines])

  if (!block) return null
  const { content, settings } = block

  // Comp B's terminal: a raised panel, the title in secondary ink, the prompt and caret in coral.
  return (
    <section ref={sectionRef} aria-label={content.title} className="relative">
      {content.subtitle && <p className="mb-4 font-mono text-body-small text-tertiary-muted">{content.subtitle}</p>}

      <div ref={screenRef} className="overflow-hidden rounded-lg bg-tertiary-raised">
        <p className="border-b border-tertiary-ink/[0.06] px-5 py-3.5 font-mono text-caption text-tertiary-muted" aria-hidden="true">
          {content.titleBar}
        </p>

        <div ref={outputRef} className="h-[22rem] overflow-y-auto p-5">
          {lines.map((line, i) => (
            <div key={i} className="font-mono text-body-small leading-relaxed">
              {line.type === 'input' ? (
                <div className="flex gap-2">
                  <span className="shrink-0 text-primary-500">{content.prompt}</span>
                  <span className="break-all text-tertiary-ink">{line.content}</span>
                </div>
              ) : (
                // Wraps rather than scrolling sideways: at 375px a long line of
                // command output used to push the box wider than the screen.
                <div className="whitespace-pre-wrap break-words text-tertiary-muted">
                  {settings.outputTextEffect === 'none' ? (
                    line.content
                  ) : (
                    <ScrambleText text={line.content} variant={settings.outputTextEffect} />
                  )}
                </div>
              )}
            </div>
          ))}

          <div className="mt-1 flex items-center gap-2 font-mono text-body-small">
            <span className="shrink-0 text-primary-500">{content.prompt}</span>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              aria-label={content.title}
              className="min-w-0 flex-1 bg-transparent font-mono text-body-small text-tertiary-ink caret-primary-500 placeholder:text-tertiary-ink/55"
              spellCheck={false}
              autoComplete="off"
              placeholder={content.placeholder}
            />
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-tertiary-ink/[0.06] px-5 py-2.5">
          <span className="font-mono text-caption text-tertiary-muted">
            {lines.filter((l) => l.type === 'input').length} {t('common:labels.commands')}
          </span>
          <span className="font-mono text-caption text-tertiary-muted">zsh</span>
        </div>
      </div>
    </section>
  )
}
