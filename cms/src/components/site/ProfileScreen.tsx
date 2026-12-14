'use client'

import { useCallback, useState } from 'react'
import { PROFILE_FORM, setAtPath, SOURCE_LOCALE, type Profile } from '@norav/content-schema'
import { fieldLabel } from '@/lib/draft-diff'
import { useAdmin, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, PreviewButton, SaveState, type Feedback } from '../ui/feedback'
import { ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { useConfirm } from '../ui/confirm'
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
  const setting = useSetting<Profile>('profile')
  const { value: profile, setValue: setProfile, saved, conflict, differences, save: saveSetting } = setting
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const loadError: Feedback | null = setting.loadFailed
    ? { kind: 'err', message: 'The profile did not load. Reload the page to try again.' }
    : null

  const dirty = Boolean(profile && saved && JSON.stringify(profile) !== JSON.stringify(saved))
  useUnsaved(dirty || conflict?.kind === 'reloaded')

  const save = useCallback(async () => {
    if (!profile) return
    setBusy(true)
    setFeedback(null)
    setErrors({})
    const outcome = await saveSetting()
    setBusy(false)
    if (outcome.ok) {
      setFeedback({ kind: 'ok', message: 'Saved. It goes live with the next publish.' })
      void refreshPlan()
    } else if (!('stale' in outcome)) {
      setErrors(outcome.fields)
      setFeedback({ kind: 'err', message: outcome.message })
    }
  }, [profile, saveSetting, refreshPlan])

  useSaveShortcut(() => void save(), dirty && !busy)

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
      <ScreenBar crumbs={['Site', 'Profile']}>
        {profile && (
          <>
            <SaveState dirty={dirty} saving={busy} />
            <PreviewButton disabled={busy} />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void save()}
              disabled={busy || !dirty}
              title="Save (Ctrl/⌘ S)"
            >
              {busy ? 'Saving…' : 'Save'}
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
                disabled={busy}
                onUse={(value, replacedAt) => {
                  setProfile(value)
                  setFeedback({ kind: 'warn', message: `The form holds the profile from before ${dateTime(replacedAt)}. Save to keep it.` })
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
            disabled={busy || setting.reloading}
            locale={SOURCE_LOCALE}
            sourceLocale={SOURCE_LOCALE}
            onChange={(_source, path, value) => setProfile((current) => setAtPath(current, path, value))}
          />
        )}
      </div>
    </>
  )
}
