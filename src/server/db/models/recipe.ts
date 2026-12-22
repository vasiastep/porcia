import 'server-only'
import { Schema } from 'mongoose'
import { recordFields, recordOptions, text, weight, type RecordBase } from '@/server/db/schemas/nutrition'
import { defineModel } from './define'

export type RecipeItemDoc = { productId: string; grams: number }
export type RecipeDoc = RecordBase & { name: string; items: RecipeItemDoc[] }

const itemSchema = new Schema<RecipeItemDoc>(
  { productId: { type: String, required: true }, grams: weight },
  { _id: false, strict: 'throw' },
)

const schema = new Schema<RecipeDoc>(
  {
    ...recordFields,
    name: text,
    items: { type: [itemSchema], required: true, validate: (items: unknown[]) => items.length > 0 },
  },
  { ...recordOptions, collection: 'recipes' },
)
schema.index({ name: 1 }, { collation: { locale: 'uk' } })

export const Recipe = defineModel('Recipe', schema)
