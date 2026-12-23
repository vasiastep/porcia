import 'server-only'
import type { Saved } from '@/domain/contract'
import { sameNutrition } from '@/domain/nutrition'
import { connectDb } from '@/server/db/connect'
import { Goal, GOAL_ID, type GoalDoc } from '@/server/db/models'
import { AppError, isDuplicateKey } from '@/server/errors'
import { updateVersioned } from '@/server/repositories/versioned'
import type { SaveGoal } from '@/validation/records'

/** Replaces the goal of all days. Without `expectedVersion` the form was opened before any goal existed. */
export async function saveGoal({ expectedVersion, perDay }: SaveGoal): Promise<Saved> {
  await connectDb()
  if (expectedVersion === undefined) {
    try {
      await Goal.create({ _id: GOAL_ID, perDay })
      return { ok: true, id: GOAL_ID, version: 1 }
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
    }
  } else if (await updateVersioned(Goal, GOAL_ID, expectedVersion, { $set: { perDay } }, null)) {
    return { ok: true, id: GOAL_ID, version: expectedVersion + 1 }
  }
  // The same goal was already saved by an attempt whose answer got lost, or another device was faster.
  const stored = await Goal.findById(GOAL_ID).lean<GoalDoc>()
  if (!stored) throw new AppError('NOT_FOUND', 'Цілі вже немає. Відкрийте щоденник і задайте її знову.')
  if (sameNutrition(stored.perDay, perDay)) return { ok: true, id: GOAL_ID, version: stored.version }
  throw new AppError('VERSION_CONFLICT', 'Ціль змінилася в іншій вкладці або на іншому пристрої.')
}
