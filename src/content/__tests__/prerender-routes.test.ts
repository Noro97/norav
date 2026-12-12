import { describe, expect, it } from 'vitest'
import en from '@/content/snapshot.en.json'
import type { Snapshot } from '@norav/content-schema'
import { postCoverOf, postsOf } from '../posts'

const posts = postsOf(en as unknown as Snapshot)

describe('the routes the build prerenders', () => {
  it('give each post with no cover image the cover drawn from its body, where its page asks for it', async () => {
    const { routes } = await import('@/entry-server')
    const drawn = routes().filter((route) => route.cover)
    expect(drawn.length).toBeGreaterThan(0)
    for (const route of drawn) {
      const post = posts.find((candidate) => route.path.endsWith(`/writing/${candidate.slug}`))!
      expect(route.cover!.src).toBe(postCoverOf(post).src)
      expect(route.cover!.svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 1200 300"/)
      expect(route.cover!.svg).toContain('<rect')
    }
  })

  it('give no page a cover', async () => {
    const { routes } = await import('@/entry-server')
    expect(routes().filter((route) => route.cover && !route.path.includes('/writing/'))).toEqual([])
  })
})
