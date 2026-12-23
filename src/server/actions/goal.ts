'use server'

import * as goal from '@/server/services/goal'
import { saveGoalSchema, type SaveGoal } from '@/validation/records'
import { runAction } from './run'

export async function saveGoal(input: SaveGoal) {
  return runAction(saveGoalSchema, input, goal.saveGoal, ['/diary'])
}
