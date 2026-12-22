import 'server-only'
import type { Saved } from '@/domain/contract'
import { connectDb } from '@/server/db/connect'
import { Dish, Recipe, type DishDoc, type RecipeDoc } from '@/server/db/models'
import { AppError, isDuplicateKey } from '@/server/errors'
import { loadProducts } from '@/server/repositories/sources'
import { updateVersioned } from '@/server/repositories/versioned'
import type { CreateRecipe, RecipeFromDish, RecipeInput, UpdateRecipe } from '@/validation/records'
import { Problems } from './problems'

const saved = ({ _id, version }: RecipeDoc): Saved => ({ ok: true, id: _id, version })
const conflict = () => new AppError('VERSION_CONFLICT', 'Рецепт змінився в іншій вкладці або на іншому пристрої.')

const hasContent = (doc: RecipeDoc, { name, items }: RecipeInput) =>
  doc.name === name &&
  doc.items.length === items.length &&
  items.every(({ productId, grams }, index) => doc.items[index]!.productId === productId && doc.items[index]!.grams === grams)

async function checkProducts({ items }: RecipeInput) {
  const products = await loadProducts(items.map(({ productId }) => productId), null)
  const problems = new Problems('items')
  items.forEach(({ productId }, index) => {
    if (!products.has(productId)) problems.line('SOURCE_UNAVAILABLE', index, 'Продукт видалено. Замініть або приберіть його.')
  })
  problems.throwIfAny()
}

export async function createRecipe({ id, ...input }: CreateRecipe): Promise<Saved> {
  await connectDb()
  const existing = await Recipe.findById(id).lean<RecipeDoc>()
  if (!existing) {
    await checkProducts(input)
    try {
      await Recipe.create({ _id: id, ...input })
      return { ok: true, id, version: 1 }
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
    }
  }
  const stored = existing ?? (await Recipe.findById(id).lean<RecipeDoc>())
  if (stored && hasContent(stored, input)) return saved(stored)
  throw conflict()
}

export async function updateRecipe({ id, expectedVersion, ...input }: UpdateRecipe): Promise<Saved> {
  await connectDb()
  const stored = await Recipe.findById(id).lean<RecipeDoc>()
  if (!stored) throw new AppError('NOT_FOUND', 'Рецепт не знайдено. Можливо, його видалено.')
  if (stored.version !== expectedVersion) {
    if (hasContent(stored, input)) return saved(stored)
    throw conflict()
  }
  await checkProducts(input)
  if (!(await updateVersioned(Recipe, id, expectedVersion, { $set: input }, null))) throw conflict()
  return { ok: true, id, version: expectedVersion + 1 }
}

/** The server copies the name and the amounts from the chosen version of the dish. */
export async function saveRecipeFromDish({ id, dishId, dishVersion }: RecipeFromDish): Promise<Saved> {
  await connectDb()
  const dish = await Dish.findById(dishId).lean<DishDoc>()
  if (!dish) throw new AppError('NOT_FOUND', 'Страву не знайдено. Можливо, її видалено.')
  if (dish.version !== dishVersion) {
    throw new AppError('VERSION_CONFLICT', 'Страва змінилася. Перевірте її склад і спробуйте ще раз.')
  }
  const items = dish.ingredients.map(({ productId, grams }) => ({ productId, grams }))
  return createRecipe({ id, name: dish.name, items })
}
