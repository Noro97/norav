import { extname } from 'node:path'

/**
 * What a downloaded file is called: its name in the library, made safe for a
 * file system, with the extension the store gave it. A file with no name keeps
 * the store's key.
 */
export function downloadName(name: string, storageKey: string): string {
  const extension = extname(storageKey).toLowerCase()
  const safe = name
    .normalize('NFC')
    .replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120)
  if (!safe) return storageKey
  return safe.toLowerCase().endsWith(extension) ? safe : `${safe}${extension}`
}
