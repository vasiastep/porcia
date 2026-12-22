import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dishDraft } from '@/components/dishes/dish-draft'
import { addSource, copiedMealDraft, newMealDraft, parseMeal } from '@/components/diary/meal-draft'
import { changeLine, isRefreshable, type SourceLine } from '@/components/sources/source-line'
import { addDays } from '@/domain/dates'
import type { Nutrition } from '@/domain/types'
import { deleteDish, deleteMeal, deleteProduct, deleteRecipe } from '@/server/actions/deletion'
import { createDish, finishDish, restoreDish, updateDish } from '@/server/actions/dishes'
import { createMeal, updateMeal } from '@/server/actions/meals'
import { updateProduct } from '@/server/actions/products'
import { createRecipe, saveRecipeFromDish, updateRecipe } from '@/server/actions/recipes'
import { Dish, Meal, Product, Recipe } from '@/server/db/models'
import { getMeal, readDay } from '@/server/queries/diary'
import { getDish, getDishOption } from '@/server/queries/dishes'
import { draftFromDish, draftFromMeal, draftFromRecipe } from '@/server/queries/drafts'
import { getRecipe, listRecipes } from '@/server/queries/recipes'
import { readStats } from '@/server/queries/stats'
import { APPLE, BREAD } from '../support/samples'
import { addMeal, addProduct, addPuree, dishPortion, mealInput, namesForMeal, ok, productAmount, productPortion, search, TODAY } from './helpers'
import { request, signIn } from './request'

const YESTERDAY = addDays(TODAY, -1)

beforeEach(async () => {
  await signIn()
})
afterEach(() => {
  vi.restoreAllMocks()
})

const everything = async () => ({
  dishes: await Dish.find().sort({ _id: 1 }).lean(),
  meals: await Meal.find().sort({ _id: 1 }).lean(),
})
const storedLines = async (dishId: string) =>
  (await getDish(dishId))!.ingredients.map(({ lineId, grams }) => ({ existingLineId: lineId, grams }))
/** The request of an edit form where nothing was changed yet. */
async function dishEdit(dishId: string) {
  const { id, version, name, preparedOn, cookedWeightG } = (await getDish(dishId))!
  return { id, expectedVersion: version, name, preparedOn, cookedWeightG: cookedWeightG!, ingredients: await storedLines(dishId) }
}
const oneLine = async (mealId: string) => (await getMeal(mealId))!.lines[0]!

