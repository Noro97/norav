import type { Profile } from '@norav/content-schema'

export type ContactKind = 'email' | 'github' | 'linkedin' | 'telegram'

export interface ContactLink {
  kind: ContactKind
  href: string
  /** A brand's own name, the same in every language; for the address, the address. */
  label: string
}

/**
 * The address and the profiles, from the published profile (Settings → Profile): the one
 * place the footer, /contact and /about read them from, so changing a link there changes
 * it on every page (owner, 2026-12-16). Telegram is optional in the profile.
 */
export function contactLinks(profile: Profile): ContactLink[] {
  const { github, linkedin, telegram } = profile.links
  const links: ContactLink[] = [
    { kind: 'email', href: `mailto:${profile.email}`, label: profile.email },
    { kind: 'github', href: github, label: 'GitHub' },
    { kind: 'linkedin', href: linkedin, label: 'LinkedIn' },
  ]
  return telegram ? [...links, { kind: 'telegram', href: telegram, label: 'Telegram' }] : links
}
