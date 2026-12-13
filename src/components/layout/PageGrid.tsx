import type { HTMLAttributes, Ref } from 'react'

type Landmark = 'div' | 'section' | 'header' | 'footer' | 'nav'

type PageGridProps = HTMLAttributes<HTMLElement> & {
  /** The element it is, so a header or a footer needs no wrapper. */
  as?: Landmark
  /** Splits the column into the page's twelve, for children that span them with `col-span-*`. */
  columns?: boolean
  ref?: Ref<HTMLElement>
}

/**
 * The page grid (D5, comp B): the content column every section shares, the
 * page at most `--container-page` (1440 px) wide with its gutter inside, so
 * every left edge on the site is one edge. With `columns` it is also the twelve columns. The rules are
 * `.page-grid` in src/index.css; "Page grid" in docs/DESIGN_SYSTEM.md says how
 * to use it.
 */
export function PageGrid({ as: Element = 'div', columns = false, className, ref, children, ...rest }: PageGridProps) {
  const classes = ['page-grid', columns && 'page-grid--columns', className].filter(Boolean).join(' ')
  return (
    // A union of tags gives a union of ref types; each one is an HTMLElement.
    <Element ref={ref as Ref<HTMLDivElement>} className={classes} {...rest}>
      {children}
    </Element>
  )
}
