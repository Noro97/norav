/**
 * What an audit row is about, and how the audit log says it in a sentence.
 * Shared by the route, which filters by kind in SQL, and the screen.
 */

export const AUDIT_KINDS = ['content', 'publish', 'media', 'auth'] as const
export type AuditKind = (typeof AUDIT_KINDS)[number]

/**
 * The actions each kind covers, as SQL LIKE patterns, so an action added
 * later under a known prefix is filed without touching this list.
 */
export const KIND_PATTERNS: Record<AuditKind, string[]> = {
  content: ['block.%', 'entry.%', 'page.%', 'post.%', 'settings.%', 'drafts.%', 'publication.copy', 'preview.%', 'translation.%', 'redirect.%'],
  publish: ['publish', 'publish.%', 'publication.restore', 'schedule.%'],
  media: ['media.%'],
  auth: ['auth.%'],
}

/** A failed audit write is about the action it failed to record. */
export function effectiveAction(action: string, diff: unknown): string {
  if (action !== 'audit.failed') return action
  const inner = (diff as { action?: unknown } | null)?.action
  return typeof inner === 'string' ? inner : action
}

function likeToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*')
  return new RegExp(`^${escaped}$`)
}

const MATCHERS = AUDIT_KINDS.map((kind) => [kind, KIND_PATTERNS[kind].map(likeToRegExp)] as const)

export function kindOf(action: string, diff?: unknown): AuditKind | null {
  const effective = effectiveAction(action, diff)
  return MATCHERS.find(([, patterns]) => patterns.some((pattern) => pattern.test(effective)))?.[0] ?? null
}

/** Rows that record something that went wrong, shown with a warning. */
export const PROBLEM_ACTIONS = ['audit.failed', 'media.purge.failed', 'auth.login.failed', 'auth.password.failed']

const VERBS: Record<string, string> = {
  'block.create': 'Added a section',
  'block.update': 'Saved a section',
  'block.delete': 'Deleted a section',
  'block.reorder': 'Reordered sections',
  'entry.create': 'Added a row',
  'entry.update': 'Saved a row',
  'entry.delete': 'Deleted a row',
  'entry.reorder': 'Reordered rows',
  'page.create': 'Created a page',
  'page.update': 'Saved page settings',
  'page.delete': 'Deleted a page',
  'page.trash': 'Moved a page to the trash',
  'page.restore': 'Took a page out of the trash',
  'page.purge': 'Deleted a page for good',
  'page.duplicate': 'Duplicated a page',
  'redirect.create': 'Added a redirect',
  'redirect.update': 'Changed a redirect',
  'redirect.delete': 'Removed a redirect',
  'post.create': 'Started a post',
  'post.update': 'Saved a post',
  'post.delete': 'Deleted a post',
  'settings.update': 'Saved settings',
  'translation.review': 'Marked a translation reviewed',
  'drafts.discard': 'Discarded drafts',
  'publication.copy': 'Copied an old version into the drafts',
  'preview.create': 'Opened a preview',
  publish: 'Published the site',
  'publish.pages': 'Published some pages',
  'publication.restore': 'Restored an old version',
  'schedule.create': 'Scheduled a publish',
  'schedule.move': 'Moved a scheduled publish',
  'schedule.cancel': 'Cancelled a scheduled publish',
  'media.upload': 'Uploaded a file',
  'media.replace': 'Replaced a file',
  'media.describe': 'Described a file',
  'media.trash': 'Moved a file to the trash',
  'media.restore': 'Took files out of the trash',
  'media.delete': 'Deleted files for good',
  'media.tag': 'Tagged files',
  'media.purge.failed': 'A retired file could not be deleted from storage',
  'auth.login': 'Signed in',
  'auth.login.failed': 'A sign-in failed',
  'auth.logout': 'Signed out',
  'auth.password.change': 'Changed the password',
  'auth.password.failed': 'A wrong current password was typed',
  'auth.session.revoke': 'Ended a session',
  'auth.session.revoke-others': 'Signed out everywhere else',
  'auth.2fa.enable': 'Turned on two-factor sign-in',
  'auth.2fa.disable': 'Turned off two-factor sign-in',
  'auth.2fa.recovery-codes': 'Made new recovery codes',
  'auth.recovery.used': 'Used up a recovery code',
}

type Detail = Record<string, unknown> | null

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** The row in one sentence: what happened, and the one fact that says the most about it. */
export function describeAudit(action: string, diff: unknown): string {
  const detail = (diff && typeof diff === 'object' ? diff : null) as Detail
  if (action === 'audit.failed') {
    return `An audit record could not be written${detail?.action ? ` for ${String(detail.action)}` : ''}`
  }
  const verb = VERBS[action] ?? action
  const version = typeof detail?.version === 'number' ? ` as v${detail.version}` : ''

  switch (action) {
    case 'publish':
    case 'publish.pages':
      return `${verb}${version}`
    case 'publication.restore':
      return typeof detail?.restoredFrom === 'number' ? `${verb}, v${detail.restoredFrom}${version}` : `${verb}${version}`
    case 'auth.login.failed':
      return detail?.stage === 'code'
        ? `A sign-in failed at the code${detail.method === 'recovery' ? ' (recovery code)' : ''}`
        : `A sign-in failed: wrong password${detail?.email ? ` for ${String(detail.email)}` : ''}`
    case 'auth.login':
      return detail?.method === 'recovery' ? 'Signed in with a recovery code' : detail?.method === 'totp' ? 'Signed in with a code' : verb
    case 'auth.recovery.used':
      return typeof detail?.remaining === 'number' ? `${verb}, ${plural(detail.remaining, 'recovery code')} left` : verb
    case 'auth.session.revoke-others':
    case 'auth.password.change':
      return typeof detail?.signedOut === 'number' ? `${verb}, ${plural(detail.signedOut, 'session')} ended` : verb
    case 'media.tag':
    case 'media.trash':
    case 'media.restore':
      return Array.isArray(detail?.ids) && detail.ids.length !== 1 ? `${verb}: ${plural(detail.ids.length, 'file')}` : verb
    case 'block.reorder':
    case 'entry.reorder':
      return typeof detail?.count === 'number' ? `${verb}, ${plural(detail.count, 'item')}` : verb
    default:
      return verb
  }
}
