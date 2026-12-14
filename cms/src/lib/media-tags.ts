/**
 * What a tag may be. Plain data and no imports, because the tag field checks a
 * tag before it sends it and the server checks it again.
 */

/** Lower case, letters, digits, spaces and dashes, 1 to 40 of them. */
export const TAG = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,39}$/u

export function normalizeTag(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}
