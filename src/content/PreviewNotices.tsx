import { useLocation } from 'react-router'
import type { Snapshot } from '@norav/content-schema'
import type { PreviewRefusal } from './ContentProvider'
import { readPath } from './routing'

/**
 * What a preview says about itself: that it isn't the live site, and what on
 * this page the live site wouldn't show. Loaded only when a preview is open,
 * so a reader's first page carries none of it.
 */

/** A hidden section is drawn, faded and outlined. Its wrapper is `display: contents`, so the outline goes on what it holds. */
const HIDDEN_SECTIONS = `[data-preview='hidden'] > * {
  outline: 2px dashed color-mix(in srgb, var(--color-warning) 70%, transparent);
  outline-offset: -2px;
  opacity: 0.6;
}`

const PANEL = {
  position: 'fixed',
  insetInlineStart: '50%',
  insetBlockEnd: '16px',
  transform: 'translateX(-50%)',
  zIndex: 9999,
  // Placed from the middle, a box shrinks to the half of the screen right of it.
  width: 'max-content',
  maxWidth: 'min(92vw, 560px)',
  backdropFilter: 'blur(8px)',
  font: '500 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace',
  letterSpacing: '0.06em',
} as const

/** What this page holds that the live site wouldn't show, in a few words each. */
function flagsFor(snapshot: Snapshot, slug: string): string[] {
  const flags: string[] = []
  const page = snapshot.pages.find((candidate) => candidate.slug === slug)
  if (page?.preview === 'draft') flags.push('THIS PAGE IS A DRAFT')
  const hidden = page?.blocks.filter((block) => block.preview === 'hidden').length ?? 0
  if (hidden > 0) flags.push(`${hidden} HIDDEN ${hidden === 1 ? 'SECTION' : 'SECTIONS'}, OUTLINED`)

  const posts = snapshot.collections.posts ?? []
  const [section, name] = slug.split('/')
  const post = section === 'writing' && name ? posts.find((entry) => entry.slug === name) : undefined
  if (post?.preview) flags.push(post.preview === 'scheduled' ? 'THIS POST IS SCHEDULED' : 'THIS POST IS A DRAFT')
  if (!post) {
    const unpublished = posts.filter((entry) => entry.preview).length
    if (unpublished > 0 && page?.blocks.some((block) => block.type === 'writing')) {
      flags.push(`${unpublished} UNPUBLISHED ${unpublished === 1 ? 'POST' : 'POSTS'} LISTED`)
    }
  }
  return flags
}

/** The hidden sections' look on its own, for the preview beside the CMS's editor, which shows no badge. */
export function HiddenSections() {
  return <style>{HIDDEN_SECTIONS}</style>
}

function PreviewBadge({ snapshot }: { snapshot: Snapshot }) {
  const { slug } = readPath(useLocation().pathname)
  const flags = flagsFor(snapshot, slug)
  return (
    <>
      <style>{HIDDEN_SECTIONS}</style>
      <div
        role="status"
        style={{
          ...PANEL,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '4px 10px',
          padding: '7px 14px',
          borderRadius: flags.length > 0 ? '14px' : '999px',
          border: '1px solid color-mix(in srgb, var(--color-warning) 45%, transparent)',
          background: 'color-mix(in srgb, var(--color-background) 88%, transparent)',
          color: 'var(--color-warning)',
        }}
      >
        <span>DRAFT PREVIEW — NOT PUBLISHED</span>
        {flags.map((flag) => (
          <span key={flag} style={{ color: 'var(--color-foreground)' }}>
            · {flag}
          </span>
        ))}
        <a
          href={window.location.pathname}
          style={{
            color: 'inherit',
            opacity: 0.7,
            textDecoration: 'underline',
          }}
        >
          exit
        </a>
      </div>
    </>
  )
}

/**
 * The CMS refused to render the draft, and said why.
 *
 * Without this the site falls back to published content and the person who
 * pressed Preview is left looking at the live site, or at a 404 for a page
 * that is not published yet, with nothing to connect it to the empty field
 * that caused it.
 */
function PreviewRefused({ refusal }: { refusal: PreviewRefusal }) {
  return (
    <div
      role="alert"
      style={{
        ...PANEL,
        padding: '12px 16px',
        borderRadius: '12px',
        border: '1px solid color-mix(in srgb, var(--color-danger) 45%, transparent)',
        background: 'color-mix(in srgb, var(--color-background) 92%, transparent)',
        color: 'var(--color-danger)',
        letterSpacing: undefined,
      }}
    >
      <strong style={{ letterSpacing: '0.06em' }}>PREVIEW REFUSED</strong>
      <div style={{ marginTop: 6, color: 'var(--color-muted-foreground)' }}>{refusal.message}</div>
      {refusal.fields.slice(0, 4).map((field, index) => (
        <div key={index} style={{ marginTop: 4, color: 'var(--color-muted-foreground)' }}>
          /{field.page} · {field.block} · {field.locale} · {field.path} — {field.message}
        </div>
      ))}
      <div style={{ marginTop: 8, color: 'var(--color-muted-foreground)' }}>
        You are looking at published content instead.
      </div>
    </div>
  )
}

/**
 * Says out loud that this is not the live site.
 *
 * A draft rendered by the real site is indistinguishable from the real thing,
 * which is the point of a preview and also its one hazard: a screenshot of one,
 * or a forwarded link, otherwise reads as what visitors see.
 */
export interface PreviewNoticesProps {
  snapshot: Snapshot
  preview: boolean
  refusal: PreviewRefusal | null
}

export default function PreviewNotices({ snapshot, preview, refusal }: PreviewNoticesProps) {
  return (
    <>
      {preview && <PreviewBadge snapshot={snapshot} />}
      {refusal && <PreviewRefused refusal={refusal} />}
    </>
  )
}
