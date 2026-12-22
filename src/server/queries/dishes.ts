import 'server-only'
import type { DishOption, DishView } from '@/domain/contract'
import type { DishStatus } from '@/domain/types'
import { requireOwner } from '@/server/auth/guard'
import { connectDb } from '@/server/db/connect'
import { Dish, type DishDoc } from '@/server/db/models'
import { lastUses, loadProducts, toDishOption, toProductOption } from '@/server/repositories/sources'
import { idSchema } from '@/validation/records'
import { nameFilter } from './filters'

export async function listDishes(status: DishStatus, preparedOn?: string, query = ''): Promise<DishOption[]> {
  await requireOwner()
  await connectDb()
  const docs = await Dish.find({ status, ...(preparedOn ? { preparedOn } : {}), ...nameFilter(query) })
    .sort({ preparedOn: -1, createdAt: -1 })
    .lean<DishDoc[]>()
  return docs.map((doc) => toDishOption(doc))
}

/** The full composition with the current state of the products. */
export async function getDish(id: string): Promise<DishView | null> {
  await requireOwner()
  if (!idSchema.safeParse(id).success) return null
  await connectDb()
  const doc = await Dish.findById(id).lean<DishDoc>()
  if (!doc) return null
  const products = await loadProducts(doc.ingredients.map(({ productId }) => productId), null)
  const { version, name, preparedOn, status } = doc
  return {
    id, version, name, preparedOn, status,
    createdAt: doc.createdAt.toISOString(),
    cookedWeightG: doc.cookedWeightG ?? null,
    ingredients: doc.ingredients.map(({ lineId, productId, name, grams, per100 }) => {
      const product = products.get(productId)
      return { lineId, productId, name, grams, per100, current: product ? toProductOption(product) : null }
    }),
  }
}

/** A dish as a source of a portion, for «Додати до прийому їжі». */
export async function getDishOption(id: string): Promise<DishOption | null> {
  await requireOwner()
  if (!idSchema.safeParse(id).success) return null
  await connectDb()
  const doc = await Dish.findById(id).lean<DishDoc>()
  if (!doc) return null
  const last = await lastUses('dish', [id])
  return toDishOption(doc, last.get(id)?.grams ?? null)
}
