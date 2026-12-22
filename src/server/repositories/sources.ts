import 'server-only'
import type { DishOption, ProductOption, ProductView } from '@/domain/contract'
import { dishNutrition } from '@/domain/nutrition'
import { Dish, Meal, Product, type DishDoc, type ProductDoc } from '@/server/db/models'
import type { Tx } from './versioned'

export function toProductView(doc: ProductDoc): ProductView {
  const { kcal, proteinG, fatG, carbsG } = doc.per100
  return {
    id: doc._id,
    version: doc.version,
    name: doc.name,
    per100: { kcal, proteinG, fatG, carbsG },
    unitWeightG: doc.unitWeightG ?? null,
  }
}

export function toProductOption(doc: ProductDoc, lastGrams: number | null = null): ProductOption {
  return { kind: 'product', ...toProductView(doc), lastGrams }
}

export function toDishOption(doc: DishDoc, lastGrams: number | null = null): DishOption {
  return {
    kind: 'dish',
    id: doc._id,
    version: doc.version,
    name: doc.name,
    preparedOn: doc.preparedOn,
    createdAt: doc.createdAt.toISOString(),
    status: doc.status,
    cookedWeightG: doc.cookedWeightG ?? null,
    per100: dishNutrition(doc.ingredients, doc.cookedWeightG).per100,
    lastGrams,
  }
}

export async function loadProducts(ids: Iterable<string>, tx: Tx): Promise<Map<string, ProductDoc>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const docs = await Product.find({ _id: { $in: unique } }).session(tx).lean<ProductDoc[]>()
  return new Map(docs.map((doc) => [doc._id, doc]))
}

export async function loadDishes(ids: Iterable<string>, tx: Tx): Promise<Map<string, DishDoc>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const docs = await Dish.find({ _id: { $in: unique } }).session(tx).lean<DishDoc[]>()
  return new Map(docs.map((doc) => [doc._id, doc]))
}

export type LastUse = { grams: number; at: Date }

/** The portion from the meal that was entered last, whatever day it was eaten on. Without `ids` covers all sources. */
export async function lastUses(kind: 'product' | 'dish', ids?: string[]): Promise<Map<string, LastUse>> {
  const path = `portions.${kind}Id`
  const wanted = ids ? { $in: ids } : { $type: 'string' }
  const rows = await Meal.aggregate<LastUse & { _id: string }>([
    { $match: { [path]: wanted } },
    { $project: { createdAt: 1, [path]: 1, 'portions.grams': 1 } },
    { $sort: { createdAt: -1, _id: -1 } },
    { $unwind: '$portions' },
    { $match: { [path]: wanted } },
    { $group: { _id: `$${path}`, grams: { $first: '$portions.grams' }, at: { $first: '$createdAt' } } },
  ])
  return new Map(rows.map(({ _id, grams, at }) => [_id, { grams, at }]))
}