describe('history', () => {
  it('I04 a changed product does not touch the dish, a changed dish does not touch the meal', async () => {
    const puree = await addPuree(350)
    const lunch = await addMeal([dishPortion(puree, 175)])
    const before = await everything()
    ok(await updateProduct({ id: puree.pumpkin.id, expectedVersion: 1, name: 'Гарбуз', per100: { ...APPLE, kcal: 90 } }))
    expect(await everything()).toEqual(before)

    ok(await updateDish({ ...(await dishEdit(puree.id)), cookedWeightG: 700, recordedPortions: 'keep' }))
    expect((await getDish(puree.id))!.cookedWeightG).toBe(700)
    expect(await Meal.find().lean()).toEqual(before.meals)
    expect(await oneLine(lunch.id)).toMatchObject({ grams: 175, cookedWeightG: 350, per100: { kcal: 34 } })
  })

  it('I12 a new cooking from a recipe changes neither the recipe nor the earlier dish', async () => {
    const first = await addPuree(350, { preparedOn: YESTERDAY })
    const recipeId = randomUUID()
    ok(await saveRecipeFromDish({ id: recipeId, dishId: first.id, dishVersion: 1 }))
    ok(await saveRecipeFromDish({ id: recipeId, dishId: first.id, dishVersion: 1 }))
    expect(await listRecipes()).toEqual([{ id: recipeId, name: 'Пюре', products: 2 }])
    const recipe = await Recipe.findById(recipeId).lean()
    const dish = await Dish.findById(first.id).lean()

    const draft = (await draftFromRecipe(recipeId))!
    expect(draft).toMatchObject({ name: 'Пюре', missing: [], lines: [{ grams: 300 }, { grams: 100 }] })
    const ingredients = draft.lines.map(({ product, grams }) => productAmount(product, grams / 2))
    const id = randomUUID()
    ok(await createDish({ id, name: draft.name, preparedOn: TODAY, cookedWeightG: 190, ingredients }))
    expect(await getDish(id)).toMatchObject({ preparedOn: TODAY, cookedWeightG: 190, ingredients: [{ grams: 150 }, { grams: 50 }] })
    expect(await Recipe.findById(recipeId).lean()).toEqual(recipe)
    expect(await Dish.findById(first.id).lean()).toEqual(dish)
  })

  it('cooking again takes current products and marks only changed nutrition', async () => {
    const { id, pumpkin, carrot } = await addPuree(350)
    ok(await updateProduct({ id: pumpkin.id, expectedVersion: 1, name: 'Гарбуз', per100: { ...pumpkin.per100, kcal: 30 } }))
    ok(await updateProduct({ id: carrot.id, expectedVersion: 1, name: 'Морква молода', per100: carrot.per100, unitWeightG: 80 }))
    ok(await finishDish({ id, expectedVersion: 1 }))
    expect(await draftFromDish(id)).toMatchObject({
      name: 'Пюре',
      lines: [
        { product: { version: 2, per100: { kcal: 30 } }, grams: 300, changedFromKcal: 26 },
        { product: { version: 2, name: 'Морква молода' }, grams: 100, changedFromKcal: null },
      ],
    })
  })

  it('a deleted product stays in the recipe as a line that has to be replaced', async () => {
    const apple = await addProduct('Яблуко', APPLE)
    const bread = await addProduct('Хліб', BREAD)
    const id = randomUUID()
    const items = [{ productId: apple.id, grams: 100 }, { productId: bread.id, grams: 50 }]
    ok(await createRecipe({ id, name: 'Шарлотка', items }))
    await Product.deleteOne({ _id: bread.id })
    expect((await getRecipe(id))!.items).toMatchObject([{ product: { name: 'Яблуко' } }, { product: null }])
    expect(await draftFromRecipe(id)).toMatchObject({ lines: [{ grams: 100 }], missing: [expect.any(String)] })
    expect(await updateRecipe({ id, expectedVersion: 1, name: 'Пиріг', items })).toMatchObject({
      code: 'SOURCE_UNAVAILABLE', fields: { 'items.1': expect.any(String) },
    })
    expect(await updateRecipe({ id, expectedVersion: 1, name: 'Пиріг', items: [items[0]!] })).toMatchObject({ version: 2 })
  })
})

