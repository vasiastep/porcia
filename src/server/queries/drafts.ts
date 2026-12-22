import 'server-only'
import type { DishDraftView, MealCopyView } from '@/domain/contract'
import { sameNutrition } from '@/domain/nutrition'
import { getMeal } from './diary'
import { getDish } from './dishes'
import { getRecipe } from './recipes'

/**
 * Copies for new drafts. The session is checked by the functions that read the original record.
 * Nothing is written until the owner saves the draft.
 */

export async function draftFromDish(id: string): Promise<DishDraftView | null> {
  const dish = await getDish(id)
  if (!dish) return null
  return {
    name: dish.name,
    lines: dish.ingredients.flatMap(({ current, grams, per100 }) =>
      current
        ? { product: current, grams, changedFromKcal: sameNutrition(per100, current.per100) ? null : per100.kcal }
        : [],
    ),
    missing: dish.ingredients.flatMap(({ current, name }) => (current ? [] : name)),
  }
}

export async function draftFromRecipe(id: string): Promise<DishDraftView | null> {
  const recipe = await getRecipe(id)
  if (!recipe) return null
  return {
    name: recipe.name,
    lines: recipe.items.flatMap(({ product, grams }) => (product ? { product, grams, changedFromKcal: null } : [])),
    // A recipe keeps no names of its products.
    missing: recipe.items.flatMap(({ product }) => (product ? [] : 'видалений продукт')),
  }
}

/** Available sources with their current values, one-off portions as they are. The date is chosen by the owner. */
export async function draftFromMeal(id: string): Promise<MealCopyView | null> {
  const meal = await getMeal(id)
  if (!meal) return null
  const lines: MealCopyView['lines'] = []
  const skipped: string[] = []
  for (const line of meal.lines) {
    if (line.kind === 'oneOff') lines.push({ source: null, name: line.name, total: line.total })
    else if (!line.current || (line.current.kind === 'dish' && line.current.status !== 'available')) skipped.push(line.name)
    else lines.push({ source: line.current, grams: line.grams })
  }
  return { eatenAt: meal.eatenAt, mealType: meal.mealType, lines, skipped }
}
