import 'server-only'
import { randomUUID } from 'node:crypto'
import type { Saved } from '@/domain/contract'
import { formatTenths } from '@/domain/numbers'
import { sameNutrition } from '@/domain/nutrition'
import { FUTURE_DATE, isImpossibleDate } from '@/domain/rules'
import { connectDb } from '@/server/db/connect'
import { Dish, Meal, type DishDoc, type MealDoc, type PortionDoc } from '@/server/db/models'
import { AppError, isDuplicateKey } from '@/server/errors'
import { loadDishes, loadProducts, toDishOption, toProductOption } from '@/server/repositories/sources'
import { inTransaction, updateVersioned, type Tx } from '@/server/repositories/versioned'
import type { CreateMeal, MealInput, PortionInput, UpdateMeal } from '@/validation/records'
import { Problems } from './problems'

const saved = ({ _id, version }: MealDoc): Saved => ({ ok: true, id: _id, version })
const conflict = () => new AppError('VERSION_CONFLICT', 'Прийом їжі змінився в іншій вкладці або на іншому пристрої.')

export async function createMeal({ id, ...input }: CreateMeal): Promise<Saved> {
  await connectDb()
  const write = async (tx: Tx): Promise<Saved> => {
    // The stored record is checked first: the dish may already be finished by the lost attempt.
    const existing = await Meal.findById(id).session(tx).lean<MealDoc>()
    if (existing) return confirmSaved(existing, input, tx)
    checkDate(input.eatenOn)
    const portions = await buildPortions(input, null, tx)
    const { eatenOn, eatenAt, mealType } = input
    await Meal.create([{ _id: id, eatenOn, eatenAt, mealType, portions }], { session: tx ?? undefined })
    await finishDishes(input, tx)
    return { ok: true, id, version: 1 }
  }
  try {
    return await atomically(input, write)
  } catch (error) {
    if (!isDuplicateKey(error)) throw error
    // A parallel attempt with the same draft was faster.
    const existing = await Meal.findById(id).lean<MealDoc>()
    if (!existing) throw error
    return confirmSaved(existing, input, null)
  }
}

export async function updateMeal({ id, expectedVersion, ...input }: UpdateMeal): Promise<Saved> {
  await connectDb()
  return atomically(input, async (tx) => {
    const stored = await Meal.findById(id).session(tx).lean<MealDoc>()
    if (!stored) throw new AppError('NOT_FOUND', 'Прийом їжі не знайдено. Можливо, його видалено.')
    if (stored.version !== expectedVersion) return confirmSaved(stored, input, tx)
    if (input.eatenOn !== stored.eatenOn) checkDate(input.eatenOn)
    const portions = await buildPortions(input, stored, tx)
    const { eatenOn, eatenAt, mealType } = input
    const update = { $set: { eatenOn, eatenAt, mealType, portions } }
    if (!(await updateVersioned(Meal, id, expectedVersion, update, tx))) throw conflict()
    await finishDishes(input, tx)
    return { ok: true, id, version: expectedVersion + 1 }
  })
}

/** Only the last portion changes several documents. Everything else is one conditional write. */
function atomically(input: MealInput, write: (tx: Tx) => Promise<Saved>): Promise<Saved> {
  return input.finish.length > 0 ? inTransaction(write) : write(null)
}

function checkDate(eatenOn: string) {
  if (isImpossibleDate(eatenOn, new Date())) {
    throw new AppError('INVALID_INPUT', FUTURE_DATE, { fields: { eatenOn: FUTURE_DATE } })
  }
}

/** A repeated request succeeds when the stored record already has everything that was entered. */
async function confirmSaved(stored: MealDoc, input: MealInput, tx: Tx): Promise<Saved> {
  const same =
    stored.eatenOn === input.eatenOn &&
    stored.eatenAt === input.eatenAt &&
    stored.mealType === input.mealType &&
    stored.portions.length === input.portions.length &&
    input.portions.every((portion, index) => isSamePortion(stored.portions[index]!, portion))
  if (!same) throw conflict()
  const dishes = await loadDishes(input.finish.map(({ dishId }) => dishId), tx)
  if ([...dishes.values()].some(({ status }) => status !== 'finished')) throw conflict()
  return saved(stored)
}

function isSamePortion(stored: PortionDoc, input: PortionInput): boolean {
  if ('kind' in input && input.kind === 'oneOff') {
    return (
      stored.kind === 'oneOff' &&
      stored.name === input.name &&
      sameNutrition(stored.total, input.total) &&
      (input.existingLineId === undefined || input.existingLineId === stored.lineId)
    )
  }
  if (stored.kind === 'oneOff' || stored.grams !== input.grams) return false
  const storedVersion = stored.kind === 'product' ? stored.productVersion : stored.dishVersion
  if (!('kind' in input)) {
    return stored.lineId === input.existingLineId && (input.refreshVersion ?? storedVersion) === storedVersion
  }
  return input.kind === 'product'
    ? stored.kind === 'product' && stored.productId === input.productId && storedVersion === input.productVersion
    : stored.kind === 'dish' && stored.dishId === input.dishId && storedVersion === input.dishVersion
}

