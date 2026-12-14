'use client'

import { useCallback, useMemo, useState } from 'react'
import { deriveThemeTokens, type Theme } from '@norav/content-schema'
import { fixReason } from '@/lib/save-outcome'
import { useAdmin } from '../shell/admin-context'
import { FeedbackNotice, SaveState, type Feedback } from '../ui/feedback'
import { ROOT_SLUG } from '@/lib/pages'
import { PreviewToggle } from '../preview/PreviewSplit'
import { ScreenPreview } from '../preview/ScreenPreview'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { useConfirm } from '../ui/confirm'
import { RecoveryBanner } from '../ui/kept-drafts'
import { useDocumentScreen } from '../ui/use-document-screen'
import { Panel } from '../form/BlockForm'
import { ConflictNotice, ConflictPanel } from '../form/ConflictPanel'
import { useSetting } from './use-setting'
import { HistoryButton } from '../admin/HistoryDrawer'
import { dateTime } from '@/lib/format'

const HEX = /^#[0-9a-fA-F]{6}$/
const STEPS = [300, 400, 500, 600, 700] as const

const COLOURS: { key: keyof Theme; label: string; help: string }[] = [
  { key: 'accent', label: 'Accent', help: 'Actions, links and focus. Painted exactly as given.' },
  { key: 'secondary', label: 'Secondary', help: 'Live state, case studies and the widgets: the parts that are not brand.' },
  { key: 'background', label: 'Background', help: 'Cards and panels are lifted from it, so a tinted ground tints them too.' },
]

/** A half-typed colour holds the save until it is a colour again. */
function themeProblem(theme: Theme): string | null {
  const bad = COLOURS.filter(({ key }) => !HEX.test(String(theme[key]))).length
  return bad > 0 ? fixReason(bad) : null
}

/**
 * The palette, as the three decisions it is built from. Everything else is
 * derived, and the preview runs the same derivation the publish will, as you
 * type, so what is shown is what the site will paint.
 */
export function ThemeScreen() {
  const { refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const onSaved = useCallback(() => void refreshPlan(), [refreshPlan])
  const setting = useSetting<Theme>('theme', { problem: themeProblem, onSaved })
  const { value: theme, edit: setTheme, saved, conflict, differences, dirty, autosave, recovery } = setting
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const loadError: Feedback | null = setting.loadFailed
    ? { kind: 'err', message: 'The palette did not load. Reload the page to try again.' }
    : null

  const saveAll = useDocumentScreen({ autosave, dirty, held: conflict?.kind === 'reloaded' })

  // A half-typed hex falls back to the saved colour, so the preview never blanks.
  const tokens = useMemo(() => {
    if (!theme) return null
    const safe = { ...theme }
    for (const { key } of COLOURS) {
      if (!HEX.test(String(safe[key]))) safe[key] = saved?.[key] ?? '#000000'
    }
    return deriveThemeTokens(safe)
  }, [theme, saved])

  async function reload() {
    setFeedback(null)
    if (!(await setting.reload())) {
      setFeedback({ kind: 'err', message: 'The saved palette did not load. Try again.' })
    }
  }

  async function dismissConflict() {
    if (differences.length > 0) {
      const sure = await confirm({
        title: 'Discard your colours?',
        body: 'The colours you had typed and not brought back are gone once this closes.',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep them',
        danger: true,
      })
      if (!sure) return
    }
    setting.dismissConflict()
  }

  const conflictLines = differences.map((difference) => ({
    key: difference.path,
    label: COLOURS.find((colour) => colour.key === difference.path)?.label ?? difference.path,
    mine: difference.mine,
  }))

  return (
    <>
      <ScreenPreview ask={{ page: ROOT_SLUG }} saved={setting.saved}>
        <ScreenBar crumbs={['Site', 'Theme']}>
          {theme && (
            <>
              <SaveState status={autosave.status} />
              <PreviewToggle />
              <button
                type="button"
                className="btn btn-primary"
                onClick={saveAll}
                disabled={autosave.status.saving || !dirty}
                title="Save now (Ctrl/⌘ S). It saves on its own once you pause."
              >
                Save
              </button>
            </>
          )}
        </ScreenBar>
        <div className="screen">
          <ScreenHead
            title="Theme"
            lede="Three colours. Both scales, the surfaces and the text tones are derived from them. Edits save on their own and go live with the next publish."
            aside={
              theme && (
                <HistoryButton
                  target={{ type: 'settings', key: 'theme' }}
                  label="Theme"
                  current={theme}
                  disabled={autosave.status.saving}
                  onUse={(value, replacedAt) => {
                    setTheme(value)
                    setFeedback({ kind: 'warn', message: `The form holds the theme from before ${dateTime(replacedAt)}. It saves on its own.` })
                  }}
                />
              )
            }
          />
          {recovery && (
            <RecoveryBanner drafts={recovery.drafts} what="the palette" onRestore={recovery.restore} onDiscard={recovery.discard} />
          )}
          <FeedbackNotice feedback={feedback ?? loadError} />
          {conflict?.kind === 'refused' && (
            <ConflictNotice what="palette" busy={setting.reloading} onReload={() => void reload()} />
          )}
          {!theme ? (
            !loadError && <Skeleton lines={2} />
          ) : (
            <div className="grid items-start gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              {conflict?.kind === 'reloaded' && (
                <div className="@3xl:col-span-2">
                  <ConflictPanel
                    lines={conflictLines}
                    onUse={setting.bringBackMine}
                    onDismiss={() => void dismissConflict()}
                  />
                </div>
              )}
              <Panel title="Colours">
                {COLOURS.map(({ key, label, help }) => {
                  const value = String(theme[key] ?? '')
                  const bad = !HEX.test(value)
                  return (
                    <div key={key} className="field">
                      <label className="field-label" htmlFor={`colour-${key}`}>
                        {label}
                      </label>
                      <div className="flex items-center gap-3">
                        <span className="swatch-input" style={{ background: bad ? 'transparent' : value }}>
                          <input
                            type="color"
                            aria-label={`${label}: pick`}
                            value={bad ? '#000000' : value.toLowerCase()}
                            disabled={setting.reloading}
                            onChange={(event) => setTheme((current) => ({ ...current, [key]: event.target.value.toUpperCase() }))}
                          />
                        </span>
                        <input
                          id={`colour-${key}`}
                          className="input input-mono max-w-[10em]"
                          value={value}
                          spellCheck={false}
                          disabled={setting.reloading}
                          aria-invalid={bad || undefined}
                          onChange={(event) => setTheme((current) => ({ ...current, [key]: event.target.value }))}
                        />
                      </div>
                      <p className={bad ? 'field-error' : 'field-help'}>
                        {bad ? 'A six-digit hex colour, like #FF6A4D.' : help}
                      </p>
                    </div>
                  )
                })}
              </Panel>
              {tokens && <ThemePreview tokens={tokens} />}
            </div>
          )}
        </div>
      </ScreenPreview>
    </>
  )
}

