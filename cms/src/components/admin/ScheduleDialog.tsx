'use client'

import { useState } from 'react'
import { apiFetch, jsonInit, send } from '@/lib/api-client'
import { dateTime } from '@/lib/format'
import { CRON_MINUTES } from '@/lib/schedule-times'
import { pagePath, useAdmin } from '../shell/admin-context'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'
import { Skeleton } from '../ui/screen'
import { announceSchedules, scheduleScope, useSchedules, useSchedulesFailed, type Schedule } from './schedule-store'

/** The time steps by the cron's own interval: one between two runs lands at the next. */
const STEP_MS = CRON_MINUTES * 60_000
const pad = (n: number) => String(n).padStart(2, '0')

/** A date as `<input type="datetime-local">` reads it, in the reader's own zone. */
function localValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** The next whole hour after the next one: far enough ahead to look over the drafts first. */
function suggestedTime(now = new Date()): string {
  const next = new Date(now)
  next.setHours(next.getHours() + 2, 0, 0, 0)
  return localValue(next)
}

/**
 * Sets a publish for later, of the whole site or of chosen pages, or moves
 * one that hasn't run. Off, with the reason, until the cron is set up.
 */
export function ScheduleDialog({
  pageIds,
  existing,
  onClose,
  onDone,
}: {
  /** Pages to start with. Leave out for the whole site. */
  pageIds?: string[]
  /** Moving this schedule instead of making one. */
  existing?: Schedule
  onClose: () => void
  onDone: (message: string) => void
}) {
  const { pages } = useAdmin()
  const schedules = useSchedules()
  const failed = useSchedulesFailed()
  const [when, setWhen] = useState(() => (existing ? localValue(new Date(existing.runAt)) : suggestedTime()))
  const [whole, setWhole] = useState(!pageIds)
  const [chosen, setChosen] = useState<string[]>(pageIds ?? [])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The clock as the dialog opened: render reads this, and submit checks the clock again.
  const [openedAt] = useState(() => Date.now())

  const runAt = new Date(when)
  const valid = when !== '' && !Number.isNaN(runAt.getTime()) && runAt.getTime() > openedAt
  const off = schedules && !schedules.enabled ? schedules.off : null
  const ready = Boolean(schedules?.enabled) && valid && (existing || whole || chosen.length > 0) && !busy

  async function submit() {
    if (runAt.getTime() <= Date.now()) {
      setError('That time has passed while this was open. Pick a later one.')
      return
    }
    setBusy(true)
    setError(null)
    const { response, body } = await send(() =>
      existing
        ? apiFetch(`/api/admin/schedules/${existing.id}`, jsonInit('PATCH', { runAt: runAt.toISOString() }))
        : apiFetch(
            '/api/admin/schedules',
            jsonInit('POST', {
              runAt: runAt.toISOString(),
              pages: whole ? null : chosen,
              ...(note.trim() ? { note: note.trim() } : {}),
            }),
          ),
    )
    setBusy(false)
    if (!response?.ok) {
      setError(body?.error?.fields?.[0]?.message ?? body?.error?.message ?? 'The schedule was not saved.')
      return
    }
    announceSchedules()
    const saved = body?.data as unknown as Schedule
    onDone(`${existing ? 'Moved: ' : 'Set: '}a publish of ${scheduleScope(saved)} at ${dateTime(saved.runAt)}.`)
  }

  return (
    <Dialog
      title={existing ? 'Move the scheduled publish' : 'Schedule a publish'}
      subtitle={existing ? `Of ${scheduleScope(existing)}, now set for ${dateTime(existing.runAt)}.` : 'What the drafts hold then is what goes live.'}
      onClose={busy ? () => undefined : onClose}
      dirty={Boolean(note.trim())}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void submit()} disabled={!ready}>
            {busy ? 'Saving…' : existing ? 'Move it' : 'Schedule'}
          </button>
        </>
      }
    >
      {!schedules && (failed ? <Notice kind="err">Whether scheduling is on didn’t load. Close this and try again.</Notice> : <Skeleton lines={1} />)}
      {off && <Notice kind="warn">{off}</Notice>}
      {error && <Notice kind="err">{error}</Notice>}

      <div className="field">
        <label className="field-label" htmlFor="schedule-when">
          When
        </label>
        <input
          id="schedule-when"
          className="input"
          type="datetime-local"
          step={CRON_MINUTES * 60}
          value={when}
          // On the quarter-hour, since the step counts from here.
          min={localValue(new Date(Math.ceil(openedAt / STEP_MS) * STEP_MS))}
          onChange={(event) => setWhen(event.target.value)}
          disabled={busy}
          aria-invalid={when !== '' && !valid ? true : undefined}
          aria-describedby={when !== '' && !valid ? 'schedule-when-error' : undefined}
          data-autofocus
        />
        {when !== '' && !valid && (
          <p id="schedule-when-error" className="field-error">
            Pick a time later than now.
          </p>
        )}
        <p className="field-help">
          In your own time zone. It usually goes live within {CRON_MINUTES} minutes of this: that is how often the CMS looks.
          {schedules && !schedules.deployHook && ' No deploy hook is set, so the site shows it at its next deploy.'}
        </p>
      </div>

      {!existing && (
        <fieldset className="subgroup">
          <legend>What</legend>
          <label className="switch">
            <input type="checkbox" role="switch" checked={whole} onChange={(event) => setWhole(event.target.checked)} disabled={busy} />
            The whole site
          </label>
          {!whole && (
            <ul className="m-0 grid list-none gap-2 p-0" aria-label="Pages to publish">
              {pages.map((page) => (
                <li key={page.id}>
                  <label className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={chosen.includes(page.id)}
                      disabled={busy}
                      onChange={(event) =>
                        setChosen((current) =>
                          event.target.checked ? [...current, page.id] : current.filter((id) => id !== page.id),
                        )
                      }
                    />
                    <span className="mono">{pagePath(page.slug)}</span>
                    {page.status !== 'published' && <span className="badge">draft: comes off</span>}
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className="field-help">
            {whole
              ? 'Every page, setting, row and post, as a publish now would take them.'
              : 'Only these pages’ drafts go live. A page that is a draft by then comes off the site.'}
          </p>
        </fieldset>
      )}

      {!existing && (
        <div className="field">
          <label className="field-label" htmlFor="schedule-note">
            Note
          </label>
          <input
            id="schedule-note"
            className="input"
            value={note}
            maxLength={200}
            placeholder="What this version is, for History. Optional."
            onChange={(event) => setNote(event.target.value)}
            disabled={busy}
          />
        </div>
      )}
    </Dialog>
  )
}
