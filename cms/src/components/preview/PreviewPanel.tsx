'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isPreviewMessage, PREVIEW_CHANNEL, type AdminMessageBody, type Locale, type SectionPatch, type SiteMessage } from '@norav/content-schema'
import { framedUrl } from '@/lib/preview-url'
import { useAdmin } from '../shell/admin-context'
import { openPreview } from '../ui/feedback'
import { CloseIcon, DesktopIcon, ExternalIcon, PhoneIcon, TabletIcon } from '../ui/icons'
import { DEVICE_WIDTHS, usePreviewSettings, type Device } from './preview-settings'
import { usePreviewKey, type PreviewAsk } from './use-preview-key'

/**
 * The site beside the form, as it renders the draft: framed at a phone's,
 * a tablet's or a desktop's width and scaled to fit, in either language.
 * It talks to the framed site by message (`preview-protocol.ts`): the form's
 * values as they are typed, each save, the section open in the form; and back,
 * the section clicked in the preview.
 */
export interface PreviewPanelProps {
  ask: PreviewAsk
  /** The page editor: a click in the preview opens the section. */
  editable?: boolean
  selected?: string | null
  /** The open section's form values in a language, or null when it has nothing unsaved there. */
  patchFor?: (locale: Locale) => SectionPatch | null
  /** Changes whenever a save lands: the frame reads the draft again. */
  saved: unknown
  /** The form's language: the preview follows it when it changes. */
  locale?: Locale
  onPick?: (id: string, page: string) => void
  onClose: () => void
}

interface Refusal {
  message: string
  fields: { path: string; message: string }[]
}

/** How long the frame may take to say it is ready before the panel offers to try again: a cold dev server takes a while. */
const OPEN_TIMEOUT = 20_000

const LANGUAGE_NAMES: Record<string, string> = { en: 'English', ru: 'Russian' }

const DEVICES: { device: Device; label: string; Icon: typeof PhoneIcon }[] = [
  { device: 'phone', label: 'Phone', Icon: PhoneIcon },
  { device: 'tablet', label: 'Tablet', Icon: TabletIcon },
  { device: 'desktop', label: 'Desktop', Icon: DesktopIcon },
]

function useStageSize() {
  const stage = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const element = stage.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return { stage, size }
}

