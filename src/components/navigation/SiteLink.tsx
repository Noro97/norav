import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useContent } from '@/content/ContentProvider'
import { rendersHere } from '@/content/address'

interface SiteLinkProps {
  href: string
  className: string
  children: ReactNode
}

/** A page this app draws stays in the app; the CV, the Lab, the other language and anything off-site go to the browser. */
export function SiteLink({ href, className, children }: SiteLinkProps) {
  const { snapshot, locale, isPreview } = useContent()
  const path = href.split(/[?#]/)[0] ?? ''
  const inApp = href.startsWith('/') && !href.startsWith('//') && rendersHere(path, snapshot, locale, isPreview)
  return inApp ? (
    <Link to={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className}>
      {children}
    </a>
  )
}
