'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAtPath, setAtPath, type Locale } from '@norav/content-schema'
import { apiFetch, isStaleVersion, jsonInit } from '@/lib/api-client'
import { leafDifferences, refusal, reloaded, sameValue, unsavedText, type Difference, type HeldConflict } from '@/lib/draft-diff'
import { browserStore, differingDrafts, type StoredDraft } from '@/lib/local-drafts'
import { NOTHING_TO_SAVE, OFFLINE, SAVED, type SaveOutcome } from '@/lib/save-outcome'
import { useAutosave } from '../ui/autosave'
import { discardKept, useKeptDrafts } from '../ui/kept-drafts'
import { useStateRef } from '../ui/state-ref'

export type SettingConflict<T> = HeldConflict<T>

interface Loaded<T> {
  value: T
  version: string | null
  /** A translation's source-language value, beside the translation. */
  source?: T
  /** Whether the translation has been saved before. */
  exists?: boolean
}

interface SettingOptions<T> {
  /** The form's own check, before anything is sent: a reason to hold the save, or null. */
  problem?: (value: T) => string | null
  /** After a save that wrote something. */
  onSaved?: () => void
  /** A translation of the setting, rather than the setting: the profile's has one. */
  locale?: Locale
  /** More for the save to send, read as it is sent: whether the translation holds copied text. */
  extra?: () => Record<string, unknown>
}

const settingUrl = (key: string, locale?: Locale) =>
  `/api/admin/settings/${key}${locale ? `?locale=${encodeURIComponent(locale)}` : ''}`

async function fetchSetting<T>(key: string, locale?: Locale): Promise<Loaded<T> | null> {
  const response = await apiFetch(settingUrl(key, locale)).catch(() => null)
  if (!response?.ok) return null
  const body = await response.json().catch(() => null)
  if (!body?.data) return null
  return {
    value: body.data.value as T,
    version: body.data.version ?? null,
    ...(locale ? { source: body.data.source as T, exists: Boolean(body.data.exists) } : {}),
  }
}

/**
 * One `settings` row in an editor: the working copy, the saved one, and the
 * version the save is checked against. Edits save themselves once typing
 * pauses, and wait on this device until they do. A save from a stale tab is
 * refused; reloading puts the saved value in the form and keeps what was
 * typed beside it, a field at a time.
 */
