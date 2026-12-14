import type { Locale } from '@norav/content-schema'
import { Notice } from '../ui/feedback'

/**
 * How many fields the registry would refuse, above the form. Each field says
 * what is wrong beside it; a problem with no field of its own (the path is
 * empty) is spelled out here instead.
 */
export function IssueNotice({
  issues,
  what,
  locale,
  sourceLocale,
}: {
  issues: Record<string, string>
  what: 'section' | 'row'
  locale: Locale
  sourceLocale: Locale
}) {
  const count = Object.keys(issues).length
  if (count === 0) return null
  const unplaced = issues[''] ? ` ${issues['']}` : ''
  const where = locale !== sourceLocale ? ` in ${locale.toUpperCase()}` : ''
  return (
    <Notice kind="warn">
      {count === 1 ? 'One field needs' : `${count} fields need`} a fix before this {what} can be published{where}.
      Each says what, beside it.{unplaced}
    </Notice>
  )
}
