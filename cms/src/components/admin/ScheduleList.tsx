'use client'

import { useState } from 'react'
import { dateTime } from '@/lib/format'
import { Notice, type Feedback } from '../ui/feedback'
import { ClockIcon } from '../ui/icons'
import { readSchedules, scheduleScope, useSchedules, useSchedulesFailed, type Schedule } from './schedule-store'
import { ScheduleDialog } from './ScheduleDialog'
import { ScheduleLine } from './ScheduleStatus'

const OUTCOME: Record<'done' | 'failed' | 'cancelled', { label: string; className: string }> = {
  done: { label: 'published', className: 'badge badge-live' },
  failed: { label: 'failed', className: 'badge badge-danger' },
  cancelled: { label: 'cancelled', className: 'badge' },
}

function Outcome({ schedule }: { schedule: Schedule }) {
  const outcome = OUTCOME[schedule.status as keyof typeof OUTCOME]
  return (
    <li className="schedule-line">
      <span className={outcome.className}>{outcome.label}</span>
      <span className="min-w-0">
        <span className="text-tertiary-fg">{dateTime(schedule.runAt)}</span>
        <span className="faint"> · {scheduleScope(schedule)}</span>
        {schedule.status !== 'cancelled' && schedule.result && (
          <span className="block faint">
            {schedule.result.message}
            {schedule.result.problems?.slice(0, 3).map((problem) => ` ${problem.path}: ${problem.message}`)}
          </span>
        )}
      </span>
    </li>
  )
}

/**
 * The publishes set for later, on History: each with Move and Cancel, the last
 * few that ran or were cancelled, and why scheduling is off when it is.
 */
export function ScheduleList({ onFeedback }: { onFeedback: (feedback: Feedback) => void }) {
  const schedules = useSchedules()
  const failed = useSchedulesFailed()
  const [adding, setAdding] = useState(false)
  if (!schedules) {
    if (!failed) return null
    return (
      <Notice kind="err">
        The publishes set for later didn’t load.{' '}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void readSchedules()}>
          Try again
        </button>
      </Notice>
    )
  }

  return (
    <section className="schedules" aria-labelledby="schedules-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="schedules-title" className="label-mono m-0">
          Scheduled publishes
        </h2>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setAdding(true)} disabled={!schedules.enabled}>
          <ClockIcon />
          Schedule a publish…
        </button>
      </div>
      {schedules.off && <Notice kind="warn">{schedules.off}</Notice>}
      {schedules.pending.length === 0 ? (
        schedules.enabled && <p className="m-0 muted">Nothing is set to publish later.</p>
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {schedules.pending.map((schedule) => (
            <li key={schedule.id}>
              <ScheduleLine schedule={schedule} onFeedback={onFeedback} />
            </li>
          ))}
        </ul>
      )}
      {schedules.recent.length > 0 && (
        <details>
          <summary className="faint" style={{ fontSize: '0.8125rem' }}>
            Earlier: {schedules.recent.length} that ran or were cancelled
          </summary>
          <ul className="m-0 mt-2 grid list-none gap-2 p-0">
            {schedules.recent.map((schedule) => (
              <Outcome key={schedule.id} schedule={schedule} />
            ))}
          </ul>
        </details>
      )}
      {adding && (
        <ScheduleDialog
          onClose={() => setAdding(false)}
          onDone={(message) => {
            setAdding(false)
            onFeedback({ kind: 'ok', message })
          }}
        />
      )}
    </section>
  )
}
