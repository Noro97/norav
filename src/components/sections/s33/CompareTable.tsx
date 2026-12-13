import { PageGrid } from '@/components/layout/PageGrid'
import { SectionHead } from '@/components/layout/SectionHead'
import { RAISED, sectionSpace } from '@/components/layout/section'
import { useBlock } from '@/content/ContentProvider'
import type { BlockComponentProps } from '@/content/blocks'
import type { CompareTableContent, CompareTableSettings } from '@norav/content-schema'

/** A yes as a filled mark, a no as a dash, each with its word for a screen reader. */
function Answer({ value, yes, no }: { value: boolean; yes: string; no: string }) {
  return value ? (
    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-tertiary-ink text-tertiary-bg">
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6">
        <path d="M4 10.5 8.2 14.5 16 5.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="sr-only">{yes}</span>
    </span>
  ) : (
    <span className="inline-flex h-9 w-9 items-center justify-center text-tertiary-muted">
      <span aria-hidden="true" className="h-0.5 w-4 rounded-full bg-current" />
      <span className="sr-only">{no}</span>
    </span>
  )
}

/**
 * Two columns answering the same rows (S33), as a table on a raised panel: the column names in
 * the display face, each row's words on the left, a filled mark for yes and a dash for no.
 */
export function CompareTable({ blockId, first }: BlockComponentProps) {
  const block = useBlock<CompareTableContent, CompareTableSettings>('compare_table', blockId)
  if (!block) return null
  const { content } = block

  return (
    <section className={sectionSpace(first)}>
      <PageGrid>
        <SectionHead title={content.title} intro={content.intro} first={first} />
        <div className={`overflow-x-auto px-3 py-card-padding sm:p-card-padding ${RAISED}`}>
          <table className="w-full min-w-[16rem] border-separate border-spacing-y-1 text-left">
            <thead>
              <tr className="font-display text-heading-small text-tertiary-ink">
                <td className="pb-6" />
                <th scope="col" className="w-[22%] pb-6 text-center font-black">
                  {content.columnA}
                </th>
                <th scope="col" className="w-[22%] pb-6 text-center font-black text-tertiary-muted">
                  {content.columnB}
                </th>
              </tr>
            </thead>
            <tbody>
              {content.rows.map((row, index) => (
                <tr key={index} className="text-body-regular text-tertiary-ink odd:bg-tertiary-ink/[0.04]">
                  <th scope="row" className="rounded-l-md py-3 pr-4 pl-3 font-normal text-pretty">
                    {row.label}
                  </th>
                  <td className="py-3 text-center">
                    <Answer value={row.a} yes={content.yes} no={content.no} />
                  </td>
                  <td className="rounded-r-md py-3 text-center">
                    <Answer value={row.b} yes={content.yes} no={content.no} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PageGrid>
    </section>
  )
}
