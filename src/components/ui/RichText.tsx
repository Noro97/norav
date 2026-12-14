import type { ReactNode } from 'react'
import { isLinkTarget } from '@norav/content-schema/link-target'
import { parseRichText, type RichNode } from '@norav/content-schema/rich-text'
import { SiteLink } from '@/components/navigation/SiteLink'
import { useSettingLink } from '@/content/useSettingLink'

const LINK = 'underline underline-offset-4'

type Element = 'p' | 'span' | 'div'

/**
 * Text the CMS keeps as rich text (bold, italic, links, line breaks), drawn as React elements
 * and never as HTML: publish checked the markup against its allowlist, and each link is checked
 * again here, so an address that runs a script is shown as its words. A link gains the page's
 * language like any other on the site.
 */
export function RichText({ value, as: Tag = 'p', className }: { value: string; as?: Element; className?: string }) {
  const link = useSettingLink()
  const draw = (nodes: RichNode[]): ReactNode[] =>
    nodes.map((node, index) => {
      if (node.type === 'text') return node.text
      if (node.type === 'br') return <br key={index} />
      if (node.type === 'link') {
        const href = node.href && isLinkTarget(node.href) ? link(node.href) : ''
        return href ? (
          <SiteLink key={index} href={href} className={LINK}>
            {draw(node.children)}
          </SiteLink>
        ) : (
          <span key={index}>{draw(node.children)}</span>
        )
      }
      const Mark = node.type
      return <Mark key={index}>{draw(node.children)}</Mark>
    })
  if (!value) return null
  return <Tag className={className}>{draw(parseRichText(value).nodes)}</Tag>
}
