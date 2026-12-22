import { beforeEach, describe, expect, it } from 'vitest'
import { addDays, latestDateOnEarth } from '@/domain/dates'
import { summarizePeriod } from '@/domain/nutrition'
import { readStats } from '@/server/queries/stats'
import { APPLE } from '../support/samples'
import { addMeal, addProduct, productPortion, TODAY } from './helpers'
import { signIn } from './request'

const WATER = { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 }

beforeEach(async () => {
  await signIn()
})

describe('statistics', () => {
  it('returns every day, both ends included, and adds up the meals of a day', async () => {
    const apple = await addProduct('Яблуко', APPLE)
    const water = await addProduct('Вода', WATER)
    const cake = { kind: 'oneOff' as const, name: 'Торт', total: { kcal: 300, proteinG: 4, fatG: 15, carbsG: 40 } }
    const from = addDays(TODAY, -4)
    await addMeal([productPortion(apple, 1000)], { eatenOn: addDays(from, -1) })
    await addMeal([productPortion(apple, 150)], { eatenOn: from })
    await addMeal([cake, productPortion(apple, 50)], { eatenOn: from, eatenAt: '20:00' })
    await addMeal([productPortion(water, 200)], { eatenOn: addDays(from, 2) })
    await addMeal([productPortion(apple, 1000)], { eatenOn: addDays(from, 4) })

    const days = await readStats(from, addDays(from, 3))
    expect(days.map(({ date }) => date)).toEqual([0, 1, 2, 3].map((offset) => addDays(from, offset)))
    expect(days.map(({ total }) => total?.kcal ?? null)).toEqual([404, null, 0, null])
    expect(days[0]!.total!.carbsG).toBeCloseTo(40 + APPLE.carbsG * 2, 8)
    expect(summarizePeriod(days, TODAY)).toMatchObject({ sum: { kcal: 404 }, average: { kcal: 202 }, averagedDays: 2, totalDays: 4 })
  })

  it('a wrong period is an error and its ends are not swapped', async () => {
    const future = addDays(latestDateOnEarth(new Date()), 1)
    for (const [from, to] of [[TODAY, addDays(TODAY, -1)], [TODAY, future], [addDays(TODAY, -366), TODAY]] as const) {
      await expect(readStats(from, to)).rejects.toMatchObject({ code: 'INVALID_INPUT' })
    }
    expect(await readStats(addDays(TODAY, -365), TODAY)).toHaveLength(366)
  })
})
