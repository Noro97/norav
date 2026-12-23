'use client'

import { useRef, useState } from 'react'
import { Editor } from '@tinymce/tinymce-react'
import { apiFetch } from '@/lib/api-client'
import { mediaDisplaySrc, toMediaRef } from '@/lib/media-refs'
import { MediaPicker } from '../media/MediaPicker'
import type { MediaItem } from '../media/use-media'

type PickerCallback = (url: string, meta?: { alt?: string }) => void

/**
 * The admin's own faces and colours, read from the page, for the editor's
 * frame: the post is written in the type it is read in, not in a stand-in.
 */
function frameStyle(): string {
  const faces: string[] = []
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList
    try {
      rules = sheet.cssRules
    } catch {
      continue
    }
    for (const rule of Array.from(rules)) if (rule instanceof CSSFontFaceRule) faces.push(rule.cssText)
  }
  const css = getComputedStyle(document.documentElement)
  const token = (name: string) => css.getPropertyValue(name).trim()
  return `${faces.join('\n')}
html { background: ${token('--color-tertiary-card')}; }
body { font-family: ${token('--font-sans')}; font-size: 17px; line-height: 1.6; color: ${token('--color-tertiary-fg')}; background: ${token('--color-tertiary-card')}; max-width: 68ch; margin: 24px auto; }
h2, h3 { font-family: ${token('--font-display')}; font-weight: 800; line-height: 0.95; text-transform: uppercase; margin: 1.6em 0 0.5em; }
h2 { font-size: 2.1em; } h3 { font-size: 1.5em; }
a { color: ${token('--color-primary-400')}; }
code, pre { font-family: ${token('--font-mono')}; font-size: 0.85em; }
blockquote { margin-left: 0; padding-left: 1em; border-left: 2px solid ${token('--color-tertiary-line')}; color: ${token('--color-tertiary-muted')}; }
img { max-width: 100%; height: auto; }`
}

/**
 * The rich-text editor for a post body — TinyMCE, served by this app.
 *
 * The toolbar is the whole vocabulary a post has: two heading levels, emphasis,
 * lists, quotes, links, code and images. No fonts, colours or alignment — the
 * site's typography decides those, and anything the toolbar cannot make is
 * stripped on save anyway (lib/sanitize-post). Images come from the media
 * library, by picking or by pasting and dropping, never as pasted base64.
 *
 * It receives and hands back the editing form of the HTML, where an image's
 * src is the admin redirect; the caller converts to and from what is stored.
 */
export function PostBodyEditor({
  initialHtml,
  disabled,
  onChange,
}: {
  initialHtml: string
  disabled?: boolean
  onChange: (html: string) => void
}) {
  const [picking, setPicking] = useState<PickerCallback | null>(null)
  // TinyMCE owns its document after mount; the prop only seeds it.
  const seed = useRef(initialHtml)
  // Read once: the frame keeps the style it was born with.
  const [style] = useState(frameStyle)
  // TinyMCE rewrites the seed into its own HTML as it starts, and reports that
  // as a change. Until the writer's first real edit, its own version of the
  // seed isn't one.
  const baseline = useRef<string | null>(null)
  const edited = useRef(false)

  return (
    <>
      <Editor
        tinymceScriptSrc="/tinymce/tinymce.min.js"
        licenseKey="gpl"
        initialValue={seed.current}
        disabled={disabled}
        onInit={(_event, editor) => {
          baseline.current = editor.getContent()
        }}
        onEditorChange={(html) => {
          if (!edited.current && (baseline.current === null || html === baseline.current)) return
          edited.current = true
          onChange(html)
        }}
        init={{
          menubar: false,
          branding: false,
          promotion: false,
          skin: 'oxide-dark',
          content_css: false,
          plugins: 'lists link image code codesample autolink wordcount autoresize',
          toolbar:
            'undo redo | blocks | bold italic code | bullist numlist blockquote | link image codesample | removeformat | code',
          block_formats: 'Paragraph=p; Heading 2=h2; Heading 3=h3',
          min_height: 460,
          autoresize_bottom_margin: 40,
          // Autoresize sets the body's side padding itself; this is that padding.
          autoresize_overflow_padding: 24,
          // Links and image sources are kept exactly as written: the redirect
          // path must survive untouched to be turned back into a reference.
          convert_urls: false,
          relative_urls: false,
          link_default_target: '_self',
          image_caption: true,
          image_dimensions: false,
          paste_data_images: false,
          codesample_languages: [
            { text: 'TypeScript', value: 'ts' },
            { text: 'JavaScript', value: 'js' },
            { text: 'TSX', value: 'tsx' },
            { text: 'SQL', value: 'sql' },
            { text: 'Shell', value: 'bash' },
            { text: 'JSON', value: 'json' },
            { text: 'CSS', value: 'css' },
          ],
          content_style: style,
          file_picker_types: 'image',
          file_picker_callback: (callback) => setPicking(() => callback as PickerCallback),
          // A pasted or dropped image goes into the library like any upload,
          // and into the text as a reference to it.
          images_upload_handler: async (blob) => {
            const form = new FormData()
            form.append('file', blob.blob(), blob.filename())
            const response = await apiFetch('/api/admin/media', { method: 'POST', body: form })
            const body = await response.json().catch(() => null)
            if (!response.ok) throw new Error(body?.error?.message ?? 'Upload failed.')
            return mediaDisplaySrc(toMediaRef(body.data.id))
          },
        }}
      />

      {picking && (
        <MediaPicker
          onClose={() => setPicking(null)}
          onSelect={(item: MediaItem) => {
            picking(mediaDisplaySrc(toMediaRef(item.id)), { alt: item.alt?.en ?? '' })
            setPicking(null)
          }}
        />
      )}
    </>
  )
}
