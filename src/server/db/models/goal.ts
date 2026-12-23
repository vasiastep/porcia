import 'server-only'
import { Schema } from 'mongoose'
import type { Nutrition } from '@/domain/types'
import { nutritionSchema, recordFields, recordOptions, type RecordBase } from '@/server/db/schemas/nutrition'
import { defineModel } from './define'

/** The collection holds one record at most: the same goal for every day. */
export const GOAL_ID = 'daily'

export type GoalDoc = RecordBase & { perDay: Nutrition }

const schema = new Schema<GoalDoc>(
  {
    ...recordFields,
    _id: { type: String, required: true, enum: [GOAL_ID] },
    perDay: { type: nutritionSchema, required: true },
  },
  { ...recordOptions, collection: 'goals' },
)

export const Goal = defineModel('Goal', schema)
