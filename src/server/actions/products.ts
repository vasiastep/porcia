'use server'

import * as products from '@/server/services/products'
import { createProductSchema, updateProductSchema, type CreateProduct, type UpdateProduct } from '@/validation/records'
import { runAction } from './run'

export async function createProduct(input: CreateProduct) {
  return runAction(createProductSchema, input, products.createProduct, ['/products'])
}

export async function updateProduct(input: UpdateProduct) {
  return runAction(updateProductSchema, input, products.updateProduct, ['/products'])
}
