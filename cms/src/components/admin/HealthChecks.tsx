'use client'

import { useEffect, useRef, useState } from 'react'
import type { WorkspaceView } from '@/lib/admin-route'
import type { CheckName, Dashboard } from '@/lib/dashboard'
import type { HealthCheck, HealthItem } from '@/lib/health'
import { useAdmin } from '../shell/admin-context'
import { ChevronRightIcon } from '../ui/icons'

/** The items a check shows before it is asked for the rest. */
const FIRST_SHOWN = 5

interface CheckText {
  name: CheckName
  title: string
  /** Its name in the line of checks that found nothing. */
  clear: string
  /** What it means for a visitor, or what happens if nobody acts. */
  why: string
  /** Visitors meet it, so it opens by itself and carries the warning colour. */
  urgent?: boolean
  /** The screen that has them all. */
  all?: { label: string; view: WorkspaceView }
}

const CHECKS: readonly CheckText[] = [
  { name: 'failures', title: 'Failures since the last publish', clear: 'quiet failures', why: 'Something the CMS tried in the background did not work.', urgent: true, all: { label: 'Open the audit log', view: { kind: 'audit' } } },
  { name: 'links', title: 'Broken links', clear: 'broken links', why: 'These lead to a page, a section or a post that isn’t there.', urgent: true },
  { name: 'alt', title: 'Images without alt text', clear: 'images without alt text', why: 'A screen reader has nothing to say about these.', urgent: true, all: { label: 'Open Media', view: { kind: 'media' } } },
  { name: 'translations', title: 'Translations', clear: 'missing translations', why: 'A missing translation shows the English text.', all: { label: 'Open Translations', view: { kind: 'translations' } } },
  { name: 'listings', title: 'Pages without a search title or description', clear: 'pages without a search title or description', why: 'Search shows the first section’s words instead.' },
  { name: 'shareImages', title: 'Pages without a share image', clear: 'pages without a share image', why: 'The site uses its own card for these, so nothing is broken.' },
  { name: 'hidden', title: 'Sections hidden for over 30 days', clear: 'long-hidden sections', why: 'Show them, or delete what is no longer needed.' },
  { name: 'unused', title: 'Unused files', clear: 'unused files', why: 'Nothing on the site or in the drafts uses these.', all: { label: 'Open unused files', view: { kind: 'media', section: 'unused' } } },
  { name: 'leaving', title: 'Leaving the trash this week', clear: 'files about to leave the trash', why: 'After that they can’t be restored.', all: { label: 'Open the trash', view: { kind: 'trash' } } },
]

const list = new Intl.ListFormat('en-GB', { type: 'conjunction' })

/** What the content needs, worst first. The checks that found nothing share one line. */
export function HealthChecks({ checks }: { checks: Dashboard['health'] }) {
  const unread = CHECKS.filter(({ name }) => !checks[name])
  const clear = CHECKS.filter(({ name }) => checks[name]?.total === 0)
  return (
    <div className="grid gap-4">
      <div className="health">
        {CHECKS.map((text) => {
          const check = checks[text.name]
          return check && check.total > 0 ? <Check key={text.name} text={text} check={check} /> : null
        })}
      </div>
      {unread.length > 0 && (
        <p className="dash-line">
          <span className="dot dot-danger" aria-hidden="true" />
          <span>Could not check for {list.format(unread.map((text) => text.clear))}. Reload to try again.</span>
        </p>
      )}
      {clear.length > 0 && (
        <p className="dash-line">
          <span className="dot" aria-hidden="true" />
          <span>No {new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(clear.map((text) => text.clear))}.</span>
        </p>
      )}
    </div>
  )
}

function Check({ text, check }: { text: CheckText; check: HealthCheck }) {
  const { go } = useAdmin()
  const [whole, setWhole] = useState(false)
  const shown = whole ? check.items : check.items.slice(0, FIRST_SHOWN)
  const unlisted = check.total - check.items.length
  const items = useRef<HTMLUListElement>(null)

  // The button that asked for the rest has gone; the first of the rest takes its focus.
  useEffect(() => {
    if (whole) items.current?.querySelectorAll('button')[FIRST_SHOWN]?.focus()
  }, [whole])

  return (
    <details className="health-check" open={text.urgent}>
      <summary>
        <ChevronRightIcon size={16} />
        <span className="health-name">{text.title}</span>
        <span className={`badge ${text.urgent ? 'badge-warn' : ''}`}>{check.total}</span>
      </summary>
      <div className="health-body">
        <p className="m-0 muted">{text.why}</p>
        <ul className="health-items" ref={items}>
          {shown.map((item) => (
            <Item key={item.key} item={item} />
          ))}
        </ul>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {!whole && check.items.length > FIRST_SHOWN && (
            <button type="button" className="audit-link" onClick={() => setWhole(true)}>
              Show {check.items.length - FIRST_SHOWN} more
            </button>
          )}
          {whole && unlisted > 0 && <span className="faint">and {unlisted} more</span>}
          {text.all && (
            <button type="button" className="audit-link" onClick={() => go(text.all!.view)}>
              {text.all.label}
            </button>
          )}
        </div>
      </div>
    </details>
  )
}

/** One thing to fix. The whole row is the way to it. */
function Item({ item }: { item: HealthItem }) {
  const { go, reveal } = useAdmin()
  const fix = () => ('reveal' in item.fix ? reveal(item.fix.reveal) : go(item.fix.view))
  return (
    <li>
      <button type="button" className="health-item" onClick={fix}>
        <span className="health-label">
          {item.label}
          {item.locales && <span className="health-locales">{item.locales.join(' ')}</span>}
        </span>
        <span className="health-detail">{item.detail}</span>
        <ChevronRightIcon size={16} />
      </button>
    </li>
  )
}
