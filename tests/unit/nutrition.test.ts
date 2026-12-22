import { describe, expect, it } from 'vitest'
import { parseProduct, type ProductDraft } from '@/components/products/product-draft'
import { formatKcal, formatTenths, parseDecimal, toDecimalInput } from '@/domain/numbers'
import { addUp, dishNutrition, forGrams, gramsForPieces, mealNutrition, portionNutrition, sameNutrition, summarizePeriod } from '@/domain/nutrition'
import { NUTRIENTS, type Nutrition } from '@/domain/types'
import { createMealSchema, fieldErrors } from '@/validation/records'
import { APPLE, CARROT, PUMPKIN } from '../support/samples'

const TOLERANCE = 1e-8
function expectNutrition(actual: Nutrition | null, expected: Nutrition) {
  expect(actual).not.toBeNull()
  for (const nutrient of NUTRIENTS) expect(Math.abs(actual![nutrient] - expected[nutrient])).toBeLessThanOrEqual(TOLERANCE)
}
const puree = [{ per100: PUMPKIN, grams: 300 }, { per100: CARROT, grams: 100 }]
const TOTAL = { kcal: 119, proteinG: 3.9, fatG: 0.5, carbsG: 29.1 }
const product = (part: Partial<ProductDraft>): ProductDraft => ({
  id: crypto.randomUUID(),
  version: null,
  name: 'Вода',
  per100: { kcal: '0', proteinG: '0', fatG: '0', carbsG: '0' },
  unitWeightG: '',
  ...part,
})

describe('dish', () => {
  it('U01 the control puree gives 119 kcal in total and 34 kcal per 100 g', () => {
    const { total, per100, ingredientsWeightG } = dishNutrition(puree, 350)
    expectNutrition(total, TOTAL)
    expect(ingredientsWeightG).toBe(400)
    expectNutrition(per100, { kcal: 34, proteinG: 390 / 350, fatG: 50 / 350, carbsG: 2910 / 350 })
    expect(NUTRIENTS.map((nutrient) => formatTenths(per100![nutrient]))).toEqual(['34', '1,1', '0,1', '8,3'])
  })

  it('U02 another cooked weight changes only the values per 100 g', () => {
    const { total, per100 } = dishNutrition(puree, 400)
    expectNutrition(total, TOTAL)
    expect(per100!.kcal).toBeCloseTo(29.75, 8)
  })

  it('U03 two portions of 175 g have 59.5 kcal each and 119 kcal together', () => {
    const per100 = dishNutrition(puree, 350).per100!
    const portion = forGrams(per100, 175)
    expectNutrition(portion, { kcal: 59.5, proteinG: 1.95, fatG: 0.25, carbsG: 14.55 })
    expect(formatKcal(portion.kcal)).toBe('60')
    // The sum is rounded once: 119, not 60 + 60.
    expect(formatKcal(addUp([portion, portion]).kcal)).toBe('119')
  })

  it('U10 without the cooked weight there is a total but no values per 100 g', () => {
    for (const weight of [null, undefined, 0]) {
      const { total, per100 } = dishNutrition(puree, weight)
      expectNutrition(total, TOTAL)
      expect(per100).toBeNull()
    }
  })
})

describe('portions', () => {
  it('U04 one apple gives 78 kcal and 180 g give 93.6 kcal', () => {
    expect(forGrams(APPLE, gramsForPieces(1, 150)).kcal).toBeCloseTo(78, 8)
    expect(forGrams(APPLE, 180).kcal).toBeCloseTo(93.6, 8)
    expect(gramsForPieces(0.5, 150)).toBe(75)
  })

  it('U13 a one-off portion adds its total, 100 g is not a limit and an empty field is an error', () => {
    const total = { kcal: 620, proteinG: 130, fatG: 20, carbsG: 40 }
    expect(portionNutrition({ total })).toEqual(total)
    expect(mealNutrition([{ total }, { per100: APPLE, grams: 150 }]).kcal).toBeCloseTo(698, 8)

    const meal = (proteinG: number | undefined) =>
      createMealSchema.safeParse({
        id: crypto.randomUUID(), eatenOn: '2026-05-12', eatenAt: '13:00', mealType: 'lunch', finish: [],
        portions: [{ kind: 'oneOff', name: 'Обід у кафе', total: { ...total, proteinG } }],
      })
    expect(meal(130).success).toBe(true)
    const rejected = meal(undefined)
    expect(rejected.success).toBe(false)
    expect(fieldErrors(rejected.error!)).toEqual({ 'portions.0.total.proteinG': 'Введіть число від 0' })
  })

  it('values are compared with the documented tolerance', () => {
    expect(sameNutrition(APPLE, { ...APPLE, kcal: APPLE.kcal + 1e-9 })).toBe(true)
    expect(sameNutrition(APPLE, { ...APPLE, fatG: APPLE.fatG + 1e-7 })).toBe(false)
  })
})

