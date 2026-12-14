'use client'

import { useState } from 'react'
import { CopyIcon, DownloadIcon } from '../ui/icons'
import { Notice } from '../ui/feedback'

interface Props {
  codes: string[]
  /** Just turned on, rather than replaced. */
  fresh: boolean
  email: string
  onDone: () => void
}

/** The recovery codes, this once: copy them, download them, or write them down. */
export function RecoveryCodes({ codes, fresh, email, onDone }: Props) {
  const [copied, setCopied] = useState<boolean | null>(null)
  const [saved, setSaved] = useState(false)
  const text = [`norav CMS recovery codes for ${email}`, 'Each works once, in place of a code from the app.', '', ...codes, ''].join('\n')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'norav-cms-recovery-codes.txt'
    document.body.append(link)
    link.click()
    link.remove()
    // Revoked straight after the click, Safari cancels the download.
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="grid gap-4">
      <div tabIndex={-1} data-focus-start className="outline-none">
        <Notice kind={fresh ? 'ok' : 'warn'}>
          {fresh ? 'Two-factor sign-in is on. ' : 'The old recovery codes no longer work. '}
          Keep these somewhere safe, away from your phone. Each signs in once if the phone is lost. They aren’t shown again.
        </Notice>
      </div>
      <ol className="recovery-codes" aria-label="Recovery codes">
        {codes.map((code) => (
          <li key={code} className="mono">
            {code}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => void copy()}>
          <CopyIcon />
          Copy
        </button>
        <button type="button" className="btn btn-outline btn-sm" onClick={download}>
          <DownloadIcon />
          Download as text
        </button>
        <span className="faint" role="status" style={{ fontSize: '0.8125rem' }}>
          {copied === null ? '' : copied ? 'Copied.' : 'This browser didn’t allow copying. Download them instead.'}
        </span>
      </div>
      <label className="flex items-center gap-2.5">
        <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} />
        <span id="recovery-saved-label">I’ve saved these codes</span>
      </label>
      <div>
        <button type="button" className="btn btn-primary" disabled={!saved} aria-describedby="recovery-saved-label" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  )
}
