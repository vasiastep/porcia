import 'server-only'
import { randomUUID } from 'node:crypto'
import type { Saved } from '@/domain/contract'
import { formatDate } from '@/domain/dates'
import { formatTenths } from '@/domain/numbers'
import { dishNutrition, sameNutrition } from '@/domain/nutrition'
import { FUTURE_DATE, isImpossibleDate } from '@/domain/rules'
import { inMeals, MEAL_TYPE_NAMES } from '@/domain/text'
import type { DishStatus, Nutrition } from '@/domain/types'
import { connectDb } from '@/server/db/connect'
import { Dish, Meal, type DishDoc, type IngredientDoc, type MealDoc } from '@/server/db/models'
import { AppError, isDuplicateKey } from '@/server/errors'
import { loadProducts, toProductOption } from '@/server/repositories/sources'
import { inTransaction, updateVersioned, type Tx } from '@/server/repositories/versioned'
import type { CreateDish, DishInput, Edit, UpdateDish } from '@/validation/records'
import { Problems } from './problems'

const saved = ({ _id, version }: DishDoc): Saved => ({ ok: true, id: _id, version })
const conflict = () => new AppError('VERSION_CONFLICT', 'Страва змінилася в іншій вкладці або на іншому пристрої.')
const missing = () => new AppError('NOT_FOUND', 'Страву не знайдено. Можливо, її видалено.')

export async function createDish({ id, ...input }: CreateDish): Promise<Saved> {
  await connectDb()
  const existing = await Dish.findById(id).lean<DishDoc>()
  if (existing) return confirmSaved(existing, input)
  checkDate(input.preparedOn)
  const ingredients = await buildIngredients(input, null, null)
  const { name, preparedOn, cookedWeightG } = input
  const status: DishStatus = cookedWeightG === undefined ? 'cooking' : 'available'
  const weighed = cookedWeightG === undefined ? {} : { cookedWeightG }
  try {
    await Dish.create({ _id: id, name, preparedOn, ingredients, status, ...weighed })
    return { ok: true, id, version: 1 }
  } catch (error) {
    if (!isDuplicateKey(error)) throw error
    const parallel = await Dish.findById(id).lean<DishDoc>()
    if (!parallel) throw error
    return confirmSaved(parallel, input)
  }
}

export async function updateDish({ id, expectedVersion, recordedPortions, ...input }: UpdateDish): Promise<Saved> {
  await connectDb()
  const write = async (tx: Tx): Promise<Saved> => {
    const stored = await Dish.findById(id).session(tx).lean<DishDoc>()
    if (!stored) throw missing()
    if (stored.version !== expectedVersion) return confirmSaved(stored, input)
    const { name, preparedOn, cookedWeightG } = input
    if (preparedOn !== stored.preparedOn) checkDate(preparedOn)
    if (stored.status !== 'cooking' && cookedWeightG === undefined) {
      const message = 'Страву вже зважили, тому готова вага обов’язкова'
      throw new AppError('INVALID_INPUT', message, { fields: { cookedWeightG: message } })
    }
    const ingredients = await buildIngredients(input, stored, tx)
    const before = dishNutrition(stored.ingredients, stored.cookedWeightG).per100
    const after = dishNutrition(ingredients, cookedWeightG).per100
    const affected =
      before && after && !sameNutrition(before, after)
        ? await Meal.find({ 'portions.dishId': id }).sort({ eatenOn: 1, eatenAt: 1, _id: 1 }).session(tx).lean<MealDoc[]>()
        : []
    if (affected.length > 0 && recordedPortions === undefined) {
      const message = `Страву записано у ${inMeals(affected.length)}. Оновити їх?`
      throw new AppError('RECORDED_PORTIONS', message, { affectedMeals: affected.length })
    }

    const weighed = cookedWeightG === undefined ? {} : { cookedWeightG }
    const status = stored.status === 'cooking' && cookedWeightG !== undefined ? { status: 'available' as const } : {}
    const update = { $set: { name, preparedOn, ingredients, ...weighed, ...status } }
    if (after && cookedWeightG !== undefined && recordedPortions === 'update') {
      checkPortions(affected, id, cookedWeightG)
      if (!(await updateVersioned(Dish, id, expectedVersion, update, tx))) throw conflict()
      await updatePortions(affected, { id, version: expectedVersion + 1, name, preparedOn, cookedWeightG, per100: after }, tx)
    } else if (!(await updateVersioned(Dish, id, expectedVersion, update, tx))) {
      throw conflict()
    }
    return { ok: true, id, version: expectedVersion + 1 }
  }
  // The dish and its recorded portions change together or not at all.
  return recordedPortions === 'update' ? inTransaction(write) : write(null)
}

