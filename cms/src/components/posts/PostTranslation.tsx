'use client'

import type { Locale } from '@norav/content-schema'
import type { ReactNode } from 'react'
import { Panel } from '../form/BlockForm'
import { FieldShell } from '../form/FieldShell'
import { SourceText } from '../translations/SourceText'
import { CopyIcon } from '../ui/icons'
import { PostBodyEditor } from './PostBodyEditor'
import { copyIn, type CopyKey, type PostDraft } from './post-draft'

const LIMITS: Partial<Record<CopyKey, number>> = { seoTitle: 70, seoDescription: 200 }

interface TranslationProps {
  postId: string
  draft: PostDraft
  locale: Locale
  sourceLocale: Locale
  /** English beside each field, with what changed since the last review marked. */
  sideBySide: boolean
  /** English as it was at the last review, where the translation is behind it. */
  base: Record<string, unknown> | null
  bodyKey: number
  disabled: boolean
  onEdit: (key: CopyKey, value: string) => void
  onCopy: (key: CopyKey) => void
}

/** What English said for a field at the last review, in the shape the review keeps a post's words. */
function beforeOf(base: Record<string, unknown> | null, key: CopyKey): unknown {
  if (!base) return undefined
  const seo = (base.seo ?? {}) as Record<string, unknown>
  if (key === 'seoTitle') return seo.title ?? ''
  if (key === 'seoDescription') return seo.description ?? ''
  return base[key] ?? ''
}

function fieldsOf({ draft, locale, sourceLocale, sideBySide, base, disabled, onCopy }: TranslationProps) {
  const copy = copyIn(draft, locale)
  const source = sourceLocale.toUpperCase()
  return (key: CopyKey, label: string) => ({
    value: copy[key],
    flag: copy.copied.includes(key) ? `Copied from ${source}` : undefined,
    action: (
      <button
        type="button"
        className="field-action"
        disabled={disabled}
        onClick={() => onCopy(key)}
        aria-label={`Copy ${label} from ${source}`}
        title={`Copy the ${source} text into this field`}
      >
        <CopyIcon size={14} />
        {source}
      </button>
    ),
    source: sideBySide ? (
      <SourceText
        value={draft[key]}
        before={beforeOf(base, key)}
        locale={sourceLocale}
        html={key === 'bodyHtml'}
        label={label}
      />
    ) : undefined,
  })
}

/** Fields one to a line, in the container that lets each sit beside its source where there is room. */
function Fields({ children }: { children: ReactNode }) {
  return (
    <div className="field-grid">
      <div className="grid gap-5">{children}</div>
    </div>
  )
}

/** A post's title, excerpt and body in another language, English beside them in side-by-side mode. */
export function PostTranslationText(props: TranslationProps) {
  const { postId, locale, bodyKey, disabled, onEdit } = props
  const field = fieldsOf(props)
  const title = field('title', 'Title')
  const excerpt = field('excerpt', 'Excerpt')
  const body = field('bodyHtml', 'Body')
  const id = (key: string) => `post-${locale}-${key}`

  return (
    <Panel title="Text">
      <Fields>
        <FieldShell id={id('title')} label="Title" action={title.action} flag={title.flag} source={title.source}>
          <input
            id={id('title')}
            className="input"
            lang={locale}
            value={title.value}
            onChange={(event) => onEdit('title', event.target.value)}
            disabled={disabled}
          />
        </FieldShell>
        <FieldShell
          id={id('excerpt')}
          label="Excerpt"
          action={excerpt.action}
          flag={excerpt.flag}
          source={excerpt.source}
          help="One or two sentences for the card in the Writing section."
        >
          <textarea
            id={id('excerpt')}
            className="input"
            rows={2}
            lang={locale}
            value={excerpt.value}
            onChange={(event) => onEdit('excerpt', event.target.value)}
            disabled={disabled}
          />
        </FieldShell>
        <FieldShell id={id('body')} label="Body" group action={body.action} flag={body.flag} source={body.source}>
          <PostBodyEditor
            key={`${postId}:${locale}:${bodyKey}`}
            initialHtml={body.value}
            onChange={(html) => onEdit('bodyHtml', html)}
            disabled={disabled}
          />
        </FieldShell>
      </Fields>
    </Panel>
  )
}

/** A post's search listing in another language. */
export function PostTranslationListing(props: TranslationProps) {
  const { locale, disabled, onEdit } = props
  const field = fieldsOf(props)
  const row = (key: 'seoTitle' | 'seoDescription', label: string, placeholder: string, control: 'input' | 'textarea'): ReactNode => {
    const one = field(key, `Search ${label.toLowerCase()}`)
    const max = LIMITS[key] ?? 0
    const id = `post-${locale}-${key}`
    const common = {
      id,
      className: 'input',
      lang: locale,
      placeholder,
      maxLength: max,
      value: one.value,
      disabled,
    }
    return (
      <FieldShell
        id={id}
        label={label}
        count={{ used: one.value.length, max }}
        action={one.action}
        flag={one.flag}
        source={one.source}
      >
        {control === 'input' ? (
          <input {...common} onChange={(event) => onEdit(key, event.target.value)} />
        ) : (
          <textarea {...common} rows={3} onChange={(event) => onEdit(key, event.target.value)} />
        )}
      </FieldShell>
    )
  }
  return (
    <Panel title="Search listing">
      <Fields>
        {row('seoTitle', 'Title', 'The post’s own if empty', 'input')}
        {row('seoDescription', 'Description', 'The excerpt if empty', 'textarea')}
      </Fields>
    </Panel>
  )
}
