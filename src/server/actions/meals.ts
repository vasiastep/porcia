'use server'

import * as meals from '@/server/services/meals'
import { createMealSchema, updateMealSchema, type CreateMeal, type UpdateMeal } from '@/validation/records'
import { runAction } from './run'

export async function createMeal(input: CreateMeal) {
  return runAction(createMealSchema, input, meals.createMeal, ['/diary', '/stats', '/dishes'])
}

export async function updateMeal(input: UpdateMeal) {
  return runAction(updateMealSchema, input, meals.updateMeal, ['/diary', '/stats', '/dishes'])
}
