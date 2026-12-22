import 'server-only'
import type { Model } from 'mongoose'
import type { Deleted } from '@/domain/contract'
import { inDishes, inMeals, inRecipes } from '@/domain/text'
import { connectDb } from '@/server/db/connect'
import { Dish, Meal, Product, Recipe } from '@/server/db/models'
import type { RecordBase } from '@/server/db/schemas/nutrition'
import { AppError } from '@/server/errors'
import type { Edit } from '@/validation/records'

/** Only unused records disappear, so the history never changes. */

export async function deleteProduct(edit: Edit): Promise<Deleted> {
  await connectDb()
  const recipes = await Recipe.countDocuments({ 'items.productId': edit.id })
  const dishes = await Dish.countDocuments({ 'ingredients.productId': edit.id })
  const meals = await Meal.countDocuments({ 'portions.productId': edit.id })
  rejectUsed('Продукт використано', [
    [recipes, inRecipes],
    [dishes, inDishes],
    [meals, inMeals],
  ])
  return remove(Product, edit)
}

export async function deleteRecipe(edit: Edit): Promise<Deleted> {
  await connectDb()
  return remove(Recipe, edit)
}

export async function deleteDish(edit: Edit): Promise<Deleted> {
  await connectDb()
  const meals = await Meal.countDocuments({ 'portions.dishId': edit.id })
  rejectUsed('Страву записано', [[meals, inMeals]])
  return remove(Dish, edit)
}

export async function deleteMeal(edit: Edit): Promise<Deleted> {
  await connectDb()
  return remove(Meal, edit)
}

function rejectUsed(reason: string, uses: Array<[number, (count: number) => string]>) {
  const places = uses.filter(([count]) => count > 0).map(([count, describe]) => describe(count))
  if (places.length === 0) return
  const last = places.pop()
  const list = places.length > 0 ? `${places.join(', ')} і ${last}` : last
  throw new AppError('RECORD_IN_USE', `${reason} у ${list}, тому видалити не можна.`)
}

async function remove<T extends RecordBase>(model: Model<T>, { id, expectedVersion }: Edit): Promise<Deleted> {
  const result = await model.deleteOne({ _id: id, version: expectedVersion } as never)
  // A record that is already absent means that the previous attempt succeeded.
  if (result.deletedCount === 1 || !(await model.exists({ _id: id } as never))) return { ok: true, id }
  throw new AppError('VERSION_CONFLICT', 'Запис змінився в іншій вкладці або на іншому пристрої. Перевірте його ще раз.')
}
