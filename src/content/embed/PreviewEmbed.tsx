import { startTransition, useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { Locale, Snapshot } from '@norav/content-schema'
import {
  applySectionPatch,
  isPreviewMessage,
  PREVIEW_CHANNEL,
  type AdminMessage,
  type SectionPatch,
  type SiteMessageBody,
} from '@norav/content-schema/preview-protocol'
import { cmsOrigin, previewToken } from '../ContentProvider'
import { fetchPreview, type PreviewRefusal } from '../fetch-preview'
import { setCurrentSnapshots } from '../current'
import { applyTheme } from '../theme'
import { readPath } from '../routing'
import PreviewNotices, { HiddenSections } from '../PreviewNotices'
import { SectionOutlines, type BlockPlace } from './SectionOutlines'

/**
 * The site framed beside the CMS's editor. Loaded only when the page was opened
 * with a preview key inside a frame, so a reader's page never fetches it.
 *
 * Until the CMS answers, this is an ordinary preview: the draft, the badge, and
 * the refusal if the key is no good. Once the parent proves to be the CMS (its
 * origin, its window), the badge goes, a click picks a section, the form's
 * values are drawn as they are typed, and each save reads the draft again.
 */
type Hello = Extract<AdminMessage, { type: 'hello' }>

/** How often, and how many times, the frame says it is ready before the CMS has answered. */
const READY_EVERY = 500
const READY_TIMES = 20
/**
 * How long a cleared patch waits for the save behind it. A section stops
 * being unsaved the moment its save lands, a moment before the draft is read
 * back: dropping the patch then would show the old text for that moment.
 */
const CLEAR_GRACE = 400

/** The panel's scale, from a message: anything odd draws the outlines at their own size. */
function fitted(scale: unknown): number {
  return typeof scale === 'number' && scale >= 0.1 && scale <= 1 ? scale : 1
}

export interface PreviewEmbedProps {
  setSnapshots: Dispatch<SetStateAction<Record<Locale, Snapshot>>>
  setPreview: Dispatch<SetStateAction<boolean>>
}

export default function PreviewEmbed({ setSnapshots, setPreview }: PreviewEmbedProps) {
  const cms = cmsOrigin() ?? ''
  const key = useRef(previewToken() ?? '')
  // The address decides the language, and a framed page never leaves its address.
  const locale = useMemo(() => readPath(window.location.pathname).locale, [])
  const [base, setBase] = useState<Snapshot | null>(null)
  const [patch, setPatch] = useState<SectionPatch | null>(null)
  const [hello, setHello] = useState<Hello | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [scale, setScale] = useState(1)
  const [refusal, setRefusal] = useState<PreviewRefusal | null>(null)

  const post = useCallback(
    (message: SiteMessageBody) => window.parent.postMessage({ channel: PREVIEW_CHANNEL, ...message }, cms),
    [cms],
  )

  // Bumped by each save the CMS reports: the draft is read again, and an answer to an older ask is dropped.
  const [asked, setAsked] = useState(0)
  const reading = useRef(false)
  const clearing = useRef<{ timer: number; afterRead: boolean } | null>(null)
  useEffect(() => {
    let current = true
    fetchPreview(cms, locale, key.current).then(
      (draft) => {
        if (!current) return
        reading.current = false
        setRefusal(null)
        setBase(draft)
        if (clearing.current?.afterRead) {
          clearing.current = null
          setPatch(null)
        }
      },
      (error: unknown) => {
        if (!current) return
        reading.current = false
        // The saved values stay drawn over the last draft that was read, until one is read again.
        clearing.current = null
        const refused = (error as { refusal?: PreviewRefusal }).refusal ?? { message: 'The CMS could not be reached.', fields: [] }
        setRefusal(refused)
        post({ type: 'refused', message: refused.message, fields: refused.fields })
      },
    )
    return () => {
      current = false
    }
  }, [asked, cms, locale, post])

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== window.parent || event.origin !== cms || !isPreviewMessage(event.data)) return
      const message = event.data as AdminMessage
      if (message.type === 'hello') {
        setHello(message)
        setSelected(message.selected)
        setScale(fitted(message.scale))
      } else if (message.type === 'scale') {
        setScale(fitted(message.scale))
      } else if (message.type === 'select') {
        setSelected(message.id)
      } else if (message.type === 'patch') {
        if (clearing.current) window.clearTimeout(clearing.current.timer)
        clearing.current = null
        if (message.patch) setPatch(message.patch)
        else if (reading.current) clearing.current = { timer: 0, afterRead: true }
        else clearing.current = { timer: window.setTimeout(() => setPatch(null), CLEAR_GRACE), afterRead: false }
      } else if (message.type === 'refresh') {
        if (message.token) key.current = message.token
        reading.current = true
        if (clearing.current) {
          window.clearTimeout(clearing.current.timer)
          clearing.current = { timer: 0, afterRead: true }
        }
        setAsked((count) => count + 1)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [cms])

  // Addressed to the CMS's origin: a parent from anywhere else never hears it.
  useEffect(() => {
    if (hello) return
    let sent = 0
    post({ type: 'ready' })
    const timer = window.setInterval(() => {
      sent += 1
      if (sent >= READY_TIMES) window.clearInterval(timer)
      else post({ type: 'ready' })
    }, READY_EVERY)
    return () => window.clearInterval(timer)
  }, [hello, post])

  const shown = useMemo(() => (base ? applySectionPatch(base, hello ? patch : null) : null), [base, patch, hello])

  useEffect(() => {
    if (!shown) return
    const draft = { en: shown, ru: shown }
    startTransition(() => {
      setSnapshots(draft)
      setPreview(true)
    })
    setCurrentSnapshots(draft)
  }, [shown, setSnapshots, setPreview])

  // Not on every keystroke: a patch never changes the palette.
  const settings = base?.settings
  useEffect(() => {
    if (settings) applyTheme(settings)
  }, [settings])

  useEffect(() => {
    if (base && hello) post({ type: 'shown' })
  }, [base, hello, post])

  const places = useMemo(() => {
    const map = new Map<string, BlockPlace>()
    for (const page of base?.pages ?? []) for (const block of page.blocks) map.set(block.id, { type: block.type, page: page.slug })
    return map
  }, [base])

  // A link would take the frame off the page being edited, and the CMS would go on talking to the old one.
  // A form in a draft sends nothing: the contact form would reach a real inbox.
  useEffect(() => {
    if (!hello) return
    function onClick(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target : null
      const section = hello?.editable ? target?.closest('[data-block]') : null
      if (!section && !target?.closest('a[href]')) return
      event.preventDefault()
      event.stopPropagation()
      const id = section?.getAttribute('data-block')
      const place = id ? places.get(id) : undefined
      if (id && place) post({ type: 'pick', id, page: place.page })
    }
    function onSubmit(event: SubmitEvent) {
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('click', onClick, true)
    window.addEventListener('submit', onSubmit, true)
    return () => {
      window.removeEventListener('click', onClick, true)
      window.removeEventListener('submit', onSubmit, true)
    }
  }, [hello, places, post])

  if (!hello) return base || refusal ? <PreviewNotices snapshot={base ?? emptyOf(locale)} preview={Boolean(base)} refusal={base ? null : refusal} /> : null
  return (
    <>
      <HiddenSections />
      <SectionOutlines labels={hello.labels} places={places} selected={selected} scale={scale} editable={hello.editable} />
    </>
  )
}

/** A refusal before any draft arrived still needs a snapshot to read its flags from: one with nothing in it. */
function emptyOf(locale: Locale): Snapshot {
  return { version: 0, publishedAt: '', checksum: '', locale, settings: {}, pages: [], collections: {} }
}
