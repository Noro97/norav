import type { z } from 'zod'
import type { BlockDefinition, SerializedBlockDefinition } from '../define-block'
import { serializeBlockDefinition } from '../define-block'
import { heroBlock } from './hero'
import { aboutBlock } from './about'
import { impactStripBlock } from './impact-strip'
import { experienceBlock } from './experience'
import { contactCtaBlock } from './contact-cta'
import { terminalFooterBlock } from './terminal-footer'
import { siteFooterBlock } from './site-footer'
import { workIndexBlock } from './work-index'
import { stackBlock } from './stack'
import {
  ecommerceBlock,
  logisticsBlock,
  merchBlock,
  omniGridBlock,
  proofBlock,
} from './case-study'
import {
  ecommerceDetailBlock,
  logisticsDetailBlock,
  merchDetailBlock,
  omnigridDetailBlock,
} from './case-study-detail'
import { caseStudyBlock } from './case-study-story'
import { testimonialsBlock } from './testimonials'
import { labTeaserBlock } from './lab-teaser'
import { labCarouselBlock } from './lab-carousel'
import { labIndexBlock } from './lab-index'
import { labExhibitBlock } from './lab-exhibit'
import { ctaBannerBlock } from './cta-banner'
import { metricsBlock } from './metrics'
import { techMarqueeBlock } from './tech-marquee'
import { capabilitiesBlock } from './capabilities'
import { processBlock } from './process'
import { compareTableBlock } from './compare-table'
import { toolStackBlock } from './tool-stack'
import { galleryBlock } from './gallery'
import { bentoGridBlock } from './bento-grid'
import { projectsIntroBlock } from './projects-intro'
import { kitFaqBlock } from './kit/extra'
import { kitWritingBlock } from './kit/more'
import { composerBlock } from './composer'

/**
 * Every block the CMS can create. The database stores `blocks.type` as free
 * text and validates it against this map, so shipping a new block type is a
 * code change, never a migration.
 */
export const BLOCK_REGISTRY = {
  hero: heroBlock,
  about: aboutBlock,
  impact_strip: impactStripBlock,
  experience: experienceBlock,
  stack: stackBlock,
  work_index: workIndexBlock,
  logistics: logisticsBlock,
  logistics_detail: logisticsDetailBlock,
  merch: merchBlock,
  merch_detail: merchDetailBlock,
  ecommerce: ecommerceBlock,
  ecommerce_detail: ecommerceDetailBlock,
  omnigrid: omniGridBlock,
  omnigrid_detail: omnigridDetailBlock,
  proof: proofBlock,
  case_study: caseStudyBlock,
  contact_cta: contactCtaBlock,
  terminal_footer: terminalFooterBlock,
  site_footer: siteFooterBlock,
  lab_teaser: labTeaserBlock,
  lab_carousel: labCarouselBlock,
  // The Lab's own pages: its index and one exhibit's page, which runs the exhibit in a frame.
  lab_index: labIndexBlock,
  lab_exhibit: labExhibitBlock,

  // Not a singleton: usable on any page, more than once.
  testimonials: testimonialsBlock,

  // The two sections kept from the imported kit, each with its copy in a schema
  // an editor can reach.
  kit_faq: kitFaqBlock,
  kit_writing: kitWritingBlock,

  // The sections the earlier sessions deleted because nothing placed them, rebuilt in comp B
  // and placed (S33). Each is repeatable.
  cta_banner: ctaBannerBlock,
  metrics: metricsBlock,
  tech_marquee: techMarqueeBlock,
  capabilities: capabilitiesBlock,
  process: processBlock,
  compare_table: compareTableBlock,
  tool_stack: toolStackBlock,
  gallery: galleryBlock,
  bento_grid: bentoGridBlock,
  projects_intro: projectsIntroBlock,

  // A section built in the CMS from typed parts, with no code (A2).
  composer: composerBlock,
} satisfies Record<string, BlockDefinition<z.ZodType, z.ZodType>>

export type BlockType = keyof typeof BLOCK_REGISTRY

export function isBlockType(value: unknown): value is BlockType {
  return typeof value === 'string' && value in BLOCK_REGISTRY
}

export function getBlockDefinition(type: string): BlockDefinition | undefined {
  return isBlockType(type) ? (BLOCK_REGISTRY[type] as BlockDefinition) : undefined
}

