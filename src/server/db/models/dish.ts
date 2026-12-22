import 'server-only'
import { Schema } from 'mongoose'
import { DISH_STATUSES, type DishStatus, type Nutrition } from '@/domain/types'
import { isCalendarDate } from '@/domain/dates'
import { isPositive, nutritionSchema, recordFields, recordOptions, text, weight, type RecordBase } from '@/server/db/schemas/nutrition'
import { defineModel } from './define'

export type IngredientDoc = {
  lineId: string
  productId: string
  productVersion: number
  name: string
  grams: number
  per100: Nutrition
}
export type DishDoc = RecordBase & {
  name: string
  preparedOn: string
  ingredients: IngredientDoc[]
  status: DishStatus
  /** Missing only while the dish is `cooking`. */
  cookedWeightG?: number
}

const ingredientSchema = new Schema<IngredientDoc>(
  {
    lineId: { type: String, required: true },
    productId: { type: String, required: true },
    productVersion: { type: Number, required: true },
    name: text,
    grams: weight,
    per100: { type: nutritionSchema, required: true },
  },
  { _id: false, strict: 'throw' },
)

const schema = new Schema<DishDoc>(
  {
    ...recordFields,
    name: text,
    preparedOn: { type: String, required: true, validate: isCalendarDate },
    ingredients: { type: [ingredientSchema], required: true, validate: (lines: unknown[]) => lines.length > 0 },
    status: { type: String, required: true, enum: DISH_STATUSES },
    cookedWeightG: { type: Number, validate: isPositive },
  },
  { ...recordOptions, collection: 'dishes' },
)
schema.pre('validate', function () {
  if ((this.status === 'cooking') !== (this.cookedWeightG === undefined)) {
    this.invalidate('cookedWeightG', 'cookedWeightG is required unless the dish is cooking')
  }
})
schema.index({ status: 1, preparedOn: -1, createdAt: -1 })
schema.index({ preparedOn: -1, createdAt: -1 })

export const Dish = defineModel('Dish', schema)