describe('number input', () => {
  it('U05 rejects everything that is not a number, a weight of zero too, but accepts zero energy', () => {
    for (const text of ['', ' ', '-5', 'текст', 'NaN', 'Infinity', '1,2,3', '1.2.3', '1,2.3', '1e3', ',', '12,', '9'.repeat(400)]) {
      expect(parseDecimal(text), text).toBeNull()
    }
    for (const unitWeightG of ['0', '-1', 'NaN', 'Infinity', 'сто']) {
      const result = parseProduct(product({ unitWeightG }))
      expect(result.ok ? null : result.fields).toEqual({ unitWeightG: 'Введіть вагу, більшу за 0' })
    }
    expect(parseProduct(product({})).ok).toBe(true)
    const incomplete = parseProduct(product({ per100: { kcal: '0', proteinG: '', fatG: '101', carbsG: '100' } }))
    expect(incomplete.ok ? null : incomplete.fields).toEqual({
      'per100.proteinG': 'Введіть число від 0',
      'per100.fatG': 'На 100 г продукту може бути до 100 г',
    })
    for (const grams of [NaN, Infinity, 0, -1, '150']) {
      const portions = [{ kind: 'product', productId: crypto.randomUUID(), productVersion: 1, grams }]
      const meal = { id: crypto.randomUUID(), eatenOn: '2026-05-12', eatenAt: '13:00', mealType: 'lunch', portions, finish: [] }
      expect(fieldErrors(createMealSchema.safeParse(meal).error!)).toEqual({ 'portions.0.grams': 'Введіть вагу, більшу за 0' })
    }
  })

  it('U06 a comma and a point mean the same, the cooked weight may exceed the ingredients', () => {
    expect(parseDecimal('12,5')).toBe(12.5)
    expect(parseDecimal(' 12.5 ')).toBe(12.5)
    expect(dishNutrition(puree, 900).per100!.kcal).toBeCloseTo((119 * 100) / 900, 8)
  })

  it('a stored number returns to the input without losing digits', () => {
    for (const value of [0, 0.1, 12.5, 1450, 0.0000001, 33.333333333333336]) {
      expect(parseDecimal(toDecimalInput(value))).toBe(value)
    }
  })
})

describe('period', () => {
  const water = { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 }
  const days = [
    { date: '2026-05-09', total: TOTAL },
    { date: '2026-05-10', total: null },
    { date: '2026-05-11', total: water },
  ]

  it('U07 a day without records is not in the average, a day with water is', () => {
    const result = summarizePeriod(days, '2026-05-12')
    expect(result).toMatchObject({ recordedDays: 2, averagedDays: 2, totalDays: 3 })
    expect(result.sum.kcal).toBe(119)
    expect(result.average!.kcal).toBe(59.5)
    expect(summarizePeriod([{ date: '2026-05-10', total: null }], '2026-05-12').average).toBeNull()
  })

  it('U11 today is in the sum but not in the average', () => {
    const today = { date: '2026-05-12', total: { ...water, kcal: 300 } }
    const result = summarizePeriod([...days, today], '2026-05-12')
    expect(result.sum.kcal).toBe(419)
    expect(result.average!.kcal).toBe(59.5)
    expect(result).toMatchObject({ recordedDays: 3, averagedDays: 2, totalDays: 4 })

    const onlyToday = summarizePeriod([today], '2026-05-12')
    expect(onlyToday.sum.kcal).toBe(300)
    expect(onlyToday.average).toBeNull()
  })
})
