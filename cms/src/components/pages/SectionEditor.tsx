'use client'

import type { Locale, SerializedBlockDefinition } from '@norav/content-schema'
import type { DirtyMark, Draft, EditorBlock } from '@/lib/page-drafts'
import { pagePath } from '../shell/admin-context'
import { FeedbackNotice, Notice, type Feedback } from '../ui/feedback'
import { LocalePanel, LocaleSwitch, ScreenHead } from '../ui/screen'
import { CopyIcon, HistoryIcon } from '../ui/icons'
import { BlockForm, Panel, type FieldSource } from '../form/BlockForm'
import { FieldShell, noteId } from '../form/FieldShell'
import { IssueNotice } from '../form/IssueNotice'
import { ConflictNotice, ConflictPanel, type ConflictLine } from '../form/ConflictPanel'
import { HistoryButton } from '../admin/HistoryDrawer'
import { ReviewBar } from '../translations/ReviewBar'
import { useSideBySide } from '../translations/side-by-side'
import { useReview } from '../translations/use-review'
import { SectionActions } from './SectionActions'
import type { Conflict } from './use-section-saving'

export const PANEL_ID = 'section-fields'

/** What a section's own history keeps: the parts that are the same in every language. */
export interface SectionOwn {
  settings: Draft['settings']
  isVisible: boolean
  anchorId: string | null
}

