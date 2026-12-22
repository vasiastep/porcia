import 'server-only'
import { z } from 'zod'
import type { SourceOption } from '@/domain/contract'
import { requireOwner } from '@/server/auth/guard'
import { connectDb } from '@/server/db/connect'
import { Dish, Product, type DishDoc, type ProductDoc } from '@/server/db/models'
import { AppError } from '@/server/errors'
import { lastUses, toDishOption, toProductOption } from '@/server/repositories/sources'
import { nameFilter } from './filters'

const PAGE = 20
const ALLOWED = { meal: ['all', 'product', 'dish'], ingredient: ['product'], copyDish: ['dish'] }

const searchSchema = z
  .strictObject({
    context: z.enum(['meal', 'ingredient', 'copyDish']),
    kind: z.enum(['all', 'product', 'dish']),
    q: z.string().max(200).default(''),
    cursor: z.string().regex(/^\d{1,6}$/).transform(Number).default(0),
  })
  .refine(({ context, kind }) => ALLOWED[context].includes(kind))

export type SearchPage = { items: SourceOption[]; nextCursor?: string }
type Found = { doc: ProductDoc; kind: 'product' } | { doc: DishDoc; kind: 'dish' }

export async function searchSources(params: Record<string, string>): Promise<SearchPage> {
  await requireOwner()
  const parsed = searchSchema.safeParse(params)
  if (!parsed.success) throw new AppError('INVALID_INPUT', 'Неправильні параметри пошуку.')
  const { context, kind, q, cursor } = parsed.data
  await connectDb()

  const status = context === 'meal' ? { status: 'available' as const } : {}
  const dishes = kind === 'product' ? [] : await Dish.find({ ...status, ...nameFilter(q) })
    .sort({ preparedOn: -1, createdAt: -1 })
    .lean<DishDoc[]>()
  const products = kind === 'dish' ? [] : await Product.find(nameFilter(q))
    .collation({ locale: 'uk' })
    .sort({ name: 1, _id: 1 })
    .lean<ProductDoc[]>()

  const found: Found[] =
    context === 'meal' && !nameFilter(q).name
      ? await byRecency(products, dishes)
      : [
          ...dishes.map((doc) => ({ kind: 'dish' as const, doc })),
          ...products.map((doc) => ({ kind: 'product' as const, doc })),
        ]
  const page = found.slice(cursor, cursor + PAGE)
  const items = context === 'meal' ? await withLastGrams(page) : page.map((source) => toOption(source, null))
  return cursor + PAGE < found.length ? { items, nextCursor: String(cursor + PAGE) } : { items }
}

const toOption = (source: Found, lastGrams: number | null) =>
  source.kind === 'product' ? toProductOption(source.doc, lastGrams) : toDishOption(source.doc, lastGrams)

async function withLastGrams(page: Found[]): Promise<SourceOption[]> {
  const ids = (kind: Found['kind']) => page.filter((source) => source.kind === kind).map(({ doc }) => doc._id)
  const products = await lastUses('product', ids('product'))
  const dishes = await lastUses('dish', ids('dish'))
  return page.map((source) => {
    const uses = source.kind === 'product' ? products : dishes
    return toOption(source, uses.get(source.doc._id)?.grams ?? null)
  })
}

/** Recently used sources and new dishes first, then products that were never recorded, the newest first. */
async function byRecency(products: ProductDoc[], dishes: DishDoc[]): Promise<Found[]> {
  const usedProducts = await lastUses('product')
  const usedDishes = await lastUses('dish')
  const recent: Array<Found & { at: number }> = []
  const unused: ProductDoc[] = []
  for (const doc of products) {
    const used = usedProducts.get(doc._id)
    if (used) recent.push({ kind: 'product', doc, at: used.at.getTime() })
    else unused.push(doc)
  }
  for (const doc of dishes) {
    const used = usedDishes.get(doc._id)?.at.getTime() ?? 0
    recent.push({ kind: 'dish', doc, at: Math.max(used, doc.createdAt.getTime()) })
  }
  recent.sort((first, second) => second.at - first.at)
  unused.sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime())
  return [...recent, ...unused.map((doc) => ({ kind: 'product' as const, doc }))]
}
