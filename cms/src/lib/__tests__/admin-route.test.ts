import { describe, expect, it } from 'vitest'
import { HOME_VIEW, hashToView, resolveHash, sameView, viewToHash, type WorkspaceView } from '../admin-route'

const VIEWS: WorkspaceView[] = [
  { kind: 'dashboard' },
  { kind: 'page', slug: 'home' },
  { kind: 'page', slug: 'work/proof' },
  { kind: 'collection', key: 'experience' },
  { kind: 'posts' },
  { kind: 'posts', id: '0b8f6a52-6b0e-4b2e-9a51-1d2c3e4f5a6b' },
  { kind: 'media' },
  { kind: 'media', id: '0b8f6a52-6b0e-4b2e-9a51-1d2c3e4f5a6b' },
  { kind: 'media', section: 'trash' },
  { kind: 'media', section: 'unused' },
  { kind: 'profile' },
  { kind: 'theme' },
  { kind: 'history' },
  { kind: 'trash' },
  { kind: 'redirects' },
  { kind: 'audit' },
  { kind: 'account' },
  { kind: 'translations' },
]

describe('admin route', () => {
  it('reads back every view it writes', () => {
    for (const view of VIEWS) expect(hashToView(viewToHash(view))).toEqual(view)
  })

  it('writes a page address the way the site serves it, nested slugs included', () => {
    expect(viewToHash({ kind: 'page', slug: 'work/merch' })).toBe('#/pages/work/merch')
  })

  it('returns null for an empty hash, so the admin opens on its default', () => {
    expect(hashToView('')).toBeNull()
    expect(hashToView('#')).toBeNull()
    expect(hashToView('#/')).toBeNull()
  })

  it('refuses what it never wrote rather than guessing', () => {
    expect(hashToView('#/pages/Work Proof')).toBeNull()
    expect(hashToView('#/pages/')).toBeNull()
    expect(hashToView('#/media/extra')).toBeNull()
    expect(hashToView('#/media/0b8f6a52')).toBeNull()
    expect(hashToView('#/collections/../../etc')).toBeNull()
    expect(hashToView('#/settings')).toBeNull()
  })

  it('opens the default for no address and says "missing" for one it never wrote', () => {
    expect(HOME_VIEW).toEqual({ kind: 'dashboard' })
    expect(resolveHash('')).toEqual(HOME_VIEW)
    expect(resolveHash('#/')).toEqual(HOME_VIEW)
    expect(resolveHash('#/theme')).toEqual({ kind: 'theme' })
    expect(resolveHash('#/settings')).toEqual({ kind: 'missing', hash: '#/settings' })
    expect(viewToHash(resolveHash('#/settings'))).toBe('#/settings')
  })

  it('compares views by where they lead', () => {
    expect(sameView({ kind: 'posts' }, { kind: 'posts' })).toBe(true)
    expect(sameView({ kind: 'posts' }, { kind: 'posts', id: 'a1' })).toBe(false)
  })
})
