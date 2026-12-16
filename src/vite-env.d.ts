/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional sink for Core Web Vitals in production; unset = reporting disabled. */
  readonly VITE_WEB_VITALS_ENDPOINT?: string
  /**
   * Origin of the CMS (https://cms.norav.dev). Unset = the site renders the
   * snapshot baked into the bundle and never calls out.
   */
  readonly VITE_CMS_URL?: string
}

/** The baked copy as chunks (vite-content-plugin.ts): a language's shell, or one of its pages. */
declare module 'virtual:baked-content/*' {
  import type { Snapshot, SnapshotPage } from '@norav/content-schema'
  const snapshot: Snapshot
  export default snapshot
  /** The shell's: each page's own chunk, by slug. */
  export const pages: Record<string, () => Promise<{ default: SnapshotPage }>>
}
