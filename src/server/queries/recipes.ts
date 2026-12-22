import 'server-only'
import type { RecipeView } from '@/domain/contract'
import { requireOwner } from '@/server/auth/guard'
import { connectDb } from '@/server/db/connect'
import { Recipe, type RecipeDoc } from '@/server/db/models'
import { loadProducts, toProductOption } from '@/server/repositories/sources'
import { idSchema } from '@/validation/records'
import { nameFilter } from './filters'

export type RecipeSummary = { id: string; name: string; products: number }

export async function listRecipes(query = ''): Promise<RecipeSummary[]> {
  await requireOwner()
  await connectDb()
  const docs = await Recipe.find(nameFilter(query))
    .collation({ locale: 'uk' })
    .sort({ name: 1, _id: 1 })
    .lean<RecipeDoc[]>()
  return docs.map(({ _id, name, items }) => ({ id: _id, name, products: items.length }))
}

export async function getRecipe(id: string): Promise<RecipeView | null> {
  await requireOwner()
  if (!idSchema.safeParse(id).success) return null
  await connectDb()
  const doc = await Recipe.findById(id).lean<RecipeDoc>()
  if (!doc) return null
  const products = await loadProducts(doc.items.map(({ productId }) => productId), null)
  return {
    id,
    version: doc.version,
    name: doc.name,
    items: doc.items.map(({ productId, grams }) => {
      const product = products.get(productId)
      return { productId, grams, product: product ? toProductOption(product) : null }
    }),
  }
}
