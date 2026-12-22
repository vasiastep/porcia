'use server'

import * as dishes from '@/server/services/dishes'
import { createDishSchema, editSchema, updateDishSchema, type CreateDish, type Edit, type UpdateDish } from '@/validation/records'
import { runAction } from './run'

export async function createDish(input: CreateDish) {
  return runAction(createDishSchema, input, dishes.createDish, ['/dishes'])
}

export async function updateDish(input: UpdateDish) {
  return runAction(updateDishSchema, input, dishes.updateDish, ['/dishes', '/diary', '/stats'])
}

export async function finishDish(input: Edit) {
  return runAction(editSchema, input, dishes.finishDish, ['/dishes'])
}

export async function restoreDish(input: Edit) {
  return runAction(editSchema, input, dishes.restoreDish, ['/dishes'])
}
