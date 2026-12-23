'use client'

import { useEffect, useState } from 'react'
import { apiFetch, send } from '@/lib/api-client'
import { dateTime, timeAgo } from '@/lib/format'
import { isLate } from '@/lib/schedule-times'
import { useConfirm } from '../ui/confirm'
import { Notice, type Feedback } from '../ui/feedback'
import { useToast } from '../ui/toast'
import { useAdmin } from '../shell/admin-context'
import { announceSchedules, scheduleScope, useSchedules, type Schedule } from './schedule-store'
import { ScheduleDialog } from './ScheduleDialog'

/** How long a failed run stays in the navigation: long enough to be seen the next morning. */
const FAILED_SHOWN_MS = 36 * 60 * 60 * 1000
/** How often "in 14 min" and the failed run's window catch up with the clock. */
const TICK_MS = 60_000

/** The clock, a minute at a time: read in render without making render impure. */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(id)
  }, [])
  return now
}

/** Cancels a schedule after asking. True when it's gone. */
function useCancel(): (schedule: Schedule) => Promise<string | null> {
  const confirm = useConfirm()
  return async (schedule) => {
    const yes = await confirm({
      title: 'Cancel the scheduled publish?',
      body: `Nothing is published at ${dateTime(schedule.runAt)}. The drafts stay as they are.`,
      confirmLabel: 'Cancel the publish',
      cancelLabel: 'Keep it',
      danger: true,
    })
    if (!yes) return null
    const { response, body } = await send(() => apiFetch(`/api/admin/schedules/${schedule.id}`, { method: 'DELETE' }))
    announceSchedules()
    return response?.ok ? 'Cancelled.' : (body?.error?.message ?? 'It was not cancelled.')
  }
}

/** One scheduled publish, with the two things to do about it. */
export function ScheduleLine({
  schedule,
  onFeedback,
}: {
  schedule: Schedule
  onFeedback?: (feedback: Feedback) => void
}) {
  const cancel = useCancel()
  const [moving, setMoving] = useState(false)
  const now = useMinuteClock()
  const running = schedule.status === 'running'
  return (
    <div className="schedule-line">
      <span className="dot dot-warn" aria-hidden="true" />
      <span className="min-w-0">
        <strong className="text-tertiary-fg">{running ? 'Publishing now' : dateTime(schedule.runAt)}</strong>
        <span className="faint"> · {scheduleScope(schedule)}</span>
        {schedule.note && <span className="block faint">{schedule.note}</span>}
        {!running && isLate(schedule.runAt, now) && (
          <span className="block text-tertiary-fg">Late: it should have gone out by now. Publish by hand and cancel this, or move it.</span>
        )}
      </span>
      {!running && (
        <span className="schedule-actions">
          <button
            type="button"
            className="row-link underline"
            onClick={() => setMoving(true)}
            aria-label={`Move the publish set for ${dateTime(schedule.runAt)}`}
          >
            Move
          </button>
          <button
            type="button"
            className="row-link underline"
            aria-label={`Cancel the publish set for ${dateTime(schedule.runAt)}`}
            onClick={() =>
              void cancel(schedule).then((message) => message && onFeedback?.({ kind: message === 'Cancelled.' ? 'ok' : 'err', message }))
            }
          >
            Cancel
          </button>
        </span>
      )}
      {moving && (
        <ScheduleDialog
          existing={schedule}
          onClose={() => setMoving(false)}
          onDone={(message) => {
            setMoving(false)
            onFeedback?.({ kind: 'ok', message })
          }}
        />
      )}
    </div>
  )
}

/**
 * The next scheduled publish, where the site's status is. Compact in the
 * phone's header: the time, which opens History. Nothing when none is set.
 */
export function ScheduleStatus({ compact }: { compact?: boolean }) {
  const schedules = useSchedules()
  const { go } = useAdmin()
  const toast = useToast()
  const now = useMinuteClock()
  if (!schedules) return null
  const next = schedules.pending[0]
  const failed = schedules.recent.find(
    (schedule) => schedule.status === 'failed' && schedule.ranAt && Date.parse(schedule.ranAt) > now - FAILED_SHOWN_MS,
  )

  if (compact) {
    if (!next) return null
    return (
      <button
        type="button"
        className="badge badge-warn"
        onClick={() => go({ kind: 'history' })}
        title={`A publish of ${scheduleScope(next)} is set for ${dateTime(next.runAt)}. Open History to move or cancel it.`}
        aria-label={`Publish of ${scheduleScope(next)} ${timeAgo(next.runAt)}: open History`}
      >
        {timeAgo(next.runAt)}
      </button>
    )
  }

  if (!next && !failed) return null
  return (
    <div className="grid gap-2" role="group" aria-label="Scheduled publishes">
      {next && <ScheduleLine key={next.id} schedule={next} onFeedback={(feedback) => toast.show(feedback)} />}
      {schedules.pending.length > 1 && (
        <button type="button" className="row-link underline justify-self-start" onClick={() => go({ kind: 'history' })}>
          and {schedules.pending.length - 1} more in History
        </button>
      )}
      {failed && (
        <Notice kind="err">
          The publish set for {dateTime(failed.runAt)} didn’t go through. {failed.result?.message}
        </Notice>
      )}
    </div>
  )
}
