'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getAtPath, PROFILE_FORM, setAtPath, type Locale, type Profile } from '@norav/content-schema'
import { fieldLabel } from '@/lib/draft-diff'
import { copiedFields, withoutCopied } from '@/lib/page-drafts'
import { useAdmin } from '../shell/admin-context'
import { FeedbackNotice, Notice, SaveState, type Feedback } from '../ui/feedback'
import { ROOT_SLUG } from '@/lib/pages'
import { PreviewToggle } from '../preview/PreviewSplit'
import { ScreenPreview } from '../preview/ScreenPreview'
import { LocalePanel, LocaleSwitch, localeTabId, ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { CopyIcon } from '../ui/icons'
import { ReviewBar } from '../translations/ReviewBar'
import { useSideBySide } from '../translations/side-by-side'
import { useReview } from '../translations/use-review'
import { useConfirm } from '../ui/confirm'
import { UNDO_WINDOW, useToast } from '../ui/toast'
import { RecoveryBanner } from '../ui/kept-drafts'
import { useDocumentScreen } from '../ui/use-document-screen'
import { BlockForm } from '../form/BlockForm'
import { ConflictNotice, ConflictPanel } from '../form/ConflictPanel'
import { useSetting } from './use-setting'
import { HistoryButton } from '../admin/HistoryDrawer'
import { dateTime } from '@/lib/format'

const PANEL_ID = 'profile-fields'

/**
 * The facts about the owner: title, years, employers, numbers. One `settings`
 * row, read by the page shell, the JSON-LD and the terminal, so it's corrected
 * here once. Nothing is live until the next publish, and a shared link's card
 * only changes with the site's rebuild that publish starts.
 *
 * The words a reader sees have a translation, kept beside the row; the rest
 * is the same in every language and is edited in the source.
 */
export function ProfileScreen() {
  const { sourceLocale, revealing, revealed } = useAdmin()
  // Opened from the Translations screen, it starts in that language rather than loading English first.
  const [locale, setLocale] = useState<Locale>(() =>
    revealing?.kind === 'profile' ? (revealing.locale ?? sourceLocale) : sourceLocale,
  )
  // Switched with the language tabs: the new editor takes focus back to them.
  const [switched, setSwitched] = useState(false)

  // The Translations screen opens the profile in a language.
  useEffect(() => {
    if (revealing?.kind !== 'profile') return
    setLocale(revealing.locale ?? sourceLocale)
    revealed()
  }, [revealing, sourceLocale, revealed])

  // Each language is its own document, saved before the other opens.
  return (
    <ProfileEditor
      key={locale}
      locale={locale}
      focusTab={switched}
      onLocale={(next) => {
        setSwitched(true)
        setLocale(next)
      }}
    />
  )
}

function ProfileEditor({ locale, focusTab, onLocale }: { locale: Locale; focusTab: boolean; onLocale: (next: Locale) => void }) {
  const { refreshPlan, locales, sourceLocale } = useAdmin()
  const confirm = useConfirm()
  const toast = useToast()
  const translating = locale !== sourceLocale
  const onSaved = useCallback(() => void refreshPlan(), [refreshPlan])
  // Fields holding text copied from the source, saved as behind it until translated.
  const [copied, setCopied] = useState<string[]>([])
  const copiedRef = useRef(copied)
  useEffect(() => {
    copiedRef.current = copied
  }, [copied])
  const extra = useCallback(() => (copiedRef.current.length > 0 ? { stale: true } : {}), [])
  const setting = useSetting<Profile>('profile', { onSaved, ...(translating ? { locale, extra } : {}) })
  const { value: profile, edit: setProfile, conflict, differences, dirty, autosave, recovery, fields: errors } = setting
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [sideBySide, setSideBySide] = useSideBySide()
  const review = useReview(translating ? { type: 'setting', id: 'profile' } : null, locale, sourceLocale, setting.version)
  const source = setting.source as Record<string, unknown> | null
  const loadError: Feedback | null = setting.loadFailed
    ? { kind: 'err', message: 'The profile did not load. Reload the page to try again.' }
    : null

  const saveAll = useDocumentScreen({ autosave, dirty, held: conflict?.kind === 'reloaded' })
  // The fields hold still while the language switches, so nothing typed during the save is left behind.
  const [switching, setSwitching] = useState(false)

  useEffect(() => {
    if (focusTab) document.getElementById(localeTabId(PANEL_ID, locale))?.focus()
  }, [focusTab, locale])

  async function switchLocale(next: Locale) {
    if (next === locale || switching) return
    setSwitching(true)
    const saved = (await autosave.saveNow()).kind === 'saved'
    setSwitching(false)
    if (!saved) {
      setFeedback({ kind: 'err', message: `The ${locale.toUpperCase()} edits did not save, so the language stays. Save, then switch.` })
      return
    }
    onLocale(next)
  }

  function copyFromSource(path?: string) {
    if (!source || !profile) return
    if (path) {
      setProfile((current) => setAtPath(current, path, getAtPath(source, path)))
      setCopied((marks) => [...(withoutCopied(marks, path) ?? []), path])
      return
    }
    const before = { profile, copied }
    setProfile(source as unknown as Profile)
    setCopied(copiedFields(PROFILE_FORM))
    toast.show({
      message: `The ${locale.toUpperCase()} fields now hold the ${sourceLocale.toUpperCase()} text.`,
      action: {
        label: 'Undo',
        run: () => {
          setProfile(before.profile)
          setCopied(before.copied)
        },
      },
      duration: UNDO_WINDOW,
    })
  }

  async function reload() {
    setFeedback(null)
    if (!(await setting.reload())) {
      setFeedback({ kind: 'err', message: 'The saved profile did not load. Try again.' })
    }
  }

  async function dismissConflict() {
    if (differences.length > 0) {
      const sure = await confirm({
        title: 'Discard your text?',
        body: 'What you had typed and not brought back is gone once this closes.',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep it',
        danger: true,
      })
      if (!sure) return
    }
    setting.dismissConflict()
  }

  const conflictLines = differences.map((difference) => ({
    key: difference.path,
    label: fieldLabel(PROFILE_FORM, difference.path),
    mine: difference.mine,
  }))

  return (
    <>
      <ScreenPreview ask={{ page: ROOT_SLUG }} saved={setting.saved}>
        <ScreenBar crumbs={['Site', 'Profile']}>
          {profile && (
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
        <div className="screen" style={{ maxWidth: 880 }}>
          <ScreenHead
            title="Profile"
            meta={
              <>
                <LocaleSwitch
                  locales={locales}
                  locale={locale}
                  panelId={PANEL_ID}
                  stale={(code) => code === locale && review.review?.cell.state === 'stale'}
                  unsaved={(code) => code === locale && dirty}
                  onChange={(next) => void switchLocale(next)}
                />
                {translating && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => copyFromSource()}
                    disabled={!source || setting.reloading}
                    title={`Replace the ${locale.toUpperCase()} text with the ${sourceLocale.toUpperCase()}, marked as needing a translation`}
                  >
                    <CopyIcon />
                    Copy all from {sourceLocale.toUpperCase()}
                  </button>
                )}
              </>
            }
            aside={
              profile && (
                <HistoryButton
                  target={{ type: 'settings', key: 'profile', ...(translating ? { locale } : {}) }}
                  label={translating ? `Profile, ${locale.toUpperCase()}` : 'Profile'}
                  current={profile}
                  disabled={autosave.status.saving}
                  onUse={(value, replacedAt) => {
                    setProfile(value)
                    setFeedback({ kind: 'warn', message: `The form holds the profile from before ${dateTime(replacedAt)}. It saves on its own.` })
                  }}
                />
              )
            }
            lede={
              <>
                The facts the page metadata, the structured data and the terminal read. Change{' '}
                <span className="mono">docs/plan/facts.md</span> first: it is the review record.
              </>
            }
          />
          {recovery && (
            <RecoveryBanner drafts={recovery.drafts} what="the profile" onRestore={recovery.restore} onDiscard={recovery.discard} />
          )}
          <FeedbackNotice feedback={feedback ?? loadError} />
          {conflict?.kind === 'refused' && (
            <ConflictNotice what="profile" busy={setting.reloading} onReload={() => void reload()} />
          )}
          {conflict?.kind === 'reloaded' && (
            <ConflictPanel lines={conflictLines} onUse={setting.bringBackMine} onDismiss={() => void dismissConflict()} />
          )}
          {!profile ? (
            !loadError && <Skeleton lines={3} />
          ) : (
            <LocalePanel id={PANEL_ID} locale={locale} className="grid gap-5">
              {translating && (
                <ReviewBar
                  state={review}
                  locale={locale}
                  sourceLocale={sourceLocale}
                  sideBySide={sideBySide}
                  onSideBySide={setSideBySide}
                  busy={setting.reloading}
                  flush={async () => (await autosave.saveNow()).kind === 'saved'}
                  onReviewed={() => {
                    setCopied([])
                    void refreshPlan()
                  }}
                />
              )}
              {translating && !setting.exists && (
                <Notice kind="warn">
                  No {locale.toUpperCase()} text yet. The fields start from {sourceLocale.toUpperCase()}; what you type here
                  becomes the {locale.toUpperCase()} version.
                </Notice>
              )}
              {translating && copied.length > 0 && (
                <Notice kind="warn">
                  Some fields hold the {sourceLocale.toUpperCase()} text. They count as behind {sourceLocale.toUpperCase()} until
                  you translate them.
                </Notice>
              )}
              <BlockForm
                fields={PROFILE_FORM}
                content={profile as unknown as Record<string, unknown>}
                settings={{}}
                errors={errors}
                disabled={setting.reloading || switching}
                locale={locale}
                sourceLocale={sourceLocale}
                onChange={(_source, path, value) => {
                  setProfile((current) => setAtPath(current, path, value))
                  if (translating) setCopied((marks) => withoutCopied(marks, path) ?? [])
                }}
                onCopyFromSource={translating ? copyFromSource : undefined}
                copied={copied}
                compare={
                  translating && sideBySide && source
                    ? { content: source, base: review.review?.cell.state === 'stale' ? review.review.base : null }
                    : undefined
                }
              />
            </LocalePanel>
          )}
        </div>
      </ScreenPreview>
    </>
  )
}