describe('availability', () => {
  it('I05 a finished dish leaves the meal search, stays for copying and can be restored', async () => {
    const first = await addPuree(350)
    const second = await addPuree(350)
    ok(await finishDish({ id: first.id, expectedVersion: 1 }))
    // The answer was lost and the phone repeats the request.
    ok(await finishDish({ id: first.id, expectedVersion: 1 }))
    const found = async (context: string) => (await search({ context, kind: 'dish', q: 'пюре' })).body.items.map(({ id }) => id)
    expect(await found('meal')).toEqual([second.id])
    expect((await found('copyDish')).sort()).toEqual([first.id, second.id].sort())
    ok(await restoreDish({ id: first.id, expectedVersion: 2 }))
    expect((await found('meal')).sort()).toEqual([first.id, second.id].sort())
    expect(await restoreDish({ id: second.id, expectedVersion: 1 })).toMatchObject({ code: 'INVALID_INPUT' })
  })

  it('I06 a draft with «Остання порція» that is closed without saving changes nothing', async () => {
    const puree = await addPuree(350)
    const before = await everything()
    const option = (await getDishOption(puree.id))!
    const added = addSource({ ...newMealDraft(null, new Date()), mealType: 'lunch' }, option)
    const draft = changeLine(added.draft, added.key, { grams: '100', finish: true })
    expect(parseMeal(draft, TODAY)).toMatchObject({ ok: true, input: { finish: [{ dishId: puree.id, expectedVersion: 1 }] } })
    expect(await everything()).toEqual(before)
  })

  it('I07 a failure between the meal and the status rolls everything back', async () => {
    const puree = await addPuree(350)
    const input = mealInput([dishPortion(puree, 175)], { finish: [{ dishId: puree.id, expectedVersion: 1 }] })
    const before = await everything()
    const mealsInsideTransaction: number[] = []
    vi.spyOn(Dish, 'updateOne').mockImplementationOnce(((_filter: unknown, _update: unknown, options: { session: never }) => ({
      then: (_resolve: unknown, reject: (error: Error) => void) =>
        Meal.countDocuments().session(options.session).then((count) => {
          mealsInsideTransaction.push(count)
          reject(new Error('simulated failure'))
        }),
    })) as never)
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    expect(await createMeal(input)).toMatchObject({ ok: false, code: 'SAVE_UNCONFIRMED' })
    // The meal had been written before the failure, so the rollback is what removed it.
    expect(mealsInsideTransaction).toEqual([1])
    expect(await everything()).toEqual(before)

    ok(await createMeal(input))
    expect(await Meal.countDocuments()).toBe(1)
    expect((await getDish(puree.id))).toMatchObject({ status: 'finished', version: 2 })
  })

  it('I08 a repeated last portion is confirmed although the dish is already finished', async () => {
    const puree = await addPuree(350)
    const input = mealInput([dishPortion(puree, 175)], { finish: [{ dishId: puree.id, expectedVersion: 1 }] })
    ok(await createMeal(input))
    expect(await createMeal(input)).toEqual({ ok: true, id: input.id, version: 1 })
    expect(await Meal.countDocuments()).toBe(1)
    expect((await getDish(puree.id))!.version).toBe(2)

    const other = await addPuree(350)
    const parallel = mealInput([dishPortion(other, 175)], { finish: [{ dishId: other.id, expectedVersion: 1 }] })
    const results = await Promise.all([createMeal(parallel), createMeal(parallel)])
    for (const result of results) expect(result).toMatchObject({ ok: true, id: parallel.id })
    expect(await Meal.countDocuments()).toBe(2)
  })

  it('I09 a dish finished in another tab is rejected and the message names its line', async () => {
    const puree = await addPuree(350)
    const apple = await addProduct('Яблуко', APPLE)
    const input = mealInput([productPortion(apple, 150), dishPortion(puree, 175)])
    ok(await finishDish({ id: puree.id, expectedVersion: 1 }))
    const answer = await createMeal(input)
    expect(answer).toMatchObject({ code: 'SOURCE_UNAVAILABLE', message: expect.stringContaining('Пюре') })
    expect(Object.keys((answer as { fields: object }).fields)).toEqual(['portions.1'])
    expect(await Meal.countDocuments()).toBe(0)
    // The rest of the draft is still valid.
    ok(await createMeal({ ...input, portions: [input.portions[0]!] }))
  })

  it('I10 the weight of an old portion of a finished dish changes with its stored values', async () => {
    const puree = await addPuree(350)
    const { id } = await addMeal([dishPortion(puree, 175)], { finish: [{ dishId: puree.id, expectedVersion: 1 }] })
    const { lineId } = await oneLine(id)
    ok(await updateMeal({ ...mealInput([{ existingLineId: lineId, grams: 100 }]), id, expectedVersion: 1 }))
    expect((await readDay(TODAY)).total.kcal).toBeCloseTo(34, 8)
    expect((await getDish(puree.id))!.status).toBe('finished')
    expect(await namesForMeal('пюре')).toEqual([])
  })
})

describe('copies and dates', () => {
  it('I13 a moved meal changes both days, a deleted one leaves the dish as it is', async () => {
    const puree = await addPuree(350)
    const { id } = await addMeal([dishPortion(puree, 175)], { finish: [{ dishId: puree.id, expectedVersion: 1 }] })
    const { lineId } = await oneLine(id)
    const moved = mealInput([{ existingLineId: lineId, grams: 175 }], { eatenOn: YESTERDAY })
    ok(await updateMeal({ ...moved, id, expectedVersion: 1 }))
    expect((await readDay(TODAY)).total.kcal).toBe(0)
    expect((await readDay(YESTERDAY)).total.kcal).toBeCloseTo(59.5, 8)
    expect(await readStats(YESTERDAY, TODAY)).toMatchObject([{ total: { kcal: expect.closeTo(59.5, 8) } }, { total: null }])
    const dish = await Dish.findById(puree.id).lean()
    ok(await deleteMeal({ id, expectedVersion: 2 }))
    ok(await deleteMeal({ id, expectedVersion: 2 }))
    expect((await readDay(YESTERDAY)).meals).toEqual([])
    expect(await readStats(YESTERDAY, TODAY)).toEqual([{ date: YESTERDAY, total: null }, { date: TODAY, total: null }])
    expect(await Dish.findById(puree.id).lean()).toEqual(dish)
  })

  it('I24 a copy keeps one-off portions, takes current sources and names the skipped dishes', async () => {
    const puree = await addPuree(350)
    const apple = await addProduct('Яблуко', APPLE)
    const cafe = { kind: 'oneOff' as const, name: 'Чізкейк', total: { kcal: 410, proteinG: 7, fatG: 28, carbsG: 32 } }
    const { id } = await addMeal([dishPortion(puree, 175), productPortion(apple, 150), cafe, cafe], {
      eatenOn: YESTERDAY, eatenAt: '19:05', finish: [{ dishId: puree.id, expectedVersion: 1 }],
    })
    ok(await updateProduct({ id: apple.id, expectedVersion: 1, name: 'Яблуко', per100: { ...APPLE, kcal: 60 } }))
    const original = await Meal.findById(id).lean()

    const view = (await draftFromMeal(id))!
    expect(view).toMatchObject({ eatenAt: '19:05', mealType: 'lunch', skipped: ['Пюре'] })
    const parsed = parseMeal(copiedMealDraft(view, TODAY, new Date()), TODAY)
    if (!parsed.ok) throw new Error('The copy must be valid')
    const copy = await createMeal({ id: randomUUID(), ...parsed.input })
    const copied = (await getMeal(ok(copy).id))!
    expect(copied).toMatchObject({ eatenOn: TODAY, eatenAt: '19:05' })
    expect(copied.lines).toMatchObject([{ name: 'Яблуко', grams: 150, per100: { kcal: 60 } }, { total: cafe.total }, { total: cafe.total }])
    const oldIds = original!.portions.map(({ lineId }) => lineId)
    expect(copied.lines.some(({ lineId }) => oldIds.includes(lineId))).toBe(false)
    expect(await Meal.findById(id).lean()).toEqual(original)
    expect(await namesForMeal('чізкейк')).toEqual([])
  })
})

