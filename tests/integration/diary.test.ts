import { randomUUID } from 'node:crypto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addSource, mealDraft, newMealDraft } from '@/components/diary/meal-draft'
import { isRefreshable, type SourceLine } from '@/components/sources/source-line'
import { addDays } from '@/domain/dates'
import { saveGoal } from '@/server/actions/goal'
import { createMeal, updateMeal } from '@/server/actions/meals'
import { createProduct, updateProduct } from '@/server/actions/products'
import { Goal, Meal, Product } from '@/server/db/models'
import { getMeal, readDay } from '@/server/queries/diary'
import { readGoal } from '@/server/queries/goal'
import { getProduct, listProducts } from '@/server/queries/products'
import { APPLE, BREAD, GOAL } from '../support/samples'
import { addMeal, addProduct, mealInput, namesForMeal, ok, productPortion, search, TODAY } from './helpers'
import { request, signIn } from './request'

beforeEach(async () => {
  await signIn()
})

describe('access', () => {
  it('I03 search and private actions without a session read and write nothing', async () => {
    const apple = await addProduct('Яблуко', APPLE)
    const meal = await addMeal([productPortion(apple, 150)])
    const stored = async () => [await Product.find().lean(), await Meal.find().lean(), await Goal.find().lean()]
    const before = await stored()
    request.cookies.clear()

    const found = await search({ context: 'meal', kind: 'all', q: 'яблуко' })
    expect(found.status).toBe(401)
    expect(JSON.stringify(found.body)).not.toContain('Яблуко')
    expect(found.headers.get('cache-control')).toBe('private, no-store')

    const answers = [
      await createProduct({ id: randomUUID(), name: 'Груша', per100: APPLE }),
      await updateProduct({ id: apple.id, expectedVersion: 1, name: 'Груша', per100: APPLE }),
      await createMeal(mealInput([productPortion(apple, 10)])),
      await updateMeal({ ...mealInput([productPortion(apple, 10)]), id: meal.id, expectedVersion: 1 }),
      await saveGoal({ perDay: GOAL }),
    ]
    for (const answer of answers) expect(answer).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' })
    for (const read of [() => readDay(TODAY), () => listProducts(), () => getProduct(apple.id), () => getMeal(meal.id), readGoal]) {
      await expect(read()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
    }
    expect(await stored()).toEqual(before)
  })

  it('the search accepts only documented combinations and treats the text literally', async () => {
    await addProduct('Йогурт 2.5%', APPLE)
    for (const params of [
      { context: 'meal', kind: 'recipe' },
      { context: 'ingredient', kind: 'dish' },
      { context: 'copyDish', kind: 'all' },
      { context: 'meal', kind: 'all', q: 'й', name: 'x' },
      { context: 'meal', kind: 'all', cursor: '-1' },
    ]) {
      expect((await search(params as unknown as Record<string, string>)).status).toBe(400)
    }
    expect(await namesForMeal('2.5')).toEqual(['Йогурт 2.5%'])
    expect(await namesForMeal('.*')).toEqual([])
    expect(await namesForMeal('  йОГУРТ   2')).toEqual(['Йогурт 2.5%'])
  })
})

describe('products', () => {
  it('I27 the apostrophe does not matter and the list follows the Ukrainian alphabet', async () => {
    for (const name of ['М’ясо', 'Їжачок', 'Ікра', 'Яблуко']) await addProduct(name, APPLE)
    expect(await namesForMeal("м'ясо")).toEqual(['М’ясо'])
    expect((await listProducts("М'ЯСО")).map(({ name }) => name)).toEqual(['М’ясо'])
    expect((await listProducts()).map(({ name }) => name)).toEqual(['Ікра', 'Їжачок', 'М’ясо', 'Яблуко'])
  })

  it('I14 the second of two edits with the same version gets a conflict', async () => {
    const apple = await addProduct('Яблуко', APPLE, 150)
    const edit = (name: string) => updateProduct({ id: apple.id, expectedVersion: 1, name, per100: APPLE })
    const [first, second] = await Promise.all([edit('Яблуко зелене'), edit('Яблуко червоне')])
    const results = [first, second]
    expect(results.filter(({ ok }) => ok)).toHaveLength(1)
    expect(results.find(({ ok }) => !ok)).toMatchObject({ code: 'VERSION_CONFLICT' })
    const stored = await Product.collection.findOne({})
    expect(stored).toMatchObject({ version: 2 })
    expect(stored).not.toHaveProperty('__v')
    expect(stored).not.toHaveProperty('unitWeightG')

    const meal = await addMeal([productPortion({ id: apple.id, version: 2 }, 150)])
    const lineId = (await getMeal(meal.id))!.lines[0]!.lineId
    const change = (grams: number) =>
      updateMeal({ ...mealInput([{ existingLineId: lineId, grams }]), id: meal.id, expectedVersion: 1 })
    expect(await change(200)).toMatchObject({ ok: true, version: 2 })
    expect(await change(100)).toMatchObject({ ok: false, code: 'VERSION_CONFLICT' })
    // The repeated request of the first tab only confirms what is stored.
    expect(await change(200)).toMatchObject({ ok: true, version: 2 })
  })

  it('a repeated creation returns the stored product and never a second one', async () => {
    const input = { id: randomUUID(), name: 'Яблуко', per100: APPLE }
    ok(await createProduct(input))
    ok(await createProduct(input))
    expect(await Product.countDocuments()).toBe(1)
    expect(await createProduct({ ...input, name: 'Груша' })).toMatchObject({ code: 'VERSION_CONFLICT' })
  })
})

describe('meals', () => {
  it('two snacks stay separate and the day adds them up', async () => {
    const apple = await addProduct('Яблуко', APPLE)
    await addMeal([productPortion(apple, 180)], { mealType: 'snack', eatenAt: '16:00' })
    await addMeal([productPortion(apple, 150)], { mealType: 'snack', eatenAt: '11:00' })
    const day = await readDay(TODAY)
    expect(day.meals.map(({ eatenAt }) => eatenAt)).toEqual(['11:00', '16:00'])
    expect(day.total.kcal).toBeCloseTo(78 + 93.6, 8)
    expect((await readDay(addDays(TODAY, 1))).previous.meals).toHaveLength(2)
  })

  it('I08 the same draft sent twice, also in parallel, is one meal', async () => {
    const apple = await addProduct('Яблуко', APPLE)
    const input = mealInput([productPortion(apple, 150)])
    const results = await Promise.all([createMeal(input), createMeal(input)])
    results.push(await createMeal(input))
    for (const result of results) expect(result).toEqual({ ok: true, id: input.id, version: 1 })
    expect(await Meal.countDocuments()).toBe(1)
    const other = { ...input, portions: [productPortion(apple, 151)] }
    expect(await createMeal(other)).toMatchObject({ code: 'VERSION_CONFLICT' })
  })

  it('I23 a new name of the product offers no refresh, a date in three days is rejected', async () => {
    const apple = await addProduct('Яблуко', APPLE)
    const { id } = await addMeal([productPortion(apple, 150)])
    ok(await updateProduct({ id: apple.id, expectedVersion: 1, name: 'Яблуко Голден', per100: APPLE }))
    const line = mealDraft((await getMeal(id))!).lines[0] as SourceLine
    expect(line).toMatchObject({ name: 'Яблуко', current: { name: 'Яблуко Голден', version: 2 } })
    expect(isRefreshable(line)).toBe(false)

    ok(await updateProduct({ id: apple.id, expectedVersion: 2, name: 'Яблуко Голден', per100: { ...APPLE, kcal: 60 } }))
    expect(isRefreshable(mealDraft((await getMeal(id))!).lines[0] as SourceLine)).toBe(true)

    const future = mealInput([productPortion({ id: apple.id, version: 3 }, 1)], { eatenOn: addDays(TODAY, 3) })
    expect(await createMeal(future)).toMatchObject({ code: 'INVALID_INPUT', fields: { eatenOn: expect.any(String) } })
    const moved = { ...mealInput([{ existingLineId: line.key, grams: 1 }]), id, eatenOn: addDays(TODAY, 3), expectedVersion: 1 }
    expect(await updateMeal(moved)).toMatchObject({ code: 'INVALID_INPUT' })
    expect(await Meal.countDocuments()).toBe(1)
  })

  it('I26 the hint is the weight from the meal that was entered last, even for a past day', async () => {
    const apple = await addProduct('Яблуко', APPLE, 150)
    await addProduct('Хліб', BREAD)
    await addMeal([productPortion(apple, 150)])
    await addMeal([productPortion(apple, 180)], { eatenOn: addDays(TODAY, -5) })
    const { items } = (await search({ context: 'meal', kind: 'all', q: '' })).body
    expect(items.map(({ name, lastGrams }) => [name, lastGrams])).toEqual([['Яблуко', 180], ['Хліб', null]])
    const { draft } = addSource(newMealDraft(null, new Date()), items[0]!)
    expect(draft.lines[0]).toMatchObject({ grams: '180', per100: APPLE })
  })

  it('a changed source stops the save and comes back with its current values', async () => {
    const apple = await addProduct('Яблуко', APPLE)
    ok(await updateProduct({ id: apple.id, expectedVersion: 1, name: 'Яблуко', per100: { ...APPLE, kcal: 60 } }))
    const result = await createMeal(mealInput([productPortion(apple, 150)]))
    expect(result).toMatchObject({
      code: 'VERSION_CONFLICT',
      fields: { 'portions.0': expect.stringContaining('Яблуко') },
      sources: [{ line: 0, source: { id: apple.id, version: 2, per100: { kcal: 60 } } }],
    })
    expect(await Meal.countDocuments()).toBe(0)
  })

  it('the search returns 20 results at a time', async () => {
    for (let index = 10; index < 32; index += 1) await addProduct(`Продукт ${index}`, APPLE)
    const first = (await search({ context: 'ingredient', kind: 'product', q: 'продукт' })).body
    expect(first.items).toHaveLength(20)
    const rest = (await search({ context: 'ingredient', kind: 'product', q: 'продукт', cursor: first.nextCursor! })).body
    expect(rest.items.map(({ name }) => name)).toEqual(['Продукт 30', 'Продукт 31'])
    expect(rest.nextCursor).toBeUndefined()
  })
})
