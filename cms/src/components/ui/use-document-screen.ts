'use client'

import { useCallback, useMemo } from 'react'
import { useScreenCommands, useUnsaved, type ScreenCommands } from '../shell/admin-context'
import type { Autosave } from './autosave'
import { openPreview } from './feedback'
import { useSaveShortcut } from './screen'

/**
 * What every screen that edits one thing (the theme, the profile, a post)
 * tells the shell: it holds unsaved edits, how to save them before leaving,
 * and that ⌘S, the palette's "Save all" and P mean this screen.
 */
export function useDocumentScreen({
  autosave,
  dirty,
  held,
  previewSlug,
  extra,
}: {
  autosave: Autosave
  dirty: boolean
  /** Text kept beside the form after a reload: leaving would lose what wasn't brought back. */
  held: boolean
  previewSlug?: string
  extra?: ScreenCommands
}) {
  const { saveNow } = autosave
  const saveBeforeLeaving = useCallback(async () => (await saveNow()).kind === 'saved' && !held, [saveNow, held])
  useUnsaved(dirty || held, saveBeforeLeaving)

  const saveAll = useCallback(() => void saveNow(), [saveNow])
  useSaveShortcut(saveAll, true)

  const commands = useMemo(
    () => ({ saveAll, preview: () => void openPreview(previewSlug), ...extra }),
    [saveAll, previewSlug, extra],
  )
  useScreenCommands(commands)
  return saveAll
}
