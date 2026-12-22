'use server'

import * as deletion from '@/server/services/deletion'
import { editSchema, type Edit } from '@/validation/records'
import { runAction } from './run'

/**
 * Nothing is revalidated here: that would render the page of the deleted record again and flash «Запис не знайдено».
 * The client leaves the page and refreshes the list itself.
 */

export async function deleteProduct(input: Edit) {
  return runAction(editSchema, input, deletion.deleteProduct, [])
}

export async function deleteRecipe(input: Edit) {
  return runAction(editSchema, input, deletion.deleteRecipe, [])
}

export async function deleteDish(input: Edit) {
  return runAction(editSchema, input, deletion.deleteDish, [])
}

export async function deleteMeal(input: Edit) {
  return runAction(editSchema, input, deletion.deleteMeal, [])
}
