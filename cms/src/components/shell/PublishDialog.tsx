'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { ChangeList, Skeleton } from '../ui/screen'
import { fetchPublishPlan, publishNow, REBUILD_NOTE, type PublishResult } from '@/lib/publish-client'
import type { PublishPlan } from '@/lib/publish-plan'
import { dateTime, timeAgo } from '@/lib/format'
import { useAdmin } from './admin-context'
import { announcePublished } from '../admin/LiveStatus'
import { AltWarnings, BudgetMeter, TranslationWarnings } from '../admin/PublishChecks'
import { ScheduleDialog } from '../admin/ScheduleDialog'
import { useToast } from '../ui/toast'

/** What the dialog says when the save before the publish fails: the screen behind has the reason. */
const PREPARE_FAILED =
  'The post couldn’t be saved as published, so nothing was published. Close this to see why on the post’s screen, then publish again.'

/**
 * The one way the site changes: what publishing would put live, shown before
 * it happens, then the version it became.
 */
export function PublishDialog({
  unsaved,
  notice,
  prepare,
  onClose,
  onPublished,
}: {
  /** The screen behind holds edits that aren't saved, and so aren't in this. */
  unsaved: boolean
  notice?: ReactNode
  prepare?: () => Promise<boolean>
  onClose: () => void
  onPublished: () => void
}) {
  const [plan, setPlan] = useState<PublishPlan | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [note, setNote] = useState('')
  const [replaceRestore, setReplaceRestore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<PublishResult | null>(null)
  const [scheduling, setScheduling] = useState(false)
  const { go } = useAdmin()
  const toast = useToast()

  useEffect(() => {
    let cancelled = false
    void fetchPublishPlan().then((next) => {
      if (cancelled) return
      if (next) setPlan(next)
      else setLoadFailed(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function publish() {
    setBusy(true)
    setResult(null)
    if (prepare) {
      const saved = await prepare().catch((error: unknown) => (error instanceof Error ? error.message : false))
      if (saved !== true) {
        setBusy(false)
        setResult({
          ok: false,
          code: 'failed',
          message: PREPARE_FAILED,
          details: typeof saved === 'string' && saved ? [saved] : undefined,
        })
        return
      }
    }
    const outcome = await publishNow({ note, replaceRestore })
    setBusy(false)
    setResult(outcome)
    if (outcome.ok) {
      onPublished()
      if (!outcome.unchanged) announcePublished()
    }
  }

  if (result?.ok) {
    return (
      <Dialog
        title={result.unchanged ? 'Nothing changed' : `Version ${result.version} is live`}
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        }
      >
        {result.unchanged ? (
          <p className="muted">The drafts already match version {result.version}, so nothing was published.</p>
        ) : (
          <div className="flex items-start gap-3">
            <span className="dot mt-1.5" aria-hidden="true" />
            <p className="m-0">
              Published. {result.rebuild ? REBUILD_NOTE[result.rebuild] : ''}
            </p>
          </div>
        )}
      </Dialog>
    )
  }

  if (scheduling) {
    return (
      <ScheduleDialog
        onClose={() => setScheduling(false)}
        onDone={(message) => {
          toast.show({ message, kind: 'ok' })
          onClose()
        }}
      />
    )
  }

  const restore = plan?.live?.restoredFrom != null ? plan.live : null
  const nothingToDo = Boolean(plan?.unchanged && !prepare)
  const blocked =
    !plan || plan.problems.length > 0 || nothingToDo || (restore !== null && !replaceRestore) || busy

  return (
    <Dialog
      wide
      title={plan ? `Publish version ${plan.next}` : 'Publish'}
      subtitle={
        plan?.live
          ? `Replaces version ${plan.live.version}, live since ${dateTime(plan.live.publishedAt)} (${timeAgo(plan.live.publishedAt)}).`
          : plan
            ? 'The site has no published version yet.'
            : undefined
      }
      onClose={busy ? () => undefined : onClose}
      dirty={Boolean(note.trim())}
      footer={
        <>
          {!prepare && plan?.live && (
            <button type="button" className="btn btn-outline" onClick={() => setScheduling(true)} disabled={busy}>
              Schedule…
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void publish()} disabled={blocked}>
            {busy ? 'Publishing…' : plan ? `Publish version ${plan.next}` : 'Publish'}
          </button>
        </>
      }
    >
      {loadFailed && <Notice kind="err">Could not work out what would change. Close this and try again.</Notice>}
      {!plan && !loadFailed && <Skeleton lines={2} />}

      {result && !result.ok && (
        <Notice kind="err" details={result.details}>
          {result.message}
        </Notice>
      )}

      {unsaved && (
        <Notice kind="warn">
          This screen has unsaved edits. They are not part of this publish: save them first to include them.
        </Notice>
      )}
      {notice}

      {plan && plan.problems.length > 0 && (
        <Notice kind="err" details={plan.problems.map((problem) => `${problem.path} — ${problem.message}`)}>
          This publish is held back: it would put a broken page on the site, or go past its size limit. Fix these, save,
          and publish again.
        </Notice>
      )}

      {restore && (
        <Notice kind="warn">
          <p className="m-0">
            The site shows version {restore.version}, a restore of version {restore.restoredFrom}. The drafts
            weren&rsquo;t restored, so publishing puts them live in its place.
          </p>
          <label className="switch mt-3">
            <input
              type="checkbox"
              checked={replaceRestore}
              onChange={(event) => setReplaceRestore(event.target.checked)}
            />
            Put my drafts live anyway
          </label>
        </Notice>
      )}

      {plan &&
        plan.problems.length === 0 &&
        (plan.unchanged ? (
          <p className="muted m-0">
            {prepare
              ? 'Everything else already matches the live site.'
              : `Nothing to publish. The drafts match version ${plan.live?.version ?? ''} exactly.`}
          </p>
        ) : (
          <section className="grid gap-3" aria-label="What changes">
            <h3 className="label-mono m-0">What changes</h3>
            <ChangeList areas={plan.areas} firstPublish={!plan.live} />
          </section>
        ))}

      {plan && !plan.unchanged && (
        <TranslationWarnings
          warnings={plan.translations}
          liveVersion={plan.live?.version ?? null}
          onOpen={(view) => {
            onClose()
            go(view)
          }}
        />
      )}

      {plan && !plan.unchanged && (
        <AltWarnings
          warnings={plan.alt ?? []}
          onOpen={(view) => {
            onClose()
            go(view)
          }}
        />
      )}

      {plan?.budget && !plan.unchanged && <BudgetMeter budget={plan.budget} />}

      {plan && plan.problems.length === 0 && !nothingToDo && (
        <label className="field">
          <span className="field-label">Note</span>
          <input
            className="input"
            value={note}
            maxLength={200}
            placeholder="What this version is, for History. Optional."
            onChange={(event) => setNote(event.target.value)}
            disabled={busy}
          />
        </label>
      )}
    </Dialog>
  )
}
