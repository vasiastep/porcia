'use server'

import * as recipes from '@/server/services/recipes'
import {
  createRecipeSchema,
  recipeFromDishSchema,
  updateRecipeSchema,
  type CreateRecipe,
  type RecipeFromDish,
  type UpdateRecipe,
} from '@/validation/records'
import { runAction } from './run'

export async function createRecipe(input: CreateRecipe) {
  return runAction(createRecipeSchema, input, recipes.createRecipe, ['/dishes'])
}

export async function updateRecipe(input: UpdateRecipe) {
  return runAction(updateRecipeSchema, input, recipes.updateRecipe, ['/dishes'])
}

export async function saveRecipeFromDish(input: RecipeFromDish) {
  return runAction(recipeFromDishSchema, input, recipes.saveRecipeFromDish, ['/dishes'])
}
