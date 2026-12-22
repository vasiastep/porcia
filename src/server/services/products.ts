import 'server-only'
import type { ProductView, Saved } from '@/domain/contract'
import { sameNutrition } from '@/domain/nutrition'
import { connectDb } from '@/server/db/connect'
import { Product, type ProductDoc } from '@/server/db/models'
import { AppError, isDuplicateKey } from '@/server/errors'
import { toProductView } from '@/server/repositories/sources'
import { updateVersioned } from '@/server/repositories/versioned'
import type { CreateProduct, UpdateProduct } from '@/validation/records'

type Content = Pick<CreateProduct, 'name' | 'per100' | 'unitWeightG'>
export type SavedProduct = Saved & { product: ProductView }

const saved = (doc: ProductDoc): SavedProduct => ({
  ok: true,
  id: doc._id,
  version: doc.version,
  product: toProductView(doc),
})

const hasContent = (doc: ProductDoc, input: Content) =>
  doc.name === input.name && sameNutrition(doc.per100, input.per100) && doc.unitWeightG === input.unitWeightG

export const productConflict = () => new AppError('VERSION_CONFLICT', 'Продукт змінився в іншій вкладці або на іншому пристрої.')

export async function createProduct({ id, ...content }: CreateProduct): Promise<SavedProduct> {
  await connectDb()
  try {
    const doc = await Product.create({ _id: id, ...content })
    return saved(doc.toObject())
  } catch (error) {
    if (!isDuplicateKey(error)) throw error
  }
  // The same draft was already saved by an attempt whose answer got lost.
  const existing = await Product.findById(id).lean<ProductDoc>()
  if (existing && hasContent(existing, content)) return saved(existing)
  throw productConflict()
}

export async function updateProduct({ id, expectedVersion, ...content }: UpdateProduct): Promise<SavedProduct> {
  await connectDb()
  const { unitWeightG, ...required } = content
  const update = unitWeightG === undefined
    ? { $set: required, $unset: { unitWeightG: 1 as const } }
    : { $set: { ...required, unitWeightG } }
  const written = await updateVersioned(Product, id, expectedVersion, update, null)
  const doc = await Product.findById(id).lean<ProductDoc>()
  if (!doc) throw new AppError('NOT_FOUND', 'Продукт не знайдено. Можливо, його видалено.')
  if (!written && !hasContent(doc, content)) throw productConflict()
  return saved(doc)
}
