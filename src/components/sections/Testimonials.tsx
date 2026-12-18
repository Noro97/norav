import { useRef } from 'react'
import { useReveal } from '@/hooks/useReveal'
import { useBlock } from '@/content/ContentProvider'
import type { TestimonialsContent, TestimonialsSettings } from '@norav/content-schema'

export function Testimonials({ blockId }: { blockId?: string }) {
  const block = useBlock<TestimonialsContent, TestimonialsSettings>('testimonials', blockId)
  const sectionRef = useRef<HTMLElement>(null)

  useReveal(sectionRef, '.quote-card')

  if (!block) return null
  const { content } = block

  return (
    <section
      ref={sectionRef}
      className="relative px-gutter-x py-24"
    >
      <div className="relative z-10 w-full max-w-content mx-auto">
        <h2 className="font-display text-heading-large font-black text-tertiary-ink mb-4">
          {content.title}
        </h2>
        {content.description && (
          <p className="text-tertiary-ink/55 text-body-regular text-pretty mb-12">{content.description}</p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-12">
          {content.quotes.map((quote, index) => (
            <div
              key={index}
              className="quote-card relative overflow-hidden rounded-lg border border-tertiary-line bg-tertiary-card p-6 flex flex-col gap-5"
            >
              <span aria-hidden="true" className="font-display text-heading-medium font-normal text-tertiary-ink/30">
                &ldquo;
              </span>
              <blockquote className="text-tertiary-ink/70 text-body-small leading-relaxed flex-1">
                {quote.quote}
              </blockquote>
              <figcaption className="mt-auto">
                <span className="block text-tertiary-ink font-semibold text-body-small">{quote.author}</span>
                {quote.role && (
                  <span className="block font-mono text-caption text-tertiary-ink/55 mt-0.5">{quote.role}</span>
                )}
              </figcaption>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