export function PreviewPanel({ ask, editable = false, selected: open = null, patchFor, saved, locale: formLocale, onPick, onClose }: PreviewPanelProps) {
  const { definitions, locales, sourceLocale } = useAdmin()
  const [settings, update] = usePreviewSettings()
  const [attempt, setAttempt] = useState(0)
  const [tabError, setTabError] = useState<string | null>(null)
  const { key, error } = usePreviewKey(ask, attempt)
  // The section open in the form, or for a collection the one that lists its rows.
  const selected = open ?? key?.focus ?? null

  // The form's language leads; the panel's own switch can look at the other one meanwhile.
  const [locale, setLocale] = useState<Locale>(formLocale ?? sourceLocale)
  const [followed, setFollowed] = useState(formLocale)
  if (formLocale !== followed) {
    setFollowed(formLocale)
    if (formLocale) setLocale(formLocale)
  }

  // The frame keeps the key it was opened with: a renewed one goes in by message, not by reloading the page.
  // Try again opens it afresh.
  const target = key ? `${key.site}${key.path}|${locale}|${key.attempt}` : null
  const [opened, setOpened] = useState<{ target: string; token: string } | null>(null)
  const [shown, setShown] = useState(false)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  if (key && target !== opened?.target) {
    setOpened({ target: target!, token: key.token })
    setShown(false)
    setRefusal(null)
  }
  const src = key && opened ? framedUrl(key.site, key.path, locale, sourceLocale, opened.token) : null

  const frame = useRef<HTMLIFrameElement>(null)
  const site = key?.site
  const send = useCallback(
    (body: AdminMessageBody) => {
      if (site) frame.current?.contentWindow?.postMessage({ channel: PREVIEW_CHANNEL, ...body }, site)
    },
    [site],
  )

  const { stage, size } = useStageSize()
  const width = DEVICE_WIDTHS[settings.device]
  const scale = size.width > 0 ? Math.min(1, size.width / width) : 1

  const labels = useMemo(() => Object.fromEntries(definitions.map((definition) => [definition.type, definition.label])), [definitions])
  const latest = useRef({ labels, editable, selected, onPick, scale })
  useEffect(() => {
    latest.current = { labels, editable, selected, onPick, scale }
  }, [labels, editable, selected, onPick, scale])

  useEffect(() => {
    if (!site) return
    function onMessage(event: MessageEvent) {
      if (event.origin !== site || event.source !== frame.current?.contentWindow || !isPreviewMessage(event.data)) return
      const message = event.data as SiteMessage
      const now = latest.current
      if (message.type === 'ready') {
        send({ type: 'hello', labels: now.labels, editable: now.editable, selected: now.selected, scale: now.scale })
      } else if (message.type === 'shown') {
        setShown(true)
        setRefusal(null)
      } else if (message.type === 'pick') {
        if (now.editable) now.onPick?.(message.id, message.page)
      } else if (message.type === 'refused') {
        setRefusal({ message: message.message, fields: message.fields })
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [site, send])

  // A key the server had to replace: the frame reads the draft again with it.
  const sentToken = useRef<string | null>(null)
  useEffect(() => {
    sentToken.current = opened?.token ?? null
  }, [opened])
  useEffect(() => {
    if (!key || !sentToken.current || key.token === sentToken.current) return
    sentToken.current = key.token
    send({ type: 'refresh', token: key.token })
  }, [key, send])

  // Before the patch: the frame keeps the typed text up until the save is read back.
  const lastSaved = useRef(saved)
  useEffect(() => {
    if (saved === lastSaved.current) return
    lastSaved.current = saved
    send({ type: 'refresh' })
  }, [saved, send])

  const patch = useMemo(() => patchFor?.(locale) ?? null, [patchFor, locale])
  useEffect(() => {
    if (shown) send({ type: 'patch', patch })
  }, [patch, shown, send])

  useEffect(() => {
    if (shown) send({ type: 'select', id: selected })
  }, [selected, shown, send])

  useEffect(() => {
    if (shown) send({ type: 'scale', scale })
  }, [scale, shown, send])
  // A frame that never answers: blocked from framing, the site down, or its code failed to load.
  const [stalled, setStalled] = useState<string | null>(null)
  useEffect(() => {
    if (!src || shown) return
    const timer = window.setTimeout(() => setStalled(src), OPEN_TIMEOUT)
    return () => window.clearTimeout(timer)
  }, [src, shown])
  const failure = error ?? (stalled === src && !shown ? 'The site did not answer. It may be down, or not allow the CMS to show it.' : null)

  const status = failure ? 'error' : refusal ? 'refused' : shown ? 'live' : 'loading'
  const statusText = { error: 'Not open', refused: 'Draft not drawn', live: 'Live draft', loading: 'Opening…' }[status]
  const address = key ? `${locale === sourceLocale ? '' : `/${locale}`}${key.path || '/'}` : ''

  return (
    <div className="preview-panel">
      <div className="preview-toolbar">
        <div className="segmented" role="group" aria-label="Width">
          {DEVICES.map(({ device, label, Icon }) => (
            <button
              key={device}
              type="button"
              aria-pressed={settings.device === device}
              aria-label={`${label}, ${DEVICE_WIDTHS[device]} pixels`}
              title={`${label}, ${DEVICE_WIDTHS[device]} px`}
              onClick={() => update({ device })}
            >
              <Icon size={15} />
            </button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="Language">
          {locales.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={locale === code}
              aria-label={LANGUAGE_NAMES[code] ?? code.toUpperCase()}
              onClick={() => setLocale(code)}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
        <span className="preview-status" data-status={status} role="status">
          <span className={status === 'live' ? 'dot' : status === 'loading' ? 'dot dot-off' : 'dot dot-warn'} aria-hidden="true" />
          <span className="preview-status-text">{statusText}</span>
        </span>
        <span className="flex-1" />
        <button
          type="button"
          className="icon-btn"
          aria-label="Open the whole draft in a new tab"
          title="Open the whole draft in a new tab"
          disabled={!key}
          onClick={async () => setTabError(await openPreview(key?.scope, locale))}
        >
          <ExternalIcon />
        </button>
        <button type="button" className="icon-btn" aria-label="Close the preview" title="Close the preview" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>

      {tabError && (
        <div className="preview-refusal" role="alert">
          {tabError}
        </div>
      )}
      {refusal && (
        <div className="preview-refusal" role="alert">
          <strong>The preview can’t draw this draft yet.</strong> It shows the last one that worked. {refusal.message}
          {refusal.fields.slice(0, 2).map((field, index) => (
            <span key={index} className="preview-refusal-field">
              {field.path}: {field.message}
            </span>
          ))}
        </div>
      )}

      <div ref={stage} className="preview-stage">
        {src && size.width > 0 && (
          <div className="preview-device" style={{ width: width * scale, height: size.height }}>
            <iframe
              ref={frame}
              key={src}
              src={src}
              title={`Preview of ${address}`}
              className="preview-frame"
              // No top navigation: a framed page can't move the admin away.
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              style={{ width, height: size.height / scale, transform: `scale(${scale})` }}
            />
          </div>
        )}
        {status !== 'live' && status !== 'refused' && (
          <div className="preview-veil">
            {failure ? (
              <>
                <p>{failure}</p>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setAttempt((count) => count + 1)}>
                  Try again
                </button>
              </>
            ) : (
              <p className="preview-veil-pulse">Drawing the draft…</p>
            )}
          </div>
        )}
      </div>
      <p className="preview-caption">
        <span className="mono">{address}</span>
        <span className="mono">
          {width} px{scale < 1 ? ` · ${Math.round(scale * 100)}%` : ''}
        </span>
      </p>
    </div>
  )
}
