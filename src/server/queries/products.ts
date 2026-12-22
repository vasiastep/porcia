import 'server-only'
import type { ProductView } from '@/domain/contract'
import { requireOwner } from '@/server/auth/guard'
import { connectDb } from '@/server/db/connect'
import { Product, type ProductDoc } from '@/server/db/models'
import { toProductView } from '@/server/repositories/sources'
import { idSchema } from '@/validation/records'
import { nameFilter } from './filters'

export async function listProducts(query = ''): Promise<ProductView[]> {
  await requireOwner()
  await connectDb()
  const docs = await Product.find(nameFilter(query))
    .collation({ locale: 'uk' })
    .sort({ name: 1, _id: 1 })
    .lean<ProductDoc[]>()
  return docs.map(toProductView)
}

export async function getProduct(id: string): Promise<ProductView | null> {
  await requireOwner()
  if (!idSchema.safeParse(id).success) return null
  await connectDb()
  const doc = await Product.findById(id).lean<ProductDoc>()
  return doc && toProductView(doc)
}