function checkPortions(meals: MealDoc[], dishId: string, cookedWeightG: number) {
  for (const { portions, mealType, eatenOn, eatenAt } of meals) {
    const line = portions.find((portion) => portion.kind === 'dish' && portion.dishId === dishId && portion.grams > cookedWeightG)
    if (line?.kind !== 'dish') continue
    const meal = `${MEAL_TYPE_NAMES[mealType].toLowerCase()}, ${formatDate(eatenOn, null)}, ${eatenAt}`
    const message =
      `Записана порція ${formatTenths(line.grams)} г (${meal}) більша за нову готову вагу ${formatTenths(cookedWeightG)} г. ` +
      'Виправте порцію або вагу. Нічого не змінено.'
    throw new AppError('PORTION_EXCEEDS_DISH', message)
  }
}

type DishFacts = { id: string; version: number; name: string; preparedOn: string; cookedWeightG: number; per100: Nutrition }

async function updatePortions(meals: MealDoc[], dish: DishFacts, tx: Tx) {
  const { id, version: dishVersion, ...facts } = dish
  for (const meal of meals) {
    const portions = meal.portions.map((portion) =>
      portion.kind === 'dish' && portion.dishId === id ? { ...portion, ...facts, dishVersion } : portion,
    )
    if (!(await updateVersioned(Meal, meal._id, meal.version, { $set: { portions } }, tx))) {
      throw new AppError('VERSION_CONFLICT', 'Один із прийомів їжі змінився під час запису. Спробуйте ще раз.')
    }
  }
}

export const finishDish = (edit: Edit) => changeStatus(edit, 'available', 'finished')
export const restoreDish = (edit: Edit) => changeStatus(edit, 'finished', 'available')

async function changeStatus({ id, expectedVersion }: Edit, from: DishStatus, to: DishStatus): Promise<Saved> {
  await connectDb()
  const written = await updateVersioned(Dish, id, expectedVersion, { $set: { status: to } }, null, { status: from })
  if (written) return { ok: true, id, version: expectedVersion + 1 }
  const stored = await Dish.findById(id).lean<DishDoc>()
  if (!stored) throw missing()
  // The lost answer of the same request: the change is already there.
  if (stored.status === to && stored.version === expectedVersion + 1) return saved(stored)
  if (stored.version !== expectedVersion) throw conflict()
  throw new AppError(
    'INVALID_INPUT',
    stored.status === 'cooking' ? 'Страва ще готується. Спочатку внесіть готову вагу.' : 'Стан страви вже змінено.',
  )
}

function checkDate(preparedOn: string) {
  if (isImpossibleDate(preparedOn, new Date())) {
    throw new AppError('INVALID_INPUT', FUTURE_DATE, { fields: { preparedOn: FUTURE_DATE } })
  }
}

/** A repeated request succeeds when the stored dish already has everything that was entered. */
function confirmSaved(stored: DishDoc, input: DishInput): Saved {
  const same =
    stored.name === input.name &&
    stored.preparedOn === input.preparedOn &&
    stored.cookedWeightG === input.cookedWeightG &&
    stored.ingredients.length === input.ingredients.length &&
    input.ingredients.every((line, index) => {
      const { lineId, productId, productVersion, grams } = stored.ingredients[index]!
      if (line.grams !== grams) return false
      return 'existingLineId' in line
        ? line.existingLineId === lineId && (line.refreshVersion ?? productVersion) === productVersion
        : line.productId === productId && line.productVersion === productVersion
    })
  if (!same) throw conflict()
  return saved(stored)
}

async function buildIngredients(input: DishInput, stored: DishDoc | null, tx: Tx): Promise<IngredientDoc[]> {
  const storedLines = new Map(stored?.ingredients.map((line) => [line.lineId, line]))
  const productIds = input.ingredients.flatMap((line) =>
    'existingLineId' in line ? (storedLines.get(line.existingLineId)?.productId ?? []) : line.productId,
  )
  const products = await loadProducts(productIds, tx)
  const problems = new Problems('ingredients')
  const ingredients: IngredientDoc[] = []
  input.ingredients.forEach((line, index) => {
    const built = build(line, index)
    if (!built) return
    if (ingredients.some(({ productId }) => productId === built.productId)) {
      problems.line('INVALID_INPUT', index, 'Цей продукт уже є у страві')
    }
    ingredients.push(built)
  })
  problems.throwIfAny()
  return ingredients

  function build(line: DishInput['ingredients'][number], index: number): IngredientDoc | null {
    if (!('existingLineId' in line)) return fromProduct(line.productId, line.productVersion, line.grams, randomUUID(), index)
    const existing = storedLines.get(line.existingLineId)
    if (!existing) {
      problems.line('INVALID_INPUT', index, 'Цього рядка немає у збереженій страві')
      return null
    }
    return line.refreshVersion === undefined
      ? { ...existing, grams: line.grams }
      : fromProduct(existing.productId, line.refreshVersion, line.grams, existing.lineId, index)
  }

  function fromProduct(productId: string, version: number, grams: number, lineId: string, index: number) {
    const product = products.get(productId)
    if (!product) {
      problems.line('SOURCE_UNAVAILABLE', index, 'Цей продукт видалено. Виберіть інший.')
      return null
    }
    if (product.version !== version) {
      problems.changed(index, toProductOption(product))
      return null
    }
    return { lineId, productId, productVersion: version, name: product.name, grams, per100: product.per100 }
  }
}
