'use client'

import { useCallback, useMemo, useState } from 'react'
import { deriveThemeTokens, type Theme } from '@norav/content-schema'
import { useAdmin, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, PreviewButton, SaveState, type Feedback } from '../ui/feedback'
import { ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { useConfirm } from '../ui/confirm'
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

/**
 * The palette, as the three decisions it is built from. Everything else is
 * derived, and the preview runs the same derivation the publish will, as you
 * type, so what is shown is what the site will paint.
 */
export function ThemeScreen() {
  const { refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const setting = useSetting<Theme>('theme')
  const { value: theme, setValue: setTheme, saved, conflict, differences } = setting
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const loadError: Feedback | null = setting.loadFailed
    ? { kind: 'err', message: 'The palette did not load. Reload the page to try again.' }
    : null

  const valid = Boolean(theme && COLOURS.every(({ key }) => HEX.test(String(theme[key]))))
  const dirty = Boolean(theme && saved && COLOURS.some(({ key }) => theme[key] !== saved[key]))
  useUnsaved(dirty || conflict?.kind === 'reloaded')

  // A half-typed hex falls back to the saved colour, so the preview never blanks.
  const tokens = useMemo(() => {
    if (!theme) return null
    const safe = { ...theme }
    for (const { key } of COLOURS) {
      if (!HEX.test(String(safe[key]))) safe[key] = saved?.[key] ?? '#000000'
    }
    return deriveThemeTokens(safe)
  }, [theme, saved])

  const { save: saveSetting } = setting
  const save = useCallback(async () => {
    if (!theme || !valid) return
    setBusy(true)
    setFeedback(null)
    const outcome = await saveSetting()
    setBusy(false)
    if (outcome.ok) {
      setFeedback({ kind: 'ok', message: 'Saved. The site repaints with the next publish.' })
      void refreshPlan()
    } else if (!('stale' in outcome)) {
      setFeedback({ kind: 'err', message: outcome.message })
    }
  }, [theme, valid, saveSetting, refreshPlan])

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

  useSaveShortcut(() => void save(), dirty && valid && !busy)

  return (
    <>
      <ScreenBar crumbs={['Site', 'Theme']}>
        {theme && (
          <>
            <SaveState dirty={dirty} saving={busy} />
            <PreviewButton disabled={busy} />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void save()}
              disabled={busy || !dirty || !valid}
              title="Save (Ctrl/⌘ S)"
            >
              {busy ? 'Saving…' : 'Save'}
            </button>
          </>
        )}
      </ScreenBar>
      <div className="screen">
        <ScreenHead
          title="Theme"
          lede="Three colours. Both scales, the surfaces and the text tones are derived from them."
          aside={
            theme && (
              <HistoryButton
                target={{ type: 'settings', key: 'theme' }}
                label="Theme"
                current={theme}
                disabled={busy}
                onUse={(value, replacedAt) => {
                  setTheme(value)
                  setFeedback({ kind: 'warn', message: `The form holds the theme from before ${dateTime(replacedAt)}. Save to keep it.` })
                }}
              />
            )
          }
        />
        <FeedbackNotice feedback={feedback ?? loadError} />
        {conflict?.kind === 'refused' && (
          <ConflictNotice what="palette" busy={setting.reloading} onReload={() => void reload()} />
        )}
        {!theme ? (
          !loadError && <Skeleton lines={2} />
        ) : (
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            {conflict?.kind === 'reloaded' && (
              <div className="lg:col-span-2">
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
                          disabled={busy || setting.reloading}
                          onChange={(event) => setTheme({ ...theme, [key]: event.target.value.toUpperCase() })}
                        />
                      </span>
                      <input
                        id={`colour-${key}`}
                        className="input input-mono max-w-[10em]"
                        value={value}
                        spellCheck={false}
                        disabled={busy || setting.reloading}
                        aria-invalid={bad || undefined}
                        onChange={(event) => setTheme({ ...theme, [key]: event.target.value })}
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
