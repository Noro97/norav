'use client'

import { pagePath, useAdmin } from '../shell/admin-context'
import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from '../ui/icons'

/** Where the section sits on the page, and the moves that change it. */
export function SectionActions({
  index,
  total,
  slug,
  disabled,
  onMove,
  onMoveToPage,
  onRemove,
}: {
  index: number
  total: number
  slug: string
  disabled: boolean
  onMove: (delta: number) => void
  onMoveToPage: (slug: string) => void
  onRemove: () => void
}) {
  const { pages } = useAdmin()
  const elsewhere = pages.filter((page) => page.slug !== slug)

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="label-mono mr-1.5">
        {index + 1} of {total}
      </span>
      <button
        type="button"
        className="icon-btn"
        onClick={() => onMove(-1)}
        disabled={disabled || index <= 0}
        aria-label="Move the section up"
        title="Move up"
      >
        <ArrowUpIcon />
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={() => onMove(1)}
        disabled={disabled || index >= total - 1}
        aria-label="Move the section down"
        title="Move down"
      >
        <ArrowDownIcon />
      </button>
      {elsewhere.length > 0 && (
        <select
          className="input input-mono h-9 w-auto py-0"
          value=""
          disabled={disabled}
          aria-label="Move the section to another page"
          onChange={(event) => {
            if (event.target.value) onMoveToPage(event.target.value)
          }}
        >
          <option value="">Move to…</option>
          {elsewhere.map((page) => (
            <option key={page.slug} value={page.slug}>
              {pagePath(page.slug)}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        className="icon-btn"
        onClick={onRemove}
        disabled={disabled}
        aria-label="Remove the section from the page"
        title="Remove from the page"
      >
        <TrashIcon />
      </button>
    </div>
  )
}
