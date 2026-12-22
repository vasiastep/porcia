import { randomUUID } from 'node:crypto'
import { expect } from 'vitest'
import type { Failure, SearchPage } from './types'
import { GET } from '@/app/api/search/route'
import { localDate } from '@/domain/dates'
import type { Nutrition } from '@/domain/types'
import { createDish } from '@/server/actions/dishes'
import { createMeal } from '@/server/actions/meals'
import { createProduct } from '@/server/actions/products'
import type { CreateMeal, DishInput, PortionInput } from '@/validation/records'
import { CARROT, PUMPKIN } from '../support/samples'

export const TODAY = localDate(new Date())

/** Fails the test with the answer of the server when it is not a success. */
export function ok<T extends { ok: true }>(result: T | Failure): T {
  expect(result).toMatchObject({ ok: true })
  return result as T
}

export async function addProduct(name: string, per100: Nutrition, unitWeightG?: number) {
  const { product } = ok(await createProduct({ id: randomUUID(), name, per100, ...(unitWeightG ? { unitWeightG } : {}) }))
  return product
}

export const productPortion = (product: { id: string; version: number }, grams: number): PortionInput => ({
  kind: 'product',
  productId: product.id,
  productVersion: product.version,
  grams,
})

export const mealInput = (portions: PortionInput[], part: Partial<CreateMeal> = {}): CreateMeal => ({
  id: randomUUID(),
  eatenOn: TODAY,
  eatenAt: '13:00',
  mealType: 'lunch',
  portions,
  finish: [],
  ...part,
})

export async function addMeal(portions: PortionInput[], part: Partial<CreateMeal> = {}) {
  return ok(await createMeal(mealInput(portions, part)))
}

export async function search(params: Record<string, string>) {
  const response = await GET(new Request(`http://localhost:3000/api/search?${new URLSearchParams(params)}`))
  return { status: response.status, headers: response.headers, body: (await response.json()) as SearchPage & Partial<Failure> }
}

/** Names found for a new meal. */
export async function namesForMeal(q = '', kind = 'all') {
  return (await search({ context: 'meal', kind, q })).body.items.map(({ name }) => name)
}

export const dishPortion = (dish: { id: string; version: number }, grams: number): PortionInput => ({
  kind: 'dish',
  dishId: dish.id,
  dishVersion: dish.version,
  grams,
})

export const productAmount = (product: { id: string; version: number }, grams: number) => ({
  productId: product.id,
  productVersion: product.version,
  grams,
})

/** The control example: 300 g of pumpkin and 100 g of carrot. */
export async function addPuree(cookedWeightG?: number, part: Partial<DishInput> = {}) {
  const pumpkin = await addProduct('Гарбуз', PUMPKIN)
  const carrot = await addProduct('Морква', CARROT)
  const input: DishInput = {
    name: 'Пюре',
    preparedOn: TODAY,
    ingredients: [productAmount(pumpkin, 300), productAmount(carrot, 100)],
    ...(cookedWeightG === undefined ? {} : { cookedWeightG }),
    ...part,
  }
  const { id, version } = ok(await createDish({ id: randomUUID(), ...input }))
  return { id, version, input, pumpkin, carrot }
}
