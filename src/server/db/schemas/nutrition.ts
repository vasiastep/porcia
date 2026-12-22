import 'server-only'
import { Schema } from 'mongoose'
import type { Nutrition } from '@/domain/types'

const amount = { type: Number, required: true, min: 0, validate: Number.isFinite }

export const nutritionSchema = new Schema<Nutrition>(
  { kcal: amount, proteinG: amount, fatG: amount, carbsG: amount },
  { _id: false, strict: 'throw' },
)

export const isPositive = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0

export const weight = { type: Number, required: true, validate: isPositive }
export const text = { type: String, required: true, trim: true, minlength: 1 }

export type RecordBase = { _id: string; version: number; createdAt: Date; updatedAt: Date }

/** Fields and options shared by the four domain collections. */
export const recordFields = {
  _id: { type: String, required: true },
  version: { type: Number, required: true, default: 1, min: 1, validate: Number.isInteger },
} as const

export const recordOptions = { timestamps: true, versionKey: false, strict: 'throw' } as const
