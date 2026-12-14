'use client'

import type { SerializedBlockDefinition } from '@norav/content-schema'
import { isDirty, type DirtyMark, type Draft, type EditorBlock } from '@/lib/page-drafts'
import { pagePath, useAdmin } from '../shell/admin-context'
import { GripIcon, PageIcon, PlusIcon, SettingsIcon } from '../ui/icons'
import { MoveAnnouncer, useReorder } from '../ui/reorder'

/**
 * The site as a list of addresses, with the open page unfolded into its
 * sections in the order the site shows them. A dot says a section is on the
 * page (filled) or hidden (hollow); amber says it holds unsaved edits.
 * Sections are dragged into order, or moved with Alt+↑ and Alt+↓.
 */
export function PageTree({
  slug,
  blocks,
  drafts,
  dirty,
  selectedId,
  definitionsByType,
  busy,
  onSelect,
  onReorder,
  onAddSection,
  onNewPage,
  onSettings,
}: {
  slug: string
  blocks: EditorBlock[] | null
  drafts: Record<string, Draft>
  dirty: Record<string, DirtyMark>
  selectedId: string
  definitionsByType: Map<string, SerializedBlockDefinition>
  busy: boolean
  onSelect: (id: string) => void
  onReorder: (from: number, to: number) => void
  onAddSection: () => void
  onNewPage: () => void
  onSettings: () => void
}) {
  const { pages, go } = useAdmin()
  const labelOf = (block: EditorBlock) => definitionsByType.get(block.type)?.label ?? block.type
  const reorder = useReorder({
    keys: (blocks ?? []).map((block) => block.id),
    name: (index) => `“${blocks?.[index] ? labelOf(blocks[index]) : 'The section'}”`,
    disabled: busy,
    onMove: onReorder,
  })

  return (
    <aside className="structure" aria-label="Pages and sections">
      <div className="mb-2 flex items-center justify-between gap-2 pl-2.5">
        <h2 className="label-mono m-0">Pages</h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onNewPage} disabled={busy}>
          <PlusIcon />
          New page
        </button>
      </div>

      <ul className="row-list">
        {pages.map((page) => {
          const current = page.slug === slug
          return (
            <li key={page.slug}>
              <button
                type="button"
                className="row-item"
                aria-current={current}
                onClick={() => go({ kind: 'page', slug: page.slug })}
              >
                <PageIcon />
                <span className="row-name mono" style={{ fontSize: '0.875rem' }} title={pagePath(page.slug)}>
                  {pagePath(page.slug)}
                </span>
                {page.status !== 'published' && <span className="badge">{page.status}</span>}
                {page.changed && (
                  <span className="dot dot-warn" title="Edited since the last publish" aria-label="edited" />
                )}
                <span className="row-meta" title={`${page.blocks} sections`}>
                  {page.blocks}
                </span>
              </button>

              {current && (
                <div className="structure-page">
                  {!blocks ? (
                    <div className="grid gap-1.5 py-2" aria-busy="true">
                      {[0, 1, 2].map((key) => (
                        <div key={key} className="skeleton" style={{ height: 30 }} />
                      ))}
                    </div>
                  ) : (
                    <>
                    <MoveAnnouncer message={reorder.announcement} />
                    <ol className="row-list" aria-label={`Sections of ${pagePath(page.slug)}`} ref={reorder.listRef}>
                      {blocks.length === 0 && (
                        <li className="faint px-2.5 py-2" style={{ fontSize: '0.8125rem' }}>
                          No sections yet.
                        </li>
                      )}
                      {blocks.map((block, index) => {
                        const label = labelOf(block)
                        const visible = drafts[block.id]?.isVisible ?? block.is_visible
                        return (
                          <li key={block.id} className="drag-row" {...reorder.rowProps(index)}>
                            <button
                              type="button"
                              className="row-item"
                              aria-current={block.id === selectedId}
                              onClick={() => onSelect(block.id)}
                              {...reorder.keyProps(index)}
                            >
                              <GripIcon className="drag-grip" />
                              <span className="row-index">{String(index + 1).padStart(2, '0')}</span>
                              <span
                                className={`dot ${visible ? '' : 'dot-off'}`}
                                title={visible ? 'On the page' : 'Hidden'}
                              />
                              <span className="row-name">{label}</span>
                              {isDirty(dirty[block.id]) && (
                                <span className="dot dot-warn" title="Unsaved edits" aria-label="unsaved" />
                              )}
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                    </>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={onAddSection}
                      disabled={busy || !blocks}
                    >
                      <PlusIcon />
                      Add section
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={onSettings} disabled={busy}>
                      <SettingsIcon />
                      Page settings
                    </button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
