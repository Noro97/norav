'use client'

import { useCallback, useEffect, useState } from 'react'
import { isVideo } from '@/lib/media-types'
import { uploadMedia } from '@/lib/upload-media'

export interface MediaItem {
  id: string
  url: string
  mime: string
  width: number | null
  height: number | null
  size_bytes: string | null
  alt: Record<string, string>
  created_at?: string
  /** Blocks and entries whose content names this file. */
  usedBy?: string[]
}

export type MediaKind = 'image' | 'video' | 'document'

export function mediaKind(item: Pick<MediaItem, 'mime'>): MediaKind {
  if (isVideo(item.mime)) return 'video'
  return item.mime.startsWith('image/') ? 'image' : 'document'
}

/** What a file is called on screen: its description, else the name it was stored under. */
export function mediaName(item: MediaItem): string {
  const alt = Object.values(item.alt ?? {}).find(Boolean)
  if (alt) return alt
  const tail = decodeURIComponent(item.url.split('?')[0]?.split('/').pop() ?? '')
  return tail || 'Untitled'
}

export interface Upload {
  name: string
  percent: number
}

/** The library's files, and a way to add to it. Shared by the Media screen and the picker. */
export function useMediaLibrary() {
  const [items, setItems] = useState<MediaItem[] | null>(null)
  const [storage, setStorage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [upload, setUpload] = useState<Upload | null>(null)

  const load = useCallback(async () => {
    const response = await fetch('/api/admin/media').catch(() => null)
    if (!response?.ok) {
      setError('The library did not load. Reload to try again.')
      setItems((current) => current ?? [])
      return
    }
    const body = await response.json()
    setItems(body.data.media)
    setStorage(body.data.storage)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  /** Sends the files one by one; stops at the first refusal and says why. Returns the ok count. */
  const add = useCallback(
    async (files: FileList | File[] | null, replaces?: string) => {
      const list = files ? Array.from(files) : []
      let done = 0
      let repointed = 0
      setError(null)
      for (const file of list) {
        setUpload({ name: file.name, percent: 0 })
        const result = await uploadMedia(file, {
          storage,
          replaces,
          onProgress: (percent) => setUpload({ name: file.name, percent }),
        })
        if (!result.ok) {
          setError(result.message)
          break
        }
        done += 1
        repointed += result.repointed ?? 0
      }
      setUpload(null)
      await load()
      return { done, repointed }
    },
    [storage, load],
  )

  return { items, storage, error, setError, upload, add, reload: load }
}
