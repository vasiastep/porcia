import { beforeEach, describe, expect, it } from 'vitest'
import { saveGoal } from '@/server/actions/goal'
import { Goal } from '@/server/db/models'
import { readGoal } from '@/server/queries/goal'
import { GOAL } from '../support/samples'
import { signIn } from './request'

beforeEach(async () => {
  await signIn()
})

const withEnergy = (kcal: number) => ({ ...GOAL, kcal })

describe('daily goal', () => {
  it('I29 the first goal is stored once, and the second of two edits with the same version gets a conflict', async () => {
    expect(await readGoal()).toBeNull()
    expect(await saveGoal({ perDay: GOAL })).toEqual({ ok: true, id: 'daily', version: 1 })
    expect(await saveGoal({ perDay: GOAL })).toEqual({ ok: true, id: 'daily', version: 1 })
    expect(await readGoal()).toEqual({ version: 1, perDay: GOAL })

    const edit = (kcal: number) => saveGoal({ expectedVersion: 1, perDay: withEnergy(kcal) })
    expect(await edit(1800)).toEqual({ ok: true, id: 'daily', version: 2 })
    expect(await edit(1900)).toMatchObject({ ok: false, code: 'VERSION_CONFLICT' })
    // The repeated request of the first tab only confirms what is stored.
    expect(await edit(1800)).toEqual({ ok: true, id: 'daily', version: 2 })
    expect(await readGoal()).toEqual({ version: 2, perDay: withEnergy(1800) })

    const records = await Goal.collection.find().toArray()
    expect(records).toHaveLength(1)
    expect(records[0]).not.toHaveProperty('__v')
  })

  it('I29 of two different goals created at the same time only one is stored', async () => {
    const results = await Promise.all([1800, 2000].map((kcal) => saveGoal({ perDay: withEnergy(kcal) })))
    expect(results.filter(({ ok }) => ok)).toHaveLength(1)
    expect(results.find(({ ok }) => !ok)).toMatchObject({ code: 'VERSION_CONFLICT' })
    const winner = results[0]!.ok ? 1800 : 2000
    expect(await readGoal()).toEqual({ version: 1, perDay: withEnergy(winner) })
    expect(await Goal.countDocuments()).toBe(1)
  })

  it('a database that was set up before goals existed needs no new setup', async () => {
    await Goal.collection.drop()
    expect(await readGoal()).toBeNull()
    expect(await saveGoal({ perDay: GOAL })).toEqual({ ok: true, id: 'daily', version: 1 })
    expect(await readGoal()).toEqual({ version: 1, perDay: GOAL })
  })

  it('the server rejects wrong values, unknown fields and an edit of a goal that does not exist', async () => {
    for (const kcal of [0, -1, NaN, Infinity, '2000', undefined]) {
      const answer = await saveGoal({ perDay: withEnergy(kcal as number) })
      expect(answer, String(kcal)).toMatchObject({ code: 'INVALID_INPUT', fields: { 'perDay.kcal': expect.any(String) } })
    }
    for (const extra of [{ id: 'weekly' }, { from: '2026-05-12' }]) {
      expect(await saveGoal({ perDay: GOAL, ...extra })).toMatchObject({ code: 'INVALID_INPUT' })
    }
    expect(await saveGoal({ expectedVersion: 1, perDay: GOAL })).toMatchObject({ code: 'NOT_FOUND' })
    expect(await Goal.countDocuments()).toBe(0)
  })
})
