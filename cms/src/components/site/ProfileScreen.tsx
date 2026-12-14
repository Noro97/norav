'use client'

import { useCallback, useState } from 'react'
import { PROFILE_FORM, setAtPath, SOURCE_LOCALE, type Profile } from '@norav/content-schema'
import { fieldLabel } from '@/lib/draft-diff'
import { useAdmin } from '../shell/admin-context'
import { FeedbackNotice, SaveState, type Feedback } from '../ui/feedback'
import { ROOT_SLUG } from '@/lib/pages'
import { PreviewToggle } from '../preview/PreviewSplit'
import { ScreenPreview } from '../preview/ScreenPreview'
import { ScreenBar, ScreenHead, Skeleton } from '../ui/screen'
import { useConfirm } from '../ui/confirm'
import { RecoveryBanner } from '../ui/kept-drafts'
import { useDocumentScreen } from '../ui/use-document-screen'
import { BlockForm } from '../form/BlockForm'
import { ConflictNotice, ConflictPanel } from '../form/ConflictPanel'
import { useSetting } from './use-setting'
import { HistoryButton } from '../admin/HistoryDrawer'
import { dateTime } from '@/lib/format'

/**
 * The facts about the owner: title, years, employers, numbers. One `settings`
 * row, read by the page shell, the JSON-LD and the terminal, so it's corrected
 * here once. Nothing is live until the next publish, and a shared link's card
 * only changes with the site's rebuild that publish starts.
 */
export function ProfileScreen() {
  const { refreshPlan } = useAdmin()
  const confirm = useConfirm()
  const onSaved = useCallback(() => void refreshPlan(), [refreshPlan])
  const setting = useSetting<Profile>('profile', { onSaved })
  const { value: profile, edit: setProfile, conflict, differences, dirty, autosave, recovery, fields: errors } = setting
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const loadError: Feedback | null = setting.loadFailed
    ? { kind: 'err', message: 'The profile did not load. Reload the page to try again.' }
    : null

  const saveAll = useDocumentScreen({ autosave, dirty, held: conflict?.kind === 'reloaded' })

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
            aside={
              profile && (
                <HistoryButton
                  target={{ type: 'settings', key: 'profile' }}
                  label="Profile"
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
            <BlockForm
              fields={PROFILE_FORM}
              content={profile as unknown as Record<string, unknown>}
              settings={{}}
              errors={errors}
              disabled={setting.reloading}
              locale={SOURCE_LOCALE}
              sourceLocale={SOURCE_LOCALE}
              onChange={(_source, path, value) => setProfile((current) => setAtPath(current, path, value))}
            />
          )}
        </div>
      </ScreenPreview>
    </>
  )
}
