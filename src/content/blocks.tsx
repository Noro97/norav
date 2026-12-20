import type { ComponentType, LazyExoticComponent } from 'react'
import { HeroSection } from '@/components/sections/HeroSection'
import { TerminalSlot } from '@/components/sections/TerminalSlot'
import { loadNamespaces, type LazyNamespace } from '@/i18n/lazy-namespaces'
import { preloadable, type Preloadable } from './preloadable'

/**
 * Which component renders which block type.
 *
 * Deliberately separate from the CMS registry: that one describes the *content*
 * of a block and is shared with the admin, while this one is the site's own
 * rendering concern. A type the site does not know is skipped rather than
 * crashing the page, which is what lets the CMS ship a new block type before
 * the site that renders it.
 */
export interface BlockComponentProps {
  /**
   * Which row on the page this is. A section that may appear more than once
   * passes it to `useBlock` so it reads its own settings instead of the first
   * block of its type; the ones that appear once can ignore it.
   */
  blockId?: string
  /**
   * Whether this section opens the page. The one that does holds the page's H1,
   * so a section that can come first renders its title as h1 then, and h2 after.
   */
  first?: boolean
  /**
   * Whether it sits in the chrome, `site`, which every page ends with: a grid item
   * of the footer's twelve columns rather than a section of its own.
   */
  chrome?: boolean
}

type BlockComponent =
  | ComponentType<BlockComponentProps>
  | LazyExoticComponent<ComponentType<BlockComponentProps>>
  | Preloadable<BlockComponentProps>

type SectionLoader<T extends string> = () => Promise<Record<T, ComponentType<BlockComponentProps>>>

/**
 * A section fetched as it's first placed. `strings` are the namespaces it reads beyond
 * `common`: they arrive with it, before its first render, so hydration finds the words
 * the prerendered page shows.
 */
const named = <T extends string>(loader: SectionLoader<T>, name: T, strings: readonly LazyNamespace[] = []) =>
  preloadable(async () => {
    const [module] = await Promise.all([loader(), loadNamespaces(strings)])
    return { default: module[name] }
  })

/** The demos and the case studies read their labels from the `projects` strings. */
const PROJECTS = ['projects'] as const

export const BLOCK_COMPONENTS: Record<string, BlockComponent> = {
 // The hero is the LCP element: it stays in the entry chunk.
 hero: HeroSection,

 about: named(() => import('@/components/sections/AboutHero'), 'AboutHero'),
  impact_strip: named(() => import('@/components/sections/ImpactStrip'), 'ImpactStrip'),
  work_index: named(() => import('@/components/sections/WorkIndex'), 'WorkIndex'),
  stack: named(() => import('@/components/sections/Stack'), 'Stack'),
 experience: named(() => import('@/components/sections/ExperienceTimeline'), 'ExperienceTimeline'),
 logistics: named(() => import('@/components/sections/blueprints/logistics'), 'LogisticsDemo', PROJECTS),
 merch: named(() => import('@/components/sections/blueprints/merch'), 'MerchDemo', PROJECTS),
 ecommerce: named(() => import('@/components/sections/blueprints/ecommerce'), 'EcommerceDemo', PROJECTS),
 omnigrid: named(() => import('@/components/sections/blueprints/omnigrid'), 'OmniGridDemo', PROJECTS),
 proof: named(() => import('@/components/sections/blueprints/proof'), 'ProofDemo', PROJECTS),

 // The reasoning under each demo. One component, five types — a type names
 // exactly one block, so each study needs its own.
  logistics_detail: named(() => import('@/components/sections/CaseStudyDetail'), 'LogisticsDetail'),
  merch_detail: named(() => import('@/components/sections/CaseStudyDetail'), 'MerchDetail'),
  ecommerce_detail: named(() => import('@/components/sections/CaseStudyDetail'), 'EcommerceDetail'),
  omnigrid_detail: named(() => import('@/components/sections/CaseStudyDetail'), 'OmniGridDetail'),

 // A full case study, with or without a demo above it. Repeatable: the one type
 // is placed once per study, so it reads its own row.
 case_study: named(() => import('@/components/sections/CaseStudy'), 'CaseStudy', PROJECTS),
  contact_cta: named(() => import('@/components/sections/ContactCTA'), 'ContactCTA'),
  // Closed until the footer opens it, and fetched only then.
  terminal_footer: TerminalSlot,
  site_footer: named(() => import('@/components/sections/SiteFooter'), 'SiteFooter'),
  // Posters and links only: the Lab's code loads in the Lab (docs/plan D7, D11).
  lab_teaser: named(() => import('@/components/sections/LabTeaser'), 'LabTeaser'),
  lab_carousel: named(() => import('@/components/sections/lab/LabCarousel'), 'LabCarousel'),
  // The Lab's own pages. An exhibit runs in a frame from the Lab's deployment, never in this bundle.
  lab_index: named(() => import('@/components/sections/lab/LabIndex'), 'LabIndex'),
  lab_exhibit: named(() => import('@/components/sections/lab/LabExhibit'), 'LabExhibit'),

 // Usable on any page, as many times as it needs them.
 testimonials: named(() => import('@/components/sections/Testimonials'), 'Testimonials'),

  // The two types the imported kit left, drawn by the site from the kit's fields.
  // Every answer open, no accordion.
  kit_faq: named(() => import('@/components/sections/Faq'), 'Faq'),
  // Its cards come from published posts, not from the block's own rows.
  kit_writing: named(() => import('@/components/sections/Writing'), 'Writing'),

  // The sections the earlier sessions deleted, rebuilt in comp B (S33). Each its own chunk.
  cta_banner: named(() => import('@/components/sections/s33/CtaBanner'), 'CtaBanner'),
  metrics: named(() => import('@/components/sections/s33/Metrics'), 'Metrics'),
  tech_marquee: named(() => import('@/components/sections/s33/TechMarquee'), 'TechMarquee'),
  capabilities: named(() => import('@/components/sections/s33/Capabilities'), 'Capabilities'),
  process: named(() => import('@/components/sections/s33/Process'), 'Process'),
  compare_table: named(() => import('@/components/sections/s33/CompareTable'), 'CompareTable'),
  tool_stack: named(() => import('@/components/sections/s33/ToolStack'), 'ToolStack'),
  gallery: named(() => import('@/components/sections/s33/Gallery'), 'Gallery'),
  bento_grid: named(() => import('@/components/sections/s33/BentoGrid'), 'BentoGrid'),
  projects_intro: named(() => import('@/components/sections/s33/ProjectsIntro'), 'ProjectsIntro'),

  // Built in the CMS from parts (A2). Its gallery's lightbox is a chunk of its own again.
  composer: named(() => import('@/components/sections/composer/Composer'), 'Composer'),
}

/**
 * Fetches the chunks a page's sections render from, so the page can be drawn the
 * moment it's asked for. A demo's chunk holds its words and its blueprint; its own
 * code waits until it mounts. A type the site doesn't know is left out, and so is the
 * hero, which is already here.
 */
export function preloadSections(types: readonly string[]): Promise<unknown> {
  return Promise.all(
    types.map((type) => {
      const section = BLOCK_COMPONENTS[type]
      return section && 'preload' in section ? section.preload() : undefined
    }),
  )
}
