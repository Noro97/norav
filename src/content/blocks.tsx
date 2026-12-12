import { Suspense, useSyncExternalStore, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react'
import { HeroSection } from '@/components/sections/HeroSection'
import { useWritingPosts } from '@/components/sections/kit/useWritingPosts'
import { defineKitSection } from '@/components/sections/kit/defineKitSection'
import { WidgetPlaceholder } from '@/components/sections/WidgetPlaceholder'
import { TerminalSlot } from '@/components/sections/TerminalSlot'
import { loadNamespaces, type LazyNamespace } from '@/i18n/lazy-namespaces'
import { preloadable, type Preloadable } from './preloadable'
import type {
  KitProcessContent,
  KitCtaBannerContent,
  KitCompareTableContent,
  KitToolStackContent,
  KitWritingContent,
} from '@norav/content-schema'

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

/**
 * A section built on framer-motion. The library arrives with the section rather
 * than with the site, and so does the switch that makes it answer to reduced motion:
 * under `user`, Framer keeps the opacity and drops the transforms.
 */
const animated = <T extends string>(loader: SectionLoader<T>, name: T, strings: readonly LazyNamespace[] = []) =>
  preloadable(async () => {
    const [{ MotionConfig }, module] = await Promise.all([import('framer-motion'), loader(), loadNamespaces(strings)])
    const Section = module[name] as ComponentType<BlockComponentProps>
    return {
      default: (props: BlockComponentProps) => (
        <MotionConfig reducedMotion="user">
          <Section {...props} />
        </MotionConfig>
      ),
    }
  })

const neverChanges = () => () => {}

/**
 * A section that only exists in a browser: a live demo needs the DOM, a clock and
 * random numbers, so it has no HTML that would match on hydration. The prerendered
 * page and the first render in the browser both show the placeholder, and the
 * section mounts straight after.
 */
const inBrowserOnly = (Section: BlockComponent, placeholder: (props: BlockComponentProps) => ReactNode): BlockComponent =>
  function InBrowserOnly(props: BlockComponentProps) {
    const inBrowser = useSyncExternalStore(
      neverChanges,
      () => true,
      () => false,
    )
    return inBrowser ? (
      <Suspense fallback={placeholder(props)}>
        <Section {...props} />
      </Suspense>
    ) : (
      placeholder(props)
    )
  }

/** A demo's own words until it mounts, with the page's H1 if the demo opens the page. */
const widgetPlaceholder = (type: string) => (props: BlockComponentProps) => <WidgetPlaceholder type={type} first={props.first} />

/** The demos and the case studies read their labels from the `projects` strings. */
const PROJECTS = ['projects'] as const

export const BLOCK_COMPONENTS: Record<string, BlockComponent> = {
 // The hero is the LCP element: it stays in the entry chunk.
 hero: HeroSection,

 about: named(() => import('@/components/sections/AboutHero'), 'AboutHero'),
  impact_strip: named(() => import('@/components/sections/ImpactStrip'), 'ImpactStrip'),
  work_index: named(() => import('@/components/sections/WorkIndex'), 'WorkIndex'),
  stack: named(() => import('@/components/sections/Stack'), 'Stack'),
 capabilities: named(() => import('@/components/sections/Capabilities'), 'Capabilities'),
 experience: named(() => import('@/components/sections/ExperienceTimeline'), 'ExperienceTimeline'),
 logistics: inBrowserOnly(named(() => import('@/components/sections/LogisticsWidget'), 'LogisticsWidget', PROJECTS), widgetPlaceholder('logistics')),
 merch: inBrowserOnly(named(() => import('@/components/sections/AIMerchWidget'), 'AIMerchWidget', PROJECTS), widgetPlaceholder('merch')),
 ecommerce: inBrowserOnly(animated(() => import('@/components/sections/EcommerceWidget'), 'EcommerceWidget', PROJECTS), widgetPlaceholder('ecommerce')),
 omnigrid: inBrowserOnly(animated(() => import('@/components/sections/OmniGrid/OmniGridWidget'), 'OmniGridWidget', PROJECTS), widgetPlaceholder('omnigrid')),
 proof: inBrowserOnly(named(() => import('@/components/sections/ProofWidget'), 'ProofWidget', PROJECTS), widgetPlaceholder('proof')),

 // The reasoning under each demo. One component, five types — a type names
 // exactly one block, so each study needs its own.
  logistics_detail: named(() => import('@/components/sections/CaseStudyDetail'), 'LogisticsDetail'),
  merch_detail: named(() => import('@/components/sections/CaseStudyDetail'), 'MerchDetail'),
  ecommerce_detail: named(() => import('@/components/sections/CaseStudyDetail'), 'EcommerceDetail'),
  omnigrid_detail: named(() => import('@/components/sections/CaseStudyDetail'), 'OmniGridDetail'),
  proof_detail: named(() => import('@/components/sections/CaseStudyDetail'), 'ProofDetail'),

 // A full case study, with or without a demo above it. Repeatable: the one type
 // is placed once per study, so it reads its own row.
 case_study: named(() => import('@/components/sections/CaseStudy'), 'CaseStudy', PROJECTS),
  contact_cta: named(() => import('@/components/sections/ContactCTA'), 'ContactCTA'),
  // Closed until the footer opens it, and fetched only then.
  terminal_footer: TerminalSlot,
  site_footer: named(() => import('@/components/sections/SiteFooter'), 'SiteFooter'),
  // Posters and links only: the Lab's code loads in the Lab (docs/plan D7, D11).
  lab_teaser: named(() => import('@/components/sections/LabTeaser'), 'LabTeaser'),

 // Usable on any page, as many times as it needs them.
 testimonials: named(() => import('@/components/sections/Testimonials'), 'Testimonials'),

 // The six kit sections that stayed, reading their copy from the CMS. `defineKitSection` supplies the wrapper, the stylesheet and the accent
 // every one of them needs, so a section is one line here.
  kit_process: defineKitSection<KitProcessContent>('kit_process', () => import('@/components/portfolio-kit/sections/extra-sections/process'), 'Process'),
  // The kit's fields, drawn by the site: every answer open, no accordion.
  kit_faq: named(() => import('@/components/sections/Faq'), 'Faq'),
  kit_cta_banner: defineKitSection<KitCtaBannerContent>('kit_cta_banner', () => import('@/components/portfolio-kit/sections/extra-sections/cta-banner'), 'CTABanner'),
  kit_compare_table: defineKitSection<KitCompareTableContent>('kit_compare_table', () => import('@/components/portfolio-kit/sections/more-sections/compare-table'), 'CompareTable'),
  kit_tool_stack: defineKitSection<KitToolStackContent>('kit_tool_stack', () => import('@/components/portfolio-kit/sections/more-sections/tool-stack'), 'ToolStack'),
  // Its cards come from published posts once there are any.
  kit_writing: defineKitSection<KitWritingContent>('kit_writing', () => import('@/components/portfolio-kit/sections/more-sections/writing'), 'Writing', useWritingPosts),
}

/**
 * Fetches the chunks a page's sections render from, so the page can be drawn the
 * moment it's asked for. A browser-only demo is left out: it shows its own words
 * until it mounts. So is a type the site doesn't know, and the hero, which is
 * already here.
 */
export function preloadSections(types: readonly string[]): Promise<unknown> {
  return Promise.all(
    types.map((type) => {
      const section = BLOCK_COMPONENTS[type]
      return section && 'preload' in section ? section.preload() : undefined
    }),
  )
}