describe('correction of a recorded dish', () => {
  async function recordedTwice() {
    const puree = await addPuree(530)
    const apple = await addProduct('Яблуко', APPLE)
    const first = await addMeal([dishPortion(puree, 175), productPortion(apple, 150)], { eatenOn: YESTERDAY })
    const second = await addMeal([dishPortion(puree, 175)])
    return { puree, first, second }
  }

  it('I17 the owner is asked first, then the dish and both meals change together', async () => {
    const { puree, first, second } = await recordedTwice()
    const before = await everything()
    expect((await oneLine(second.id)) as { per100: Nutrition }).toMatchObject({ per100: { kcal: expect.closeTo((119 * 100) / 530, 8) } })
    const edit = { ...(await dishEdit(puree.id)), cookedWeightG: 350, name: 'Пюре з гарбуза', preparedOn: YESTERDAY }
    expect(await updateDish(edit)).toMatchObject({ code: 'RECORDED_PORTIONS', affectedMeals: 2 })
    expect(await everything()).toEqual(before)

    ok(await updateDish({ ...edit, recordedPortions: 'update' }))
    expect((await readDay(TODAY)).total.kcal).toBeCloseTo(59.5, 8)
    expect((await readDay(YESTERDAY)).total.kcal).toBeCloseTo(59.5 + 78, 8)
    const after = await everything()
    expect(after.dishes[0]!.version).toBe(2)
    for (const meal of after.meals) {
      const old = before.meals.find(({ _id }) => _id === meal._id)!
      expect(meal.version).toBe(old.version + 1)
      expect(meal.portions[0]).toMatchObject({
        lineId: old.portions[0]!.lineId, grams: 175, name: 'Пюре з гарбуза', preparedOn: YESTERDAY, cookedWeightG: 350, dishVersion: 2,
      })
      expect(meal.portions.slice(1)).toEqual(old.portions.slice(1))
    }
    // The lost answer: the same request is confirmed and changes nothing more.
    ok(await updateDish({ ...edit, recordedPortions: 'update' }))
    expect(await everything()).toEqual(after)
    expect([first.version, second.version]).toEqual([1, 1])
  })

  it('I18 a failure on the second meal and a weight below a portion leave everything as it was', async () => {
    const { puree } = await recordedTwice()
    const before = await everything()
    const edit = { ...(await dishEdit(puree.id)), recordedPortions: 'update' as const }

    const write = Meal.updateOne.bind(Meal)
    let calls = 0
    const spy = vi.spyOn(Meal, 'updateOne').mockImplementation(((...args: Parameters<typeof write>) => {
      calls += 1
      if (calls === 2) throw new Error('simulated failure')
      return write(...args)
    }) as never)
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    expect(await updateDish({ ...edit, cookedWeightG: 350 })).toMatchObject({ code: 'SAVE_UNCONFIRMED' })
    expect(calls).toBe(2)
    expect(await everything()).toEqual(before)
    spy.mockRestore()

    const small = await updateDish({ ...edit, cookedWeightG: 174 })
    expect(small).toMatchObject({ code: 'PORTION_EXCEEDS_DISH', message: expect.stringContaining('13:00') })
    expect(await everything()).toEqual(before)
  })

  it('I19 a new name and a dish without portions are saved without a question', async () => {
    const { puree, second } = await recordedTwice()
    ok(await updateDish({ ...(await dishEdit(puree.id)), name: 'Інша назва' }))
    expect((await getDish(puree.id))!.name).toBe('Інша назва')
    expect((await oneLine(second.id)).name).toBe('Пюре')

    const free = await addPuree(350)
    const edit = await dishEdit(free.id)
    ok(await updateDish({ ...edit, ingredients: [{ ...edit.ingredients[0]!, grams: 500 }] }))
    expect((await getDish(free.id))!.ingredients).toHaveLength(1)
  })

  it('I22 corrected values reach a stored line only through its refresh', async () => {
    const wrong = await addProduct('Йогурт', { ...APPLE, kcal: 520 })
    const snack = await addMeal([productPortion(wrong, 150)])
    const dish = ok(await createDish({
      id: randomUUID(), name: 'Смузі', preparedOn: TODAY, cookedWeightG: 200, ingredients: [productAmount(wrong, 200)],
    }))
    const drink = await addMeal([dishPortion(dish, 100)], { finish: [{ dishId: dish.id, expectedVersion: 1 }] })
    ok(await updateProduct({ id: wrong.id, expectedVersion: 1, name: 'Йогурт', per100: { ...APPLE, kcal: 52 } }))
    const line = await oneLine(snack.id)

    const refresh = (refreshVersion: number) =>
      updateMeal({ ...mealInput([{ existingLineId: line.lineId, grams: 150, refreshVersion }]), id: snack.id, expectedVersion: 1 })
    expect(await refresh(1)).toMatchObject({ code: 'VERSION_CONFLICT', sources: [{ line: 0, source: { version: 2 } }] })
    ok(await refresh(2))
    const refreshed = (await getMeal(snack.id))!
    expect(refreshed.lines[0]).toMatchObject({ lineId: line.lineId, grams: 150, per100: { kcal: 52 } })
    expect((await readDay(TODAY)).meals.find(({ id }) => id === snack.id)!.total.kcal).toBeCloseTo(78, 8)

    // The ingredient of a recorded dish: the same question as for any other correction.
    const ingredient = dishDraft((await getDish(dish.id))!).lines[0] as SourceLine
    expect(isRefreshable(ingredient)).toBe(true)
    const edit = await dishEdit(dish.id)
    const correction = { ...edit, ingredients: [{ ...edit.ingredients[0]!, refreshVersion: 2 }] }
    expect(await updateDish({ ...edit, ingredients: [{ ...edit.ingredients[0]!, refreshVersion: 1 }] })).toMatchObject({ code: 'VERSION_CONFLICT' })
    expect(await updateDish(correction)).toMatchObject({ code: 'RECORDED_PORTIONS', affectedMeals: 1 })
    ok(await updateDish({ ...correction, recordedPortions: 'keep' }))

    // The portion of a finished dish can be refreshed too, and the dish stays finished.
    const portion = await oneLine(drink.id)
    expect(portion).toMatchObject({ per100: { kcal: 520 }, current: { status: 'finished', per100: { kcal: 52 } } })
    ok(await updateMeal({
      ...mealInput([{ existingLineId: portion.lineId, grams: 100, refreshVersion: 3 }]), id: drink.id, expectedVersion: 1,
    }))
    expect(await oneLine(drink.id)).toMatchObject({ lineId: portion.lineId, grams: 100, per100: { kcal: 52 } })
    expect((await getDish(dish.id))).toMatchObject({ status: 'finished', version: 3 })
  })
})

