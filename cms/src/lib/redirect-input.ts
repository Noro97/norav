import { tidyPath } from '@norav/content-schema'
import { z } from 'zod'
import { invalid } from './http'
import { redirectProblems, tidyAddress, type AddressBook } from './redirects'

/** What the Redirects screen sends. The rules that depend on the site's pages are `redirectProblems`'. */
export const redirectBody = z.object({
  from: z.string().trim().min(1, 'Type the old address.').max(300),
  to: z.string().trim().min(1, 'Type where it goes.').max(500),
  permanent: z.boolean().default(true),
  note: z.string().trim().max(300).default(''),
})

export type RedirectBody = z.infer<typeof redirectBody>

/** The body as it is stored, or the refusal that names what is wrong with it. */
export function checkedRedirect(body: RedirectBody, book: AddressBook): { row: RedirectBody } | { refused: Response } {
  const row = { ...body, from: tidyPath(body.from), to: tidyAddress(body.to) }
  const problems = redirectProblems(row, book)
  const fields = Object.entries(problems).map(([path, message]) => ({ path, message: message as string }))
  return fields.length > 0 ? { refused: invalid(fields) } : { row }
}

/** The parse errors of a body, as the API reports them. */
export function bodyIssues(error: z.ZodError): { path: string; message: string }[] {
  return error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }))
}