/** The section open in the editor: its place on the page, its languages, its fields and its anchor. */
export function SectionEditor({
  slug,
  definition,
  block,
  draft,
  mark,
  index,
  total,
  locale,
  locales,
  sourceLocale,
  busy,
  reloading,
  feedback,
  loadError,
  conflict,
  conflictLines,
  conflictElsewhere,
  localIssues,
  errors,
  anchorError,
  revealPath,
  onLocale,
  onVisible,
  onHistory,
  onUseOwn,
  onMove,
  onDuplicate,
  onMoveToPage,
  onRemove,
  onCopyAll,
  onCopyField,
  onChange,
  onAnchor,
  onReload,
  onUseMine,
  onDismissConflict,
  onOpenCollection,
  onSaveNow,
  onReviewed,
}: {
  slug: string
  definition: SerializedBlockDefinition
  block: EditorBlock
  draft: Draft
  mark: DirtyMark | undefined
  index: number
  total: number
  locale: Locale
  locales: Locale[]
  sourceLocale: Locale
  busy: boolean
  reloading: boolean
  feedback: Feedback | null
  loadError: string | null
  conflict: Conflict | undefined
  conflictLines: ConflictLine[]
  conflictElsewhere: string[]
  localIssues: Record<string, string>
  errors: Record<string, string>
  anchorError: string | null
  /** A field a search hit asked for: the rows around it open. */
  revealPath?: string
  onLocale: (locale: Locale) => void
  onVisible: (visible: boolean) => void
  onHistory: () => void
  onUseOwn: (own: SectionOwn, replacedAt: string) => void
  onMove: (delta: number) => void
  onDuplicate: (target?: string) => void
  onMoveToPage: (target: string) => void
  onRemove: () => void
  onCopyAll: () => void
  onCopyField: (path: string) => void
  onChange: (source: FieldSource, path: string, value: unknown) => void
  onAnchor: (value: string) => void
  onReload: () => void
  onUseMine: (key: string) => void
  onDismissConflict: () => void
  onOpenCollection: (key: string) => void
  /** Saves what is unsaved; resolves true when nothing is left. */
  onSaveNow: () => Promise<boolean>
  /** The translation in `locale` was marked reviewed. */
  onReviewed: (locale: Locale) => void
}) {
  const source = sourceLocale.toUpperCase()
  const here = locale.toUpperCase()
  const translating = locale !== sourceLocale
  const [sideBySide, setSideBySide] = useSideBySide()
  const status = block.translations[locale]?.status
  const review = useReview({ type: 'block', id: block.id }, locale, sourceLocale, `${block.version}:${status ?? ''}`)
  const compare =
    translating && sideBySide
      ? {
          content: draft.content[sourceLocale] ?? {},
          base: review.review?.cell.state === 'stale' ? review.review.base : null,
        }
      : undefined

  return (
    <>
      <ScreenHead
        title={definition.label}
        lede={definition.description}
        aside={
          <SectionActions
            index={index}
            total={total}
            slug={slug}
            disabled={busy}
            onMove={onMove}
            onDuplicate={onDuplicate}
            onMoveToPage={onMoveToPage}
            onRemove={onRemove}
          />
        }
        meta={
          <>
            <LocaleSwitch
              locales={locales}
              locale={locale}
              panelId={PANEL_ID}
              stale={(code) => block.translations[code]?.status === 'stale'}
              unsaved={(code) => Boolean(mark?.locales.includes(code))}
              onChange={onLocale}
            />
            <label className="switch">
              <input
                type="checkbox"
                role="switch"
                checked={draft.isVisible}
                disabled={busy}
                onChange={(event) => onVisible(event.target.checked)}
              />
              Shown on the page
            </label>
            {translating && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onCopyAll}
                disabled={busy}
                title={`Replace the ${here} text with the ${source}, marked as needing a translation`}
              >
                <CopyIcon />
                Copy all from {source}
              </button>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={onHistory} disabled={busy}>
              <HistoryIcon />
              Earlier versions
            </button>
            <HistoryButton<SectionOwn>
              target={{ type: 'block', id: block.id, key: 'settings' }}
              label={`${definition.label}: its settings, visibility and anchor`}
              current={{ settings: draft.settings, isVisible: draft.isVisible, anchorId: draft.anchorId || null }}
              disabled={busy}
              onUse={onUseOwn}
            >
              Earlier settings
            </HistoryButton>
          </>
        }
      />

      {conflict?.kind === 'refused' && <ConflictNotice what="section" busy={reloading} onReload={onReload} />}
      <FeedbackNotice feedback={feedback} />
      {loadError && <Notice kind="err">{loadError} What is shown may be out of date.</Notice>}
      {translating && !block.translations[locale] && (
        <Notice kind="warn">
          No {here} text yet. The fields start from {source}; what you type here becomes the {here} version.
        </Notice>
      )}
      {translating && (draft.copied?.[locale]?.length ?? 0) > 0 && (
        <Notice kind="warn">
          Some fields hold the {source} text. They count as behind {source} until you translate them.
        </Notice>
      )}

      <LocalePanel id={PANEL_ID} locale={locale} className="grid gap-5">
        {translating && (
          <ReviewBar
            state={review}
            locale={locale}
            sourceLocale={sourceLocale}
            sideBySide={sideBySide}
            onSideBySide={setSideBySide}
            busy={busy}
            flush={onSaveNow}
            onReviewed={() => onReviewed(locale)}
          />
        )}
        {conflict?.kind === 'reloaded' && (
          <ConflictPanel lines={conflictLines} elsewhere={conflictElsewhere} onUse={onUseMine} onDismiss={onDismissConflict} />
        )}
        <IssueNotice issues={localIssues} what="section" locale={locale} sourceLocale={sourceLocale} />
        <BlockForm
          // A row removed in one section or language can't be put back by Undo into another.
          key={`${block.id}:${locale}`}
          fields={definition.form}
          content={draft.content[locale] ?? {}}
          settings={draft.settings}
          errors={errors}
          disabled={busy}
          locale={locale}
          sourceLocale={sourceLocale}
          onChange={onChange}
          onOpenCollection={onOpenCollection}
          onCopyFromSource={onCopyField}
          copied={draft.copied?.[locale]}
          revealPath={revealPath}
          compare={compare}
        />
        <Panel title="Anchor" help="The same in every language.">
          <FieldShell
            id="section-anchor"
            label="Anchor"
            hideLabel
            help={
              draft.anchorId
                ? `Links to ${pagePath(slug)}#${draft.anchorId.trim()} land on this section.`
                : 'A name a link can land on, such as case-studies. Empty for none.'
            }
            errors={[anchorError]}
          >
            <span className="anchor-input">
              <span aria-hidden="true">#</span>
              <input
                id="section-anchor"
                className="input input-mono"
                type="text"
                value={draft.anchorId ?? ''}
                spellCheck={false}
                placeholder="case-studies"
                disabled={busy}
                aria-invalid={anchorError ? true : undefined}
                aria-describedby={noteId('section-anchor')}
                onChange={(event) => onAnchor(event.target.value.replace(/^#/, '').replace(/\s+/g, '-'))}
              />
            </span>
          </FieldShell>
        </Panel>
      </LocalePanel>
    </>
  )
}
