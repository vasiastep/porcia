import { randomUUID } from 'node:crypto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addSource, newMealDraft } from '@/components/diary/meal-draft'
import { addDays } from '@/domain/dates'
import { formatTenths } from '@/domain/numbers'
import { createDish, finishDish, updateDish } from '@/server/actions/dishes'
import { createMeal, updateMeal } from '@/server/actions/meals'
import { Dish, Meal, Product } from '@/server/db/models'
import { getMeal, readDay } from '@/server/queries/diary'
import { getDish, listDishes } from '@/server/queries/dishes'
import { APPLE, BREAD } from '../support/samples'
import { addMeal, addProduct, addPuree, dishPortion, mealInput, namesForMeal, ok, productAmount, productPortion, search, TODAY } from './helpers'
import { signIn } from './request'

beforeEach(async () => {
  await signIn()
})

describe('dish', () => {
  it('the control puree is stored with its own values and shows 34 kcal per 100 g', async () => {
    const { id } = await addPuree(350)
    const [option] = await listDishes('available')
    expect(formatTenths(option!.per100!.kcal)).toBe('34')
    expect(await getDish(id)).toMatchObject({ status: 'available', cookedWeightG: 350, preparedOn: TODAY })
    await addMeal([dishPortion({ id, version: 1 }, 175)])
    await addMeal([dishPortion({ id, version: 1 }, 175)])
    expect((await readDay(TODAY)).total.kcal).toBeCloseTo(119, 8)
  })

  it('I16 a dish without the cooked weight cannot be eaten until it is weighed', async () => {
    const { id, input } = await addPuree()
    const { name, preparedOn } = input
    expect(await getDish(id)).toMatchObject({ status: 'cooking', cookedWeightG: null })
    expect(await namesForMeal()).not.toContain(name)
    expect((await search({ context: 'copyDish', kind: 'dish' })).body.items).toMatchObject([{ status: 'cooking', per100: null }])
    expect(await createMeal(mealInput([dishPortion({ id, version: 1 }, 100)]))).toMatchObject({ code: 'SOURCE_UNAVAILABLE' })
    expect(await finishDish({ id, expectedVersion: 1 })).toMatchObject({ ok: false, code: 'INVALID_INPUT' })

    const ingredients = (await getDish(id))!.ingredients.map(({ lineId, grams }) => ({ existingLineId: lineId, grams }))
    ok(await updateDish({ id, expectedVersion: 1, name, preparedOn, ingredients }))
    expect((await getDish(id))!.status).toBe('cooking')
    ok(await updateDish({ id, expectedVersion: 2, name, preparedOn, ingredients, cookedWeightG: 350 }))
    expect((await getDish(id))!.status).toBe('available')
    expect(await namesForMeal()).toContain(name)

    const withoutWeight = await updateDish({ id, expectedVersion: 3, name, preparedOn, ingredients })
    expect(withoutWeight).toMatchObject({ code: 'INVALID_INPUT', fields: { cookedWeightG: expect.any(String) } })
    expect(await Dish.findById(id).lean()).toMatchObject({ status: 'available', cookedWeightG: 350, version: 3 })
    expect(await Meal.countDocuments()).toBe(0)
  })

  it('the model itself rejects a weighed dish without a weight and a cooking one with it', async () => {
    const { id } = await addPuree(350)
    const { ingredients } = (await Dish.findById(id).lean())!
    const base = { name: 'Пюре', preparedOn: TODAY, ingredients }
    await expect(Dish.create({ _id: randomUUID(), ...base, status: 'available' })).rejects.toThrow()
    await expect(Dish.create({ _id: randomUUID(), ...base, status: 'cooking', cookedWeightG: 5 })).rejects.toThrow()
    await expect(Dish.create({ _id: randomUUID(), ...base, status: 'cooking', ingredients: [] })).rejects.toThrow()
  })

  it('a repeated creation is one dish, a product may appear once, the date may not be in the future', async () => {
    const { id, input } = await addPuree(350)
    expect(await createDish({ id, ...input })).toEqual({ ok: true, id, version: 1 })
    expect(await createDish({ id, ...input, name: 'Інша' })).toMatchObject({ code: 'VERSION_CONFLICT' })
    const twice = [...input.ingredients, input.ingredients[0]!]
    expect(await createDish({ ...input, id: randomUUID(), ingredients: twice })).toMatchObject({
      code: 'INVALID_INPUT', fields: { 'ingredients.2': expect.any(String) },
    })
    const tomorrow = { ...input, id: randomUUID(), preparedOn: addDays(TODAY, 3) }
    expect(await createDish(tomorrow)).toMatchObject({ code: 'INVALID_INPUT', fields: { preparedOn: expect.any(String) } })
    expect(await Dish.countDocuments()).toBe(1)
  })
})

