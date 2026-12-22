import 'server-only'
import type { DayMeal, DayView, MealLineView, MealView } from '@/domain/contract'
import { addDays } from '@/domain/dates'
import { addUp, mealNutrition } from '@/domain/nutrition'
import { requireOwner } from '@/server/auth/guard'
import { connectDb } from '@/server/db/connect'
import { Meal, type MealDoc, type PortionDoc } from '@/server/db/models'
import { loadDishes, loadProducts, toDishOption, toProductOption } from '@/server/repositories/sources'
import { idSchema } from '@/validation/records'

export async function readDay(date: string): Promise<DayView> {
  await requireOwner()
  await connectDb()
  const previousDate = addDays(date, -1)
  const docs = await Meal.find({ eatenOn: { $in: [date, previousDate] } })
    .sort({ eatenOn: 1, eatenAt: 1, _id: 1 })
    .lean<MealDoc[]>()
  const meals = docs.filter(({ eatenOn }) => eatenOn === date).map(toDayMeal)
  return {
    date,
    meals,
    total: addUp(meals.map(({ total }) => total)),
    previous: { date: previousDate, meals: docs.filter(({ eatenOn }) => eatenOn === previousDate).map(toDayMeal) },
  }
}

function toDayMeal(doc: MealDoc): DayMeal {
  return {
    id: doc._id,
    eatenAt: doc.eatenAt,
    mealType: doc.mealType,
    portions: doc.portions.map((portion) => ({
      lineId: portion.lineId,
      name: portion.name,
      grams: portion.kind === 'oneOff' ? null : portion.grams,
    })),
    total: mealNutrition(doc.portions),
  }
}

/** The stored lines together with the current state of their sources. */
export async function getMeal(id: string): Promise<MealView | null> {
  await requireOwner()
  if (!idSchema.safeParse(id).success) return null
  await connectDb()
  const doc = await Meal.findById(id).lean<MealDoc>()
  if (!doc) return null
  const products = await loadProducts(doc.portions.flatMap((line) => (line.kind === 'product' ? line.productId : [])), null)
  const dishes = await loadDishes(doc.portions.flatMap((line) => (line.kind === 'dish' ? line.dishId : [])), null)

  const toLine = (portion: PortionDoc): MealLineView => {
    const { lineId, name } = portion
    if (portion.kind === 'oneOff') return { lineId, name, kind: 'oneOff', total: portion.total }
    const { grams, per100 } = portion
    if (portion.kind === 'product') {
      const current = products.get(portion.productId)
      const sourceId = portion.productId
      return { lineId, name, kind: 'product', sourceId, grams, per100, current: current ? toProductOption(current) : null }
    }
    const current = dishes.get(portion.dishId)
    const { preparedOn, cookedWeightG, dishId: sourceId } = portion
    return {
      lineId, name, kind: 'dish', sourceId, grams, per100, preparedOn, cookedWeightG,
      current: current ? toDishOption(current) : null,
    }
  }
  const { version, eatenOn, eatenAt, mealType } = doc
  return { id, version, eatenOn, eatenAt, mealType, lines: doc.portions.map(toLine) }
}
