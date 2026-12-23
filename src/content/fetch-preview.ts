import type { Locale, Snapshot } from '@norav/content-schema'

/** What the CMS says when it will not render a draft. */
export interface PreviewRefusal {
  message: string
  fields: { page: string; block: string; locale: string; path: string; message: string }[]
}

/** The draft a preview key opens. A file of its own: only a page opened with a key loads it. */
export async function fetchPreview(baseUrl: string, locale: Locale, token: string): Promise<Snapshot> {
  const response = await fetch(`${baseUrl}/api/public/preview?locale=${locale}`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    // The CMS explains itself — an expired key, or a draft that does not
    // validate. Throwing the status alone turned every one of those into the
    // site quietly falling back to published content, which then renders a 404
    // for the page being previewed. The reader is the person who pressed
    // Preview; they should be told which field is wrong, not shown a wrong
    // answer.
    const body = (await response.json().catch(() => null)) as
      | { error?: { message?: string; fields?: PreviewRefusal['fields'] } }
      | null
    const refusal: PreviewRefusal = {
      message: body?.error?.message ?? `The CMS answered ${response.status}.`,
      fields: body?.error?.fields ?? [],
    }
    throw Object.assign(new Error(refusal.message), { refusal })
  }
  return (await response.json()) as Snapshot
}
