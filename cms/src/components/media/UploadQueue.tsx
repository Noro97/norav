'use client'

import type { CSSProperties } from 'react'
import { fileSize } from '@/lib/format'
import { CloseIcon } from '../ui/icons'
import { RestoreIcon } from './media-icons'
import type { UploadJob } from './use-media'

const STATUS: Record<UploadJob['status'], string> = {
  queued: 'Waiting',
  uploading: 'Sending',
  done: 'In the library',
  failed: 'Failed',
}

/** The files on their way in: each with its progress, and a retry for one that failed. */
export function UploadQueue({
  jobs,
  onRetry,
  onDismiss,
  onClear,
}: {
  jobs: UploadJob[]
  onRetry: (key: string) => void
  onDismiss: (key: string) => void
  onClear: () => void
}) {
  if (jobs.length === 0) return null
  const done = jobs.filter((job) => job.status === 'done').length
  const failed = jobs.filter((job) => job.status === 'failed').length
  const working = jobs.some((job) => job.status === 'queued' || job.status === 'uploading')

  return (
    <section className="upload-queue" aria-label="Uploads">
      <div className="upload-queue-head">
        <strong className="text-tertiary-fg" role="status">
          {working ? `Uploading ${done + failed + 1} of ${jobs.length}` : `${done} of ${jobs.length} uploaded`}
          {failed > 0 && <span className="badge badge-danger ml-2">{failed} failed</span>}
        </strong>
        {!working && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>
            Clear
          </button>
        )}
      </div>
      <ul className="upload-list">
        {jobs.map((job) => (
          <li key={job.key} className="upload-row" data-status={job.status}>
            <div className="flex min-w-0 items-baseline justify-between gap-3">
              <span className="truncate text-tertiary-fg" title={job.file.name}>
                {job.file.name}
              </span>
              <span className="mono faint shrink-0" style={{ fontSize: '0.75rem' }}>
                {job.status === 'uploading' ? `${job.percent}%` : STATUS[job.status]} · {fileSize(job.file.size)}
              </span>
            </div>
            <span className="upload-track" aria-hidden="true">
              <span className="upload-fill" style={{ '--share': job.percent / 100 } as CSSProperties} />
            </span>
            {job.status === 'failed' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="field-error">{job.error}</span>
                <span className="flex gap-1">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => onRetry(job.key)}>
                    <RestoreIcon />
                    Retry
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Drop ${job.file.name} from the queue`}
                    onClick={() => onDismiss(job.key)}
                  >
                    <CloseIcon />
                  </button>
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