async function buildPortions(input: MealInput, stored: MealDoc | null, tx: Tx): Promise<PortionDoc[]> {
  const storedLines = new Map(stored?.portions.map((portion) => [portion.lineId, portion]))
  const productIds: string[] = []
  const dishIds = input.finish.map(({ dishId }) => dishId)
  for (const portion of input.portions) {
    const line = 'kind' in portion ? null : storedLines.get(portion.existingLineId)
    if ('kind' in portion && portion.kind === 'product') productIds.push(portion.productId)
    if ('kind' in portion && portion.kind === 'dish') dishIds.push(portion.dishId)
    if (line?.kind === 'product') productIds.push(line.productId)
    if (line?.kind === 'dish') dishIds.push(line.dishId)
  }
  const products = await loadProducts(productIds, tx)
  const dishes = await loadDishes(dishIds, tx)

  const problems = new Problems('portions')
  const portions: PortionDoc[] = []
  input.portions.forEach((portion, index) => {
    const built = buildPortion(portion, index)
    if (!built) return
    if (built.kind === 'dish' && built.grams > built.cookedWeightG) {
      const limit = `Порція більша за готову вагу ${formatTenths(built.cookedWeightG)} г`
      problems.add('INVALID_INPUT', `portions.${index}.grams`, limit)
    }
    const source = sourceKey(built)
    if (source && portions.some((other) => sourceKey(other) === source)) {
      problems.line('INVALID_INPUT', index, 'Це джерело вже є в прийомі їжі')
    }
    portions.push(built)
  })

  for (const { dishId, expectedVersion } of input.finish) {
    const line = portions.findIndex((portion) => portion.kind === 'dish' && portion.dishId === dishId)
    const dish = dishes.get(dishId)
    if (line < 0) problems.add('INVALID_INPUT', 'finish', 'Позначеної страви немає в цьому прийомі їжі')
    else if (!dish || dish.status !== 'available') problems.line('SOURCE_UNAVAILABLE', line, unavailable(dish))
    else if (dish.version !== expectedVersion) problems.changed(line, toDishOption(dish))
  }
  problems.throwIfAny()
  return portions

  function buildPortion(portion: PortionInput, index: number): PortionDoc | null {
    if (!('kind' in portion)) {
      const line = storedLines.get(portion.existingLineId)
      if (!line || line.kind === 'oneOff') {
        problems.line('INVALID_INPUT', index, 'Цього рядка немає в збереженому прийомі їжі')
        return null
      }
      const { grams, refreshVersion } = portion
      if (refreshVersion === undefined) return { ...line, grams }
      return line.kind === 'product'
        ? fromProduct(line.productId, refreshVersion, grams, line.lineId, index)
        : fromDish(line.dishId, refreshVersion, grams, line.lineId, index, false)
    }
    if (portion.kind === 'product') {
      return fromProduct(portion.productId, portion.productVersion, portion.grams, randomUUID(), index)
    }
    if (portion.kind === 'dish') {
      return fromDish(portion.dishId, portion.dishVersion, portion.grams, randomUUID(), index, true)
    }
    const { existingLineId, name, total } = portion
    if (existingLineId !== undefined && storedLines.get(existingLineId)?.kind !== 'oneOff') {
      problems.line('INVALID_INPUT', index, 'Цього рядка немає в збереженому прийомі їжі')
      return null
    }
    return { lineId: existingLineId ?? randomUUID(), kind: 'oneOff', name, total }
  }

  function fromProduct(id: string, version: number, grams: number, lineId: string, index: number): PortionDoc | null {
    const product = products.get(id)
    if (!product) {
      problems.line('SOURCE_UNAVAILABLE', index, 'Цей продукт видалено. Виберіть інший.')
      return null
    }
    if (product.version !== version) {
      problems.changed(index, toProductOption(product))
      return null
    }
    const { name, per100 } = product
    return { lineId, kind: 'product', productId: id, productVersion: version, name, grams, per100 }
  }

  /** A stored portion of a finished dish can be refreshed, a new one needs an available dish. */
  function fromDish(
    id: string,
    version: number,
    grams: number,
    lineId: string,
    index: number,
    isNew: boolean,
  ): PortionDoc | null {
    const dish = dishes.get(id)
    const option = dish && toDishOption(dish)
    if (!option?.per100 || option.cookedWeightG === null || (isNew && option.status !== 'available')) {
      problems.line('SOURCE_UNAVAILABLE', index, unavailable(dish))
      return null
    }
    if (option.version !== version) {
      problems.changed(index, option)
      return null
    }
    const { name, preparedOn, cookedWeightG, per100 } = option
    return { lineId, kind: 'dish', dishId: id, dishVersion: version, name, preparedOn, cookedWeightG, grams, per100 }
  }
}

function unavailable(dish: DishDoc | undefined): string {
  if (!dish) return 'Цю страву видалено. Виберіть іншу.'
  return dish.status === 'cooking'
    ? `Страва «${dish.name}» ще готується. Спочатку внесіть її готову вагу.`
    : `Страва «${dish.name}» закінчилася. Поверніть її в наявність або виберіть іншу.`
}

function sourceKey(portion: PortionDoc): string | null {
  if (portion.kind === 'oneOff') return null
  return portion.kind === 'product' ? portion.productId : portion.dishId
}

async function finishDishes({ finish }: MealInput, tx: Tx): Promise<void> {
  for (const { dishId, expectedVersion } of finish) {
    const condition = { status: 'available' as const }
    const update = { $set: { status: 'finished' as const } }
    if (!(await updateVersioned(Dish, dishId, expectedVersion, update, tx, condition))) {
      throw new AppError('VERSION_CONFLICT', 'Страва змінилася під час запису. Спробуйте ще раз.')
    }
  }
}
