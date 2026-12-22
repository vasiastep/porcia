import 'server-only'
import { Schema } from 'mongoose'
import { MEAL_TYPES, PORTION_KINDS, type MealType, type Nutrition } from '@/domain/types'
import { isCalendarDate, isClockTime } from '@/domain/dates'
import { isPositive, nutritionSchema, recordFields, recordOptions, text, type RecordBase } from '@/server/db/schemas/nutrition'
import { defineModel } from './define'

type Line = { lineId: string; name: string }
export type ProductPortionDoc = Line & {
  kind: 'product'
  productId: string
  productVersion: number
  grams: number
  per100: Nutrition
}
export type DishPortionDoc = Line & {
  kind: 'dish'
  dishId: string
  dishVersion: number
  preparedOn: string
  cookedWeightG: number
  grams: number
  per100: Nutrition
}
export type OneOffPortionDoc = Line & { kind: 'oneOff'; total: Nutrition }
export type PortionDoc = ProductPortionDoc | DishPortionDoc | OneOffPortionDoc

export type MealDoc = RecordBase & {
  eatenOn: string
  eatenAt: string
  mealType: MealType
  portions: PortionDoc[]
}

const FIELDS = {
  product: ['productId', 'productVersion', 'grams', 'per100'],
  dish: ['dishId', 'dishVersion', 'preparedOn', 'cookedWeightG', 'grams', 'per100'],
  oneOff: ['total'],
} as const
const KIND_FIELDS = [...new Set(Object.values(FIELDS).flat())]

/** Every kind has its own set of fields and must not contain the fields of another kind. */
function hasFieldsOfKind(portion: Record<string, unknown>): boolean {
  const own: readonly string[] | undefined = FIELDS[portion.kind as keyof typeof FIELDS]
  return !!own && KIND_FIELDS.every((field) => own.includes(field) === (portion[field] != null))
}

const portionSchema = new Schema(
  {
    lineId: { type: String, required: true },
    name: text,
    kind: { type: String, required: true, enum: PORTION_KINDS },
    productId: String,
    productVersion: Number,
    dishId: String,
    dishVersion: Number,
    preparedOn: { type: String, validate: isCalendarDate },
    cookedWeightG: { type: Number, validate: isPositive },
    grams: { type: Number, validate: isPositive },
    per100: nutritionSchema,
    total: nutritionSchema,
  },
  { _id: false, strict: 'throw' },
)

const schema = new Schema<MealDoc>(
  {
    ...recordFields,
    eatenOn: { type: String, required: true, validate: isCalendarDate },
    eatenAt: { type: String, required: true, validate: isClockTime },
    mealType: { type: String, required: true, enum: MEAL_TYPES },
    portions: {
      type: [portionSchema],
      required: true,
      validate: (portions: Array<Record<string, unknown>>) =>
        portions.length > 0 && portions.every(hasFieldsOfKind),
    },
  },
  { ...recordOptions, collection: 'meals' },
)
schema.index({ eatenOn: 1, eatenAt: 1, _id: 1 })
schema.index({ 'portions.dishId': 1 })
schema.index({ 'portions.productId': 1 })

export const Meal = defineModel('Meal', schema)
