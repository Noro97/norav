/**
 * What a section shows while its chunk arrives: the outline of a section, with its label, heading,
 * a line of intro and a picture, at a section's own padding, so the page keeps its shape and
 * the copy lands where the outline was. `tall` stands in for a whole page (a post, the 404).
 * The pulse runs once under reduced motion, like every animation on the site (index.css).
 */
export function SectionSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div aria-hidden="true" className={`px-gutter-x pb-8 ${tall ? 'min-h-screen pt-36 md:pt-44' : 'pt-20 md:pt-28'}`}>
      <div className="w-full max-w-content mx-auto animate-pulse">
        <div className="h-3 w-16 rounded-xl bg-tertiary-ink/[0.06]" />
        <div className="mt-4 h-12 max-w-lg rounded-xl bg-tertiary-ink/[0.06]" />
        <div className="mt-6 h-4 max-w-md rounded-xl bg-tertiary-ink/[0.06]" />
        <div className="mt-10 min-h-[20rem] rounded-xl bg-tertiary-ink/[0.06]" />
      </div>
    </div>
  )
}
