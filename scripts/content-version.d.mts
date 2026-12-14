export interface ContentVersion {
  version: number | null
  checksum: string | null
  publishedAt: string | null
}
export const CONTENT_VERSION_FILE: string
export function contentVersion(snapshot: unknown): ContentVersion