describe('mixed meal', () => {
  it('two dishes with the same name are chosen by id and one source has one line', async () => {
    const first = await addPuree(350)
    const second = await addPuree(700)
    const { items } = (await search({ context: 'meal', kind: 'dish', q: 'пюре' })).body
    expect(items.map(({ id }) => id)).toEqual([second.id, first.id])

    const bread = await addProduct('Хліб', BREAD)
    const { id } = await addMeal([dishPortion(first, 175), dishPortion(second, 175), productPortion(bread, 40)])
    const { lines } = (await getMeal(id))!
    expect(lines.map((line) => (line.kind === 'oneOff' ? null : line.sourceId))).toEqual([first.id, second.id, bread.id])
    expect((await readDay(TODAY)).total.kcal).toBeCloseTo(59.5 + 29.75 + 100, 8)

    expect(await createMeal(mealInput([dishPortion(first, 10), dishPortion(first, 20)]))).toMatchObject({ code: 'INVALID_INPUT' })
    const again = mealInput([{ existingLineId: lines[0]!.lineId, grams: 10 }, dishPortion(first, 20)])
    expect(await updateMeal({ ...again, id, expectedVersion: 1 })).toMatchObject({
      code: 'INVALID_INPUT', fields: { 'portions.1': expect.any(String) },
    })
    expect(await createMeal(mealInput([dishPortion(first, 351)]))).toMatchObject({
      code: 'INVALID_INPUT', fields: { 'portions.0.grams': expect.stringContaining('350') },
    })
  })

  it('I11 a foreign line, forged totals and an unknown finished dish are rejected', async () => {
    const puree = await addPuree(350)
    const other = await addPuree(400)
    const apple = await addProduct('Яблуко', APPLE)
    const mine = await addMeal([productPortion(apple, 150)])
    const foreign = await addMeal([dishPortion(puree, 100)])
    const foreignLine = (await getMeal(foreign.id))!.lines[0]!.lineId
    const before = await Meal.find().lean()

    const edit = (portions: unknown[], finish: unknown[] = []) =>
      updateMeal({ ...mealInput(portions as never, { finish: finish as never }), id: mine.id, expectedVersion: 1 })
    expect(await edit([{ existingLineId: foreignLine, grams: 5 }])).toMatchObject({
      code: 'INVALID_INPUT', fields: { 'portions.0': expect.any(String) },
    })
    const line = { existingLineId: (await getMeal(mine.id))!.lines[0]!.lineId, grams: 150 }
    expect(await edit([line, line])).toMatchObject({ code: 'INVALID_INPUT' })
    for (const forged of [{ ...line, per100: { ...APPLE, kcal: 1 } }, { ...productPortion(apple, 150), kcal: 1 }]) {
      expect(await edit([forged])).toMatchObject({ code: 'INVALID_INPUT' })
    }
    expect(await edit([line], [{ dishId: other.id, expectedVersion: 1 }])).toMatchObject({
      code: 'INVALID_INPUT', fields: { finish: expect.any(String) },
    })
    expect(await edit([line], [{ dishId: 'не ідентифікатор', expectedVersion: 1 }])).toMatchObject({ code: 'INVALID_INPUT' })
    expect(await Meal.find().lean()).toEqual(before)
    expect(await Dish.countDocuments({ status: 'finished' })).toBe(0)
  })

  it('I24 one-off portions are corrected one by one and never become products', async () => {
    const total = { kcal: 620, proteinG: 130, fatG: 20, carbsG: 40 }
    const cafe = { kind: 'oneOff' as const, name: 'Обід у кафе', total }
    const { id } = await addMeal([cafe, cafe])
    const [first, second] = (await getMeal(id))!.lines
    const corrected = [
      { ...cafe, existingLineId: first!.lineId },
      { ...cafe, existingLineId: second!.lineId, total: { ...total, kcal: 500 } },
    ]
    ok(await updateMeal({ ...mealInput(corrected), id, expectedVersion: 1 }))
    expect((await getMeal(id))!.lines).toMatchObject([
      { lineId: first!.lineId, total }, { lineId: second!.lineId, total: { kcal: 500 } },
    ])
    expect((await readDay(TODAY)).total.kcal).toBe(1120)

    const apple = await addProduct('Яблуко', APPLE)
    for (const changed of [
      { existingLineId: first!.lineId, grams: 100 },
      { ...productPortion(apple, 100), existingLineId: first!.lineId },
    ]) {
      expect(await updateMeal({ ...mealInput([changed as never]), id, expectedVersion: 2 })).toMatchObject({ code: 'INVALID_INPUT' })
    }
    const withApple = await addMeal([productPortion(apple, 100)])
    const productLine = (await getMeal(withApple.id))!.lines[0]!.lineId
    const turned = { ...mealInput([{ ...cafe, existingLineId: productLine }]), id: withApple.id, expectedVersion: 1 }
    expect(await updateMeal(turned)).toMatchObject({ code: 'INVALID_INPUT' })
    expect((await Product.find().lean()).map(({ name }) => name)).toEqual(['Яблуко'])
    expect(await namesForMeal('кафе')).toEqual([])
    expect(await namesForMeal()).toEqual(['Яблуко'])
  })

  it('I26 a hint that no longer fits into the dish is dropped, a new dish is among the recent ones', async () => {
    const apple = await addProduct('Яблуко', APPLE)
    const puree = await addPuree(350)
    await addMeal([dishPortion(puree, 300)])
    await addMeal([productPortion(apple, 150)])
    const { ingredients, name } = (await getDish(puree.id))!
    const lines = ingredients.map(({ lineId, grams }) => ({ existingLineId: lineId, grams }))
    ok(await updateDish({
      id: puree.id, expectedVersion: 1, name, preparedOn: TODAY, ingredients: lines, cookedWeightG: 200, recordedPortions: 'keep',
    }))
    const soup = await createDish({
      id: randomUUID(), name: 'Свіжий суп', preparedOn: addDays(TODAY, -3), cookedWeightG: 500, ingredients: [productAmount(apple, 100)],
    })
    ok(soup)
    const { items } = (await search({ context: 'meal', kind: 'all', q: '' })).body
    expect(items.slice(0, 3).map((item) => item.name)).toEqual(['Свіжий суп', 'Яблуко', name])
    expect(items[2]).toMatchObject({ lastGrams: 300, cookedWeightG: 200 })
    expect(addSource(newMealDraft(null, new Date()), items[2]!).draft.lines[0]).toMatchObject({ grams: '' })
  })
})
