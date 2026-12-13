'use client'

import { useState } from 'react'
import { ROOT_SLUG } from '@/lib/pages'
import { useAdmin } from '../shell/admin-context'
import { PageEditor, type Pane } from './PageEditor'

/**
 * Pages: the site map beside the section being edited. On a phone the two
 * take turns, and which one is showing outlives a move to another page.
 */
export function PagesScreen() {
  const { view } = useAdmin()
  const slug = view.kind === 'page' ? view.slug : ROOT_SLUG
  const [pane, setPane] = useState<Pane>('list')
  // Another page is another editing session: remount, so nothing selected or
  // unsaved in one is carried into the other.
  return <PageEditor key={slug} slug={slug} pane={pane} onPane={setPane} />
}
