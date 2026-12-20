import { ContactGlyph } from '@/components/ui/ContactGlyph'
import type { ContactLink } from '@/content/contacts'

/**
 * Ways to reach me as bare icons, each named by its link and its tooltip: the footer's and the
 * contact block's (owner, 2026-12-20). No frame shows the 44 px target's edge, so the margins
 * take back the 12 px round each mark: the marks, not the targets, keep the column's line and
 * the space above and below. `className` gives the colours.
 */
export function ContactIcons({ links, className }: { links: ContactLink[]; className: string }) {
  return (
    <ul className="-m-3 flex flex-wrap">
      {links.map(({ kind, href, label }) => {
        const away = kind !== 'email'
        return (
          <li key={kind}>
            <a
              href={href}
              target={away ? '_blank' : undefined}
              rel={away ? 'noopener noreferrer' : undefined}
              aria-label={label}
              title={label}
              className={`press inline-flex h-11 w-11 items-center justify-center rounded-md transition-colors duration-quick ${className}`}
            >
              <ContactGlyph kind={kind} />
            </a>
          </li>
        )
      })}
    </ul>
  )
}
