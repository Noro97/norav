/**
 * react-i18next imports useSyncExternalStore from `use-sync-external-store/shim`,
 * written for React before 18. Under React 19 the shim hands back React's own
 * hook, on the server as in the browser, yet its fallback still cost the entry
 * 0.4 KB gzip. vite.config.ts points that import here instead.
 */
export { useSyncExternalStore } from 'react'
