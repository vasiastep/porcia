import 'server-only'
import { Schema } from 'mongoose'
import type { Nutrition } from '@/domain/types'
import { isPositive, nutritionSchema, recordFields, recordOptions, text, type RecordBase } from '@/server/db/schemas/nutrition'
import { defineModel } from './define'

export type ProductDoc = RecordBase & {
  name: string
  per100: Nutrition
  unitWeightG?: number
}

const schema = new Schema<ProductDoc>(
  {
    ...recordFields,
    name: text,
    per100: { type: nutritionSchema, required: true },
    unitWeightG: { type: Number, validate: isPositive },
  },
  { ...recordOptions, collection: 'products' },
)
schema.index({ name: 1 }, { collation: { locale: 'uk' } })

export const Product = defineModel('Product', schema)