export function listBlockDefinitions(): SerializedBlockDefinition[] {
  return Object.values(BLOCK_REGISTRY).map((definition) =>
    serializeBlockDefinition(definition as BlockDefinition),
  )
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; issues: { path: string; message: string }[] }

export function toIssues(error: z.ZodError): { path: string; message: string }[] {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
}

export function validateWith(schema: z.ZodType, value: unknown): ValidationResult<unknown> {
  const result = schema.safeParse(value)
  return result.success ? { ok: true, data: result.data } : { ok: false, issues: toIssues(result.error) }
}

const unknownType = (type: string): ValidationResult<unknown> => ({
  ok: false,
  issues: [{ path: 'type', message: `Unknown block type "${type}"` }],
})

/** Guards every write: invalid JSONB can never reach the database. */
export function validateBlockContent(type: string, value: unknown): ValidationResult<unknown> {
  const definition = getBlockDefinition(type)
  return definition ? validateWith(definition.content, value) : unknownType(type)
}

export function validateBlockSettings(type: string, value: unknown): ValidationResult<unknown> {
  const definition = getBlockDefinition(type)
  return definition ? validateWith(definition.settings, value) : unknownType(type)
}

export {
  ecommerceBlock,
  ecommerceDetailBlock,
  logisticsDetailBlock,
  merchDetailBlock,
  omnigridDetailBlock,
  logisticsBlock,
  merchBlock,
  omniGridBlock,
  proofBlock,
  terminalFooterBlock,
  heroBlock,
  aboutBlock,
  impactStripBlock,
  experienceBlock,
  contactCtaBlock,
  workIndexBlock,
  stackBlock,
  labTeaserBlock,
  labCarouselBlock,
  labIndexBlock,
  labExhibitBlock,
}
export { kitFaqBlock } from './kit/extra'
export { kitWritingBlock } from './kit/more'
export type { HeroContent, HeroSettings } from './hero'
export { HERO_PHOTO_DEFAULT } from './hero'
export type { AboutContent, AboutSettings } from './about'
export type { ImpactStripContent, ImpactStripSettings } from './impact-strip'
export type { ExperienceBlockContent, ExperienceSettings } from './experience'
export type { ContactCtaContent, ContactCtaSettings } from './contact-cta'
export type { SiteFooterContent, SiteFooterSettings } from './site-footer'
export type { WorkIndexContent, WorkIndexSettings } from './work-index'
export type { StackContent, StackSettings } from './stack'
export type { CaseStudyContent, CaseStudySettings } from './case-study'
export type { CaseStudyDetailContent } from './case-study-detail'
export type { CaseStudyStoryContent } from './case-study-story'
export type { TerminalFooterContent, TerminalFooterSettings } from './terminal-footer'
export type { TestimonialsContent, TestimonialsSettings } from './testimonials'
export type { LabTeaserContent, LabTeaserSettings } from './lab-teaser'
export type { LabCarouselContent, LabCarouselSettings } from './lab-carousel'
export type { LabIndexContent } from './lab-index'
export type { LabExhibitContent, LabExhibitSettings } from './lab-exhibit'
export { KIT_GROUP } from './kit/shared'
export { isLinkTarget, LINK_TARGET_MESSAGE, linkTarget, isPicture, optionalPicture, SITE_PATH } from './shared'
export type { KitFaqContent } from './kit/extra'
export type { KitWritingContent } from './kit/more'
export type { CtaBannerContent, CtaBannerSettings } from './cta-banner'
export type { MetricsContent, MetricsSettings } from './metrics'
export type { TechMarqueeContent, TechMarqueeSettings } from './tech-marquee'
export type { CapabilitiesContent, CapabilitiesSettings } from './capabilities'
export type { ProcessContent, ProcessSettings } from './process'
export type { CompareTableContent, CompareTableSettings } from './compare-table'
export type { ToolStackContent, ToolStackSettings } from './tool-stack'
export type { GalleryContent, GallerySettings } from './gallery'
export type { BentoGridContent, BentoGridSettings } from './bento-grid'
export type { ProjectsIntroContent, ProjectsIntroSettings } from './projects-intro'
export { CAPABILITY_ICONS } from './capabilities'
export { BENTO_SIZES } from './bento-grid'
export { composerBlock, COMPOSER_PART_KINDS, COMPOSER_PART_LABELS, fillPart } from './composer'
export type {
  ComposerCard,
  ComposerContent,
  ComposerInnerPart,
  ComposerPart,
  ComposerPartKind,
  ComposerSettings,
} from './composer'
