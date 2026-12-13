import { PAGE_TITLE, SECTION_HEADING, SECTION_INTRO } from './section'

interface SectionHeadProps {
  title: string
  intro?: string
  /** The section opens the page, so its title is the H1, one size up. */
  first?: boolean
}

/** Comp B's head for a section: the title in the display face and the line under it, or nothing when both are empty. */
export function SectionHead({ title, intro, first = false }: SectionHeadProps) {
  const Heading = first ? 'h1' : 'h2'
  return (
    <>
      {title && <Heading className={first ? PAGE_TITLE : SECTION_HEADING}>{title}</Heading>}
      {intro && <p className={SECTION_INTRO}>{intro}</p>}
    </>
  )
}
