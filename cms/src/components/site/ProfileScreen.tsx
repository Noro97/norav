'use client'

import { useCallback, useEffect, useState } from 'react'
import { PROFILE_FORM, setAtPath, SOURCE_LOCALE, type Profile } from '@norav/content-schema'
import { useAdmin, useUnsaved } from '../shell/admin-context'
import { FeedbackNotice, PreviewButton, SaveState, type Feedback } from '../ui/feedback'
import { ScreenBar, ScreenHead, Skeleton, useSaveShortcut } from '../ui/screen'
import { BlockForm } from '../form/BlockForm'

/**
 * The facts about the owner: title, years, employers, numbers. One `settings`
 * row, read by the page shell, the JSON-LD and the terminal, so it's corrected
 * here once. Nothing is live until the next publish, and a shared link's card
 * only changes with the site's rebuild that publish starts.
 */
export function ProfileScreen() {
  const { refreshPlan } = useAdmin()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [saved, setSaved] = useState<Profile | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  useEffect(() => {
    void (async () => {
      const response = await fetch('/api/admin/settings/profile').catch(() => null)
      if (!response?.ok) {
        setFeedback({ kind: 'err', message: 'The profile did not load. Reload to try again.' })
        return
      }
      const body = await response.json()
      setProfile(body.data.value)
      setSaved(body.data.value)
    })()
  }, [])

  const dirty = Boolean(profile && saved && JSON.stringify(profile) !== JSON.stringify(saved))
  useUnsaved(dirty)

  const save = useCallback(async () => {
    if (!profile) return
    setBusy(true)
    setFeedback(null)
    setErrors({})
    const response = await fetch('/api/admin/settings/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    }).catch(() => null)
    const body = await response?.json().catch(() => null)
    setBusy(false)
    if (!response?.ok) {
      const fields: { path: string; message: string }[] = body?.error?.fields ?? []
      setErrors(Object.fromEntries(fields.map((field) => [field.path, field.message])))
      setFeedback({ kind: 'err', message: body?.error?.message ?? 'Save failed.' })
      return
    }
    setSaved(body.data.value)
    setProfile(body.data.value)
    setFeedback({ kind: 'ok', message: 'Saved. It goes live with the next publish.' })
    void refreshPlan()
  }, [profile, refreshPlan])

  useSaveShortcut(() => void save(), dirty && !busy)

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
          lede={
            <>
              The facts the page metadata, the structured data and the terminal read. Change{' '}
              <span className="mono">docs/plan/facts.md</span> first: it is the review record.
            </>
          }
        />
        <FeedbackNotice feedback={feedback} />
        {!profile ? (
          !feedback && <Skeleton lines={3} />
        ) : (
          <BlockForm
            fields={PROFILE_FORM}
            content={profile as unknown as Record<string, unknown>}
            settings={{}}
            errors={errors}
            disabled={busy}
            locale={SOURCE_LOCALE}
            sourceLocale={SOURCE_LOCALE}
            onChange={(_source, path, value) => setProfile((current) => setAtPath(current, path, value))}
          />
        )}
      </div>
    </>
  )
}
