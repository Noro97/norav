'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AdminShell } from '@/components/shell/AdminShell'
import { useAdmin, type Boot } from '@/components/shell/admin-context'
import { Brand } from '@/components/ui/Brand'
import { Notice } from '@/components/ui/feedback'
import { PagesScreen } from '@/components/pages/PagesScreen'
import { CollectionScreen } from '@/components/site/CollectionScreen'
import { ThemeScreen } from '@/components/site/ThemeScreen'
import { ProfileScreen } from '@/components/site/ProfileScreen'
import { HistoryScreen } from '@/components/site/HistoryScreen'
import { MediaScreen } from '@/components/media/MediaScreen'
import { PostsScreen } from '@/components/posts/PostsScreen'
import { MissingScreen } from '@/components/shell/MissingScreen'
import { RedirectsScreen } from '@/components/redirects/RedirectsScreen'
import { TrashScreen } from '@/components/trash/TrashScreen'
import { DashboardScreen } from '@/components/admin/DashboardScreen'
import { AccountScreen } from '@/components/admin/AccountScreen'
import { AuditScreen } from '@/components/admin/AuditScreen'
import { TranslationsScreen } from '@/components/translations/TranslationsScreen'

/**
 * The admin is an API client, not a server-rendered page.
 *
 * Keeping every database call inside the route handlers means one process owns
 * the connection — which is what makes the embedded PGlite setup work in
 * development, where Next renders server components in a separate worker.
 */
export default function AdminPage() {
  const router = useRouter()
  const [boot, setBoot] = useState<Boot | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      const [me, schema, pages] = await Promise.all([
        fetch('/api/auth/me'),
        fetch('/api/admin/schema'),
        fetch('/api/admin/pages'),
      ])
      if (me.status === 401) {
        router.replace('/login')
        return
      }
      if (!me.ok || !schema.ok || !pages.ok) {
        if (!cancelled) setError('The admin could not load. The server logs say why.')
        return
      }
      const [meBody, schemaBody, pagesBody] = await Promise.all([me.json(), schema.json(), pages.json()])
      if (cancelled) return
      setBoot({
        user: meBody.data,
        pages: pagesBody.data.pages,
        definitions: schemaBody.data.blocks,
        collections: schemaBody.data.collections,
        locales: schemaBody.data.locales,
        sourceLocale: schemaBody.data.sourceLocale,
      })
    }

    void load().catch(() => {
      if (!cancelled) setError('The server did not answer. Check that it is running, then reload.')
    })
    return () => {
      cancelled = true
    }
  }, [router])

  const signOut = useCallback(async () => {
    const response = await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null)
    if (!response?.ok) return false
    router.replace('/login')
    return true
  }, [router])

  if (!boot) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="grid w-full max-w-sm justify-items-start gap-5">
          <Brand />
          {error ? (
            <Notice kind="err">{error}</Notice>
          ) : (
            <div className="grid w-full gap-2" aria-busy="true" aria-label="Loading">
              <div className="skeleton" style={{ height: 14, width: '60%' }} />
              <div className="skeleton" style={{ height: 14, width: '40%' }} />
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <AdminShell boot={boot} onSignOut={signOut}>
      <Screen />
    </AdminShell>
  )
}

function Screen() {
  const { view, collections } = useAdmin()
  switch (view.kind) {
    case 'dashboard':
      return <DashboardScreen />
    case 'theme':
      return <ThemeScreen />
    case 'profile':
      return <ProfileScreen />
    case 'posts':
      return <PostsScreen key="posts" />
    case 'history':
      return <HistoryScreen />
    case 'redirects':
      return <RedirectsScreen />
    case 'trash':
      return <TrashScreen />
    case 'audit':
      return <AuditScreen />
    case 'account':
      return <AccountScreen />
    case 'translations':
      return <TranslationsScreen />
    case 'media':
      return <MediaScreen />
    case 'collection': {
      const definition = collections.find((candidate) => candidate.key === view.key)
      if (definition) return <CollectionScreen key={definition.key} definition={definition} />
      return <MissingScreen what={`There is no collection called “${view.key}”.`} />
    }
    case 'missing':
      return <MissingScreen what={`Nothing in the admin lives at ${view.hash}.`} />
    default:
      return <PagesScreen />
  }
}
