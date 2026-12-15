import { z } from 'zod'
import { defineCollection } from '../define-collection'

export const NAV_PLACEMENTS = ['both', 'header', 'footer'] as const
export type NavPlacement = (typeof NAV_PLACEMENTS)[number]

/**
 * The menu, as content.
 *
 * It used to be a list in the site's code with its labels in i18n, which meant
 * the one part of the site that describes the pages could not be edited beside
 * them: adding a page took a deploy to make it reachable.
 *
 * An item points at a page by slug and never at a URL. That is the whole design
 * decision. A stored "/work/merch" would look identical until the day someone
 * renamed the page, at which point the menu would go on pointing at nothing and
 * nobody would find out until a reader complained — so the address is derived,
 * and renaming a page repoints the items that name it.
 *
 * An item is a page and nothing finer. It used to carry a section too, from
 * when the site was one long page and the menu scrolled to sections by hash;
 * each of those is a page now, so the page is the whole address. Entries saved
 * before that still hold the old `anchor` key — 0031 removes it, and the site
 * ignores it until then.
 *
 * `external` wins when set, for the links that leave: a CV, a profile, a repo.
 * A full URL opens in a new tab. A path on this domain that the site's router
 * may have no page for, like /lab/ (English only: vercel.json sends /ru/lab
 * there), loads in the same tab and is written as it is in every language.
 *
 * `placement` says where an item is listed: the menu at the top, the footer,
 * or both. Footer only suits a page worth a link from every page that isn't
 * worth a place in a three-item menu yet; Writing, with one post, was the
 * first. Rows saved before A6 hold `footerOnly` instead, which 0063 copied into
 * `placement` and the site still reads when `placement` is absent, so every
 * older version draws the menu it always did.
 */
const data = z.object({
  /** Slug of the page this points at. Empty when `external` is set. */
  page: z.string().max(120),
  /** A full URL, or a path the site's router doesn't serve, like /lab/. Takes precedence over `page` when present. */
  external: z.string().max(300),
  /** Where the item is listed. Absent means where `footerOnly` puts it, else both. */
  placement: z.enum(NAV_PLACEMENTS).optional(),
  /** Before A6: listed in the footer, and not in the menu at the top. */
  footerOnly: z.boolean().optional(),
})

const content = z.object({
  label: z.string().min(1).max(40),
})

export const navigationCollection = defineCollection({
  key: 'navigation',
  label: 'Navigation',
  description: 'The menu. Items point at pages, not at addresses.',
  titleField: 'label',
  card: { href: ['external', 'page'] },
  data,
  content,
  unedited: {
    footerOnly: 'Where rows saved before A6 put an item; the site reads it while `placement` is absent.',
  },
  defaults: {
    data: { page: 'home', external: '', placement: 'both' },
    content: { label: 'New item' },
  },
  form: [
    { field: 'label', control: 'text', label: 'Label' },
    { field: 'page', control: 'page', label: 'Page', source: 'data' },
    {
      field: 'external',
      control: 'text',
      label: 'External link',
      source: 'data',
      localized: false,
      help: 'A full URL, which opens in a new tab, or a path like /lab/ that this site has no page for. Set this and the page above is ignored.',
    },
    {
      field: 'placement',
      control: 'select',
      label: 'Listed in',
      source: 'data',
      localized: false,
      options: [
        { value: 'both', label: 'The menu at the top and the footer' },
        { value: 'header', label: 'The menu at the top only' },
        { value: 'footer', label: 'The footer only' },
      ],
    },
  ],
})

export type NavigationData = z.infer<typeof data>
export type NavigationContent = z.infer<typeof content>
