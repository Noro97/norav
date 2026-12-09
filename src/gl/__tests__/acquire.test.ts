import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { acquireGL, type Lease } from '../acquire'
import { installFakeGL } from './fake-gl'

describe('acquireGL', () => {
  let fake: ReturnType<typeof installFakeGL>
  const leases: Lease[] = []
  const take = () => {
    const lease = acquireGL(document.createElement('canvas'))
    if (lease) leases.push(lease)
    return lease
  }

  beforeEach(() => {
    fake = installFakeGL()
  })
  afterEach(() => {
    leases.splice(0).forEach((lease) => lease.release())
    vi.restoreAllMocks()
  })

  it('gives the page one context, and a second caller nothing while the first holds it', () => {
    expect(take()).not.toBeNull()
    expect(take()).toBeNull()
    expect(fake.contexts()).toHaveLength(1)
  })

  it('gives the next caller a context once the holder releases it', () => {
    take()!.release()
    expect(take()).not.toBeNull()
  })

  it("doesn't free a newer holder's context when an old lease is released twice", () => {
    const old = take()!
    old.release()
    const current = take()
    old.release()
    expect(current).not.toBeNull()
    expect(take()).toBeNull()
  })

  it('holds nothing when the browser has no WebGL2 to give', () => {
    fake.refuse()
    expect(take()).toBeNull()
    fake.refuse(false)
    expect(take()).not.toBeNull()
  })

  it('asks for an opaque, unsmoothed buffer with nothing a full-screen shader leaves unused', () => {
    take()
    expect(fake.options[0]).toMatchObject({ alpha: false, antialias: false, depth: false, stencil: false })
  })
})