/** A card from the site, painted with the derived tokens: what visitors will see. */
function ThemePreview({ tokens }: { tokens: Record<string, string> }) {
  const t = (name: string) => tokens[name] ?? 'transparent'
  return (
    <Panel title="Preview" help="Painted with the derived tokens as you type.">
      <div
        className="grid gap-4 rounded-[var(--radius-lg)] p-6"
        style={{ background: t('--color-background'), color: t('--color-foreground') }}
      >
        <div className="grid gap-3 rounded-[var(--radius-lg)] p-5" style={{ background: t('--color-card') }}>
          <span className="label-mono" style={{ color: t('--color-muted-foreground') }}>
            Case study
          </span>
          <strong className="font-display text-heading-small uppercase">A headline in the display face</strong>
          <p className="m-0 text-body-small" style={{ color: t('--color-muted-foreground') }}>
            Body text in the muted tone, on a card lifted from the ground.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <span
              className="type-button inline-flex h-9 items-center rounded-[var(--radius-md)] px-4"
              style={{ background: t('--color-crimson-500'), color: t('--color-background') }}
            >
              Action
            </span>
            <span className="text-body-small underline" style={{ color: t('--color-crimson-400') }}>
              A link
            </span>
            <span className="mono inline-flex items-center gap-2" style={{ color: t('--color-cyan-400') }}>
              <span className="size-2 rounded-full" style={{ background: t('--color-cyan-500') }} />
              Live
            </span>
          </div>
        </div>
        {(['crimson', 'cyan'] as const).map((scale) => (
          <div key={scale} className="grid grid-cols-5 gap-1.5">
            {STEPS.map((step) => (
              <div key={step} className="grid gap-1">
                <span className="h-8 rounded-[var(--radius-sm)]" style={{ background: t(`--color-${scale}-${step}`) }} />
                <span className="mono" style={{ color: t('--color-muted-foreground'), fontSize: '0.625rem' }}>
                  {t(`--color-${scale}-${step}`)}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </Panel>
  )
}
