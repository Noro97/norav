'use client'

import type { ReactNode } from 'react'
import { PreviewPanel, type PreviewPanelProps } from './PreviewPanel'
import { PreviewSplit } from './PreviewSplit'
import { closePreview, usePreviewSettings } from './preview-settings'

/**
 * A screen's work with the page that draws it beside: the page editor's own
 * page, or for a post, a collection's rows, the theme and the profile, the page
 * that shows them.
 */
export function ScreenPreview({ children, ...panel }: Omit<PreviewPanelProps, 'onClose'> & { children: ReactNode }) {
  const [{ open }] = usePreviewSettings()
  return (
    <PreviewSplit open={open} panel={<PreviewPanel {...panel} onClose={() => closePreview({ refocus: true })} />}>
      {children}
    </PreviewSplit>
  )
}