describe('deletion', () => {
  it('I20 only dishes without recorded portions can be deleted', async () => {
    const cooking = await addPuree()
    const available = await addPuree(350)
    const finished = await addPuree(350)
    ok(await finishDish({ id: finished.id, expectedVersion: 1 }))
    ok(await saveRecipeFromDish({ id: randomUUID(), dishId: finished.id, dishVersion: 2 }))
    ok(await deleteDish({ id: cooking.id, expectedVersion: 1 }))
    ok(await deleteDish({ id: available.id, expectedVersion: 1 }))
    ok(await deleteDish({ id: finished.id, expectedVersion: 2 }))
    expect(await Dish.countDocuments()).toBe(0)
    expect(await listRecipes()).toHaveLength(1)

    const recorded = await addPuree(350)
    await addMeal([dishPortion(recorded, 100)])
    const changed = await addPuree(350)
    ok(await updateDish({ ...(await dishEdit(changed.id)), name: 'Змінено' }))
    const before = await everything()
    expect(await deleteDish({ id: recorded.id, expectedVersion: 1 })).toMatchObject({
      code: 'RECORD_IN_USE', message: 'Страву записано у 1 прийомі їжі, тому видалити не можна.',
    })
    expect(await deleteDish({ id: changed.id, expectedVersion: 1 })).toMatchObject({ code: 'VERSION_CONFLICT' })
    expect(await everything()).toEqual(before)
  })

  it('I21 a product in a recipe, a dish or a meal stays, a cooked recipe can go', async () => {
    const unused = await addProduct('Зайвий', APPLE)
    ok(await deleteProduct({ id: unused.id, expectedVersion: 1 }))

    const inRecipe = await addProduct('Для рецепта', APPLE)
    const inDish = await addProduct('Для страви', APPLE)
    const inMeal = await addProduct('Для перекусу', APPLE)
    const recipeId = randomUUID()
    ok(await createRecipe({ id: recipeId, name: 'Рецепт', items: [{ productId: inRecipe.id, grams: 100 }] }))
    const dish = { name: 'Страва', preparedOn: TODAY, ingredients: [productAmount(inDish, 100)] }
    ok(await createDish({ id: randomUUID(), ...dish }))
    await addMeal([productPortion(inMeal, 100)])
    const messages = []
    for (const { id } of [inRecipe, inDish, inMeal]) {
      const answer = await deleteProduct({ id, expectedVersion: 1 })
      expect(answer).toMatchObject({ code: 'RECORD_IN_USE' })
      if (!answer.ok) messages.push(answer.message)
    }
    expect(messages).toEqual([
      'Продукт використано у 1 рецепті, тому видалити не можна.',
      'Продукт використано у 1 страві, тому видалити не можна.',
      'Продукт використано у 1 прийомі їжі, тому видалити не можна.',
    ])
    expect(await Product.countDocuments()).toBe(3)

    const cooked = (await draftFromRecipe(recipeId))!.lines.map(({ product, grams }) => productAmount(product, grams))
    const dishId = randomUUID()
    ok(await createDish({ id: dishId, name: 'За рецептом', preparedOn: TODAY, cookedWeightG: 90, ingredients: cooked }))
    const before = await Dish.findById(dishId).lean()
    ok(await deleteRecipe({ id: recipeId, expectedVersion: 1 }))
    expect(await Recipe.countDocuments()).toBe(0)
    expect(await Dish.findById(dishId).lean()).toEqual(before)
  })
})