export function useSetting<T>(key: string, { problem, onSaved, locale, extra }: SettingOptions<T> = {}) {
  const [value, valueRef, updateValue] = useStateRef<T | null>(null)
  const [saved, savedRef, updateSaved] = useStateRef<T | null>(null)
  const [version, versionRef, updateVersion] = useStateRef<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [loadFailed, setLoadFailed] = useState(false)
  const [conflict, conflictRef, setConflict] = useStateRef<SettingConflict<T> | null>(null)
  const [reloading, setReloading] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [kept, setKept] = useState<StoredDraft[]>([])
  const [source, setSource] = useState<T | null>(null)
  const [exists, setExists] = useState(true)
  const scope = useMemo(() => (locale ? ['setting', key, locale] : ['setting', key]), [key, locale])
  const options = useRef({ problem, onSaved, extra })
  useEffect(() => {
    options.current = { problem, onSaved, extra }
  }, [problem, onSaved, extra])

  useEffect(() => {
    void (async () => {
      const loaded = await fetchSetting<T>(key, locale)
      if (!loaded) {
        setLoadFailed(true)
        return
      }
      updateValue(loaded.value)
      updateSaved(loaded.value)
      updateVersion(loaded.version)
      setSource(loaded.source ?? null)
      setExists(loaded.exists ?? true)
      // A setting's scope also starts its translations': those drafts are for their own screen to offer.
      const isOwn = (draft: StoredDraft) => draft.scope.length === scope.length
      setKept(differingDrafts(browserStore(), scope, (draft) => !isOwn(draft) || !sameValue(draft.value, loaded.value)).filter(isOwn))
    })()
  }, [key, locale, scope, updateValue, updateSaved, updateVersion])

  const dirty = value !== null && saved !== null && !sameValue(value, saved)

  const edit = useCallback(
    (next: T | ((current: T) => T)) => {
      updateValue((current) => (current === null ? current : typeof next === 'function' ? (next as (c: T) => T)(current) : next))
      setRevision((count) => count + 1)
    },
    [updateValue],
  )

  const flush = useCallback(async (): Promise<SaveOutcome> => {
    const sent = valueRef.current
    if (sent === null || savedRef.current === null || sameValue(sent, savedRef.current)) return NOTHING_TO_SAVE
    // Refused for a stale version: sending again would only be refused again, until a reload.
    if (conflictRef.current?.kind === 'refused') return { kind: 'conflict' }
    const held = options.current.problem?.(sent)
    if (held) return { kind: 'refused', reason: held }

    const response = await apiFetch(
      settingUrl(key, locale),
      jsonInit('PUT', { ...options.current.extra?.(), version: versionRef.current, value: sent }),
    ).catch(() => null)
    if (!response) return OFFLINE
    const body = await response.json().catch(() => null)
    if (isStaleVersion(response, body)) {
      setConflict((current) => refusal(current))
      return { kind: 'conflict' }
    }
    if (!response.ok || !body?.data) {
      const refused: { path: string; message: string }[] = body?.error?.fields ?? []
      setFields(Object.fromEntries(refused.map((field) => [field.path, field.message])))
      return { kind: 'refused', reason: body?.error?.message ?? 'the server refused it' }
    }
    updateSaved(body.data.value)
    updateVersion(body.data.version ?? null)
    setExists(true)
    // What was typed while this was on its way stays, and is saved next.
    if (valueRef.current === sent) updateValue(body.data.value)
    setFields({})
    options.current.onSaved?.()
    return SAVED
  }, [key, locale, valueRef, savedRef, versionRef, conflictRef, setConflict, updateSaved, updateVersion, updateValue])

  const autosave = useAutosave({ dirty, revision, flush, paused: conflict?.kind === 'refused' })

  const entries = useMemo(() => {
    if (value === null || saved === null) return null
    const typed = unsavedText(conflict, value)
    if (typed && !sameValue(typed.text, value)) return [{ scope, value: typed.text, version: typed.version }]
    return dirty ? [{ scope, value, version }] : []
  }, [value, saved, dirty, scope, version, conflict])
  const { adopt } = useKeptDrafts(entries, undefined, kept)

  const recovery = useMemo(() => {
    const newest = kept[kept.length - 1]
    if (!newest) return null
    return {
      drafts: kept,
      restore: () => {
        adopt(kept)
        // Null is a version too: typed before there was a saved one, so it must be the first.
        updateVersion(newest.version === null ? null : String(newest.version))
        edit(newest.value as T)
        setKept([])
      },
      discard: () => {
        discardKept(kept)
        setKept([])
      },
    }
  }, [kept, adopt, edit, updateVersion])

  /** After a refused save: the saved value into the form, the typed one beside it. */
  const reload = useCallback(async (): Promise<boolean> => {
    const mine = valueRef.current
    const typedOver = versionRef.current
    if (mine === null) return false
    await autosave.idle()
    setReloading(true)
    const loaded = await fetchSetting<T>(key, locale)
    setReloading(false)
    if (!loaded) return false
    if (loaded.source !== undefined) setSource(loaded.source)
    setConflict((held) => reloaded(held, mine, loaded.value, typedOver))
    updateValue(loaded.value)
    updateSaved(loaded.value)
    updateVersion(loaded.version)
    return true
  }, [key, locale, valueRef, versionRef, autosave, updateValue, updateSaved, updateVersion])

  const differences: Difference[] =
    conflict?.kind === 'reloaded' && value !== null ? leafDifferences(conflict.mine, value) : []

  const bringBackMine = useCallback(
    (path: string) => {
      if (conflict?.kind !== 'reloaded') return
      edit((current) => setAtPath(current, path, getAtPath(conflict.mine, path)))
    },
    [conflict, edit],
  )

  const dismissConflict = useCallback(() => setConflict(null), [])

  return {
    value,
    edit,
    saved,
    /** For a translation: the source language's value, and whether the translation was ever saved. */
    source,
    exists,
    /** The saved version: it moves on with every save. */
    version,
    dirty,
    fields,
    loadFailed,
    conflict,
    reloading,
    differences,
    autosave,
    recovery,
    reload,
    bringBackMine,
    dismissConflict,
  }
}
