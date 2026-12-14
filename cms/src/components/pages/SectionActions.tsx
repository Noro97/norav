'use client'

import { pagePath, useAdmin } from '../shell/admin-context'
import { ArrowDownIcon, ArrowUpIcon, CopyIcon, TrashIcon } from '../ui/icons'

/** Where the section sits on the page, and the moves and copies that change it. */
export function SectionActions({
  index,
  total,
  slug,
  disabled,
  onMove,
  onDuplicate,
  onMoveToPage,
  onRemove,
}: {
  index: number
  total: number
  slug: string
  disabled: boolean
  onMove: (delta: number) => void
  /** Copies the section: below itself, or to the end of another page. */
  onDuplicate: (target?: string) => void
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
        title="Move up (Alt ↑ in the list)"
      >
        <ArrowUpIcon />
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={() => onMove(1)}
        disabled={disabled || index >= total - 1}
        aria-label="Move the section down"
        title="Move down (Alt ↓ in the list)"
      >
        <ArrowDownIcon />
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={() => onDuplicate()}
        disabled={disabled}
        aria-label="Duplicate the section"
        title="Duplicate: a copy below this one"
      >
        <CopyIcon />
      </button>
      {elsewhere.length > 0 && (
        <select
          className="input input-mono h-9 w-auto py-0"
          value=""
          disabled={disabled}
          aria-label="Copy or move the section to another page"
          onChange={(event) => {
            const [action, target] = event.target.value.split(/:(.*)/s)
            if (!target) return
            if (action === 'copy') onDuplicate(target)
            else onMoveToPage(target)
          }}
        >
          <option value="">Another page…</option>
          <optgroup label="Copy to">
            {elsewhere.map((page) => (
              <option key={`copy:${page.slug}`} value={`copy:${page.slug}`}>
                {pagePath(page.slug)}
              </option>
            ))}
          </optgroup>
          <optgroup label="Move to">
            {elsewhere.map((page) => (
              <option key={`move:${page.slug}`} value={`move:${page.slug}`}>
                {pagePath(page.slug)}
              </option>
            ))}
          </optgroup>
        </select>
      )}
      <button
        type="button"
        className="icon-btn"
        onClick={onRemove}
        disabled={disabled}
        aria-label="Remove the section from the page"
        title="Remove from the page: it goes to the Trash"
      >
        <TrashIcon />
      </button>
    </div>
  )
}
