import 'server-only'
import type { GoalView } from '@/domain/contract'
import { requireOwner } from '@/server/auth/guard'
import { connectDb } from '@/server/db/connect'
import { Goal, GOAL_ID, type GoalDoc } from '@/server/db/models'

/** One goal for all days, `null` until the owner sets it. */
export async function readGoal(): Promise<GoalView | null> {
  await requireOwner()
  await connectDb()
  const doc = await Goal.findById(GOAL_ID).lean<GoalDoc>()
  return doc && { version: doc.version, perDay: doc.perDay }
}
