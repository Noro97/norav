import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { pgliteDb } from '../db'

/** The transaction helper on the embedded driver, the one local work and the tests run on. */
const instance = new PGlite()
const db = pgliteDb(instance)
const count = async () => Number(((await db.run('select count(*)::int as n from notes')) as { n: number }[])[0]!.n)

beforeAll(async () => {
  await db.run('create table notes (id serial primary key, body text not null)')
})

afterAll(async () => {
  await db.close()
})

describe('withTransaction', () => {
  it('commits what the callback wrote once it resolves, and returns its result', async () => {
    const id = await db.transaction(async (tx) => {
      const row = await tx.queryOne<{ id: number }>(`insert into notes (body) values ('kept') returning id`)
      return row!.id
    })
    expect(id).toBe(1)
    expect(await count()).toBe(1)
  })

  it('rolls back every write when the callback throws, and rethrows', async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.query(`insert into notes (body) values ('first')`)
        await tx.query(`insert into notes (body) values ('second')`)
        throw new Error('stop')
      }),
    ).rejects.toThrow('stop')
    expect(await count()).toBe(1)
  })

  it('rolls back when a statement fails', async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.query(`insert into notes (body) values ('gone')`)
        await tx.query(`insert into notes (body) values (null)`)
      }),
    ).rejects.toThrow(/null/)
    expect(await count()).toBe(1)
  })

  it('runs two at once one after the other, each seeing what the first committed', async () => {
    const insertIfAlone = () =>
      db.transaction(async (tx) => {
        await tx.query('select pg_advisory_xact_lock(42)')
        const row = await tx.queryOne<{ n: number }>(`select count(*)::int as n from notes where body = 'once'`)
        if (row!.n > 0) return 'skipped'
        await tx.query(`insert into notes (body) values ('once')`)
        return 'inserted'
      })
    const outcomes = await Promise.all([insertIfAlone(), insertIfAlone()])
    expect(outcomes.sort()).toEqual(['inserted', 'skipped'])
  })
})
