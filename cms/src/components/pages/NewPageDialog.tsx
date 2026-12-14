'use client'

import { useState } from 'react'
import { PAGE_TEMPLATES, type PageTemplateKey } from '@/lib/page-templates'
import { pagePath, ROOT_SLUG, SLUG } from '@/lib/pages'
import { useAdmin } from '../shell/admin-context'
import { Dialog } from '../ui/Dialog'
import { Notice } from '../ui/feedback'

/** What a new page is made from: a template, or another page to copy. */
export interface NewPageInput {
  slug: string
  template: PageTemplateKey
  /** The page to copy, sections and translations included. */
  from?: string
}

/** The address a copy of `slug` is offered: the page's own with -copy after it. */
function copyAddress(slug: string): string {
  return slug === ROOT_SLUG ? 'home-copy' : `${slug}-copy`
}

export function NewPageDialog({
  duplicateOf,
  onCreate,
  onClose,
}: {
  /** Copy this page instead of starting from a template. */
  duplicateOf?: string
  /** Resolves to an error message, or null once the page exists. */
  onCreate: (input: NewPageInput) => Promise<string | null>
  onClose: () => void
}) {
  const { definitions } = useAdmin()
  const [slug, setSlug] = useState(duplicateOf ? copyAddress(duplicateOf) : '')
  const [template, setTemplate] = useState<PageTemplateKey>('blank')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const valid = SLUG.test(slug)
  const labelOf = (type: string) => definitions.find((definition) => definition.type === type)?.label ?? type

  async function create() {
    setBusy(true)
    setError(null)
    const problem = await onCreate({ slug, template, ...(duplicateOf ? { from: duplicateOf } : {}) })
    setBusy(false)
    if (problem) setError(problem)
  }

  const subtitle = duplicateOf
    ? `A draft copy of ${pagePath(duplicateOf)}: every section, in every language. It stays off the site until you publish it.`
    : 'Start empty, or from a set of sections to fill in. A page from a template is a draft until you publish it.'
  const help = slug && !valid ? 'Lowercase words, separated by - and /.' : slug ? `The site will serve it at /${slug}` : 'Lowercase words, separated by - and /.'

  return (
    <Dialog
      title={duplicateOf ? 'Duplicate page' : 'New page'}
      subtitle={subtitle}
      onClose={onClose}
      dirty={duplicateOf ? false : slug !== '' || template !== 'blank'}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void create()} disabled={!valid || busy}>
            {busy ? 'Creating…' : duplicateOf ? 'Duplicate' : 'Create page'}
          </button>
        </>
      }
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (valid) void create()
        }}
      >
        {error && <Notice kind="err">{error}</Notice>}
        <div className="field">
          <label className="field-label" htmlFor="new-page-slug">
            Address
          </label>
          <div className="flex items-center gap-2">
            <span className="mono muted">/</span>
            <input
              id="new-page-slug"
              className="input input-mono"
              value={slug}
              placeholder="work/new-case-study"
              spellCheck={false}
              autoCapitalize="none"
              onChange={(event) => setSlug(event.target.value)}
            />
          </div>
          <p className={slug && !valid ? 'field-error' : 'field-help'}>{help}</p>
        </div>

        {!duplicateOf && (
          <div className="field">
            <span className="field-label" id="new-page-template">
              Start from
            </span>
            <div className="template-choice" role="radiogroup" aria-labelledby="new-page-template">
              {PAGE_TEMPLATES.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  role="radio"
                  className="template-option"
                  aria-checked={template === option.key}
                  onClick={() => setTemplate(option.key)}
                >
                  <strong>{option.label}</strong>
                  <span className="template-sections">
                    {option.sections.length === 0 ? 'No sections' : option.sections.map(labelOf).join(', ')}
                  </span>
                </button>
              ))}
            </div>
            <p className="field-help">Each section starts as Add section makes it, for you to write.</p>
          </div>
        )}
      </form>
    </Dialog>
  )
}