it('I03 every other private action and read is closed without a session', async () => {
  const puree = await addPuree(350)
  const recipeId = randomUUID()
  ok(await saveRecipeFromDish({ id: recipeId, dishId: puree.id, dishVersion: 1 }))
  const meal = await addMeal([dishPortion(puree, 100)])
  const edit = { ...(await dishEdit(puree.id)), name: 'Інша' }
  const before = [await everything(), await Recipe.find().lean()]
  request.cookies.clear()
  const key = { id: puree.id, expectedVersion: 1 }
  const items = [{ productId: puree.pumpkin.id, grams: 1 }]
  const answers = [
    await createDish({ id: randomUUID(), ...puree.input }),
    await updateDish(edit),
    await finishDish(key),
    await restoreDish(key),
    await deleteDish(key),
    await deleteProduct({ id: puree.pumpkin.id, expectedVersion: 1 }),
    await deleteMeal({ id: meal.id, expectedVersion: 1 }),
    await deleteRecipe({ id: recipeId, expectedVersion: 1 }),
    await createRecipe({ id: randomUUID(), name: 'Рецепт', items }),
    await updateRecipe({ id: recipeId, expectedVersion: 1, name: 'Рецепт', items }),
    await saveRecipeFromDish({ id: randomUUID(), dishId: puree.id, dishVersion: 1 }),
  ]
  for (const answer of answers) expect(answer).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' })
  const reads = [
    () => getDish(puree.id), () => getDishOption(puree.id), () => getRecipe(recipeId), () => listRecipes(),
    () => draftFromDish(puree.id), () => draftFromRecipe(recipeId), () => draftFromMeal(meal.id),
    () => readStats(TODAY, TODAY),
  ]
  for (const read of reads) await expect(read()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
  expect([await everything(), await Recipe.find().lean()]).toEqual(before)
})
