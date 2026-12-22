import 'server-only'
import { latestDateOnEarth, listDates } from '@/domain/dates'
import { addUp, mealNutrition, type DayNutrition } from '@/domain/nutrition'
import { periodProblem } from '@/domain/rules'
import type { Nutrition } from '@/domain/types'
import { requireOwner } from '@/server/auth/guard'
import { connectDb } from '@/server/db/connect'
import { Meal, type MealDoc } from '@/server/db/models'
import { AppError } from '@/server/errors'

/** Every calendar day of the period. `null` is a day without records. */
export async function readStats(from: string, to: string): Promise<DayNutrition[]> {
  await requireOwner()
  const problem = periodProblem(from, to, latestDateOnEarth(new Date()))
  if (problem) throw new AppError('INVALID_INPUT', problem)
  await connectDb()
  const meals = await Meal.find({ eatenOn: { $gte: from, $lte: to } })
    .select({ eatenOn: 1, portions: 1 })
    .lean<Array<Pick<MealDoc, 'eatenOn' | 'portions'>>>()
  const byDate = new Map<string, Nutrition[]>()
  for (const { eatenOn, portions } of meals) {
    const day = byDate.get(eatenOn)
    if (day) day.push(mealNutrition(portions))
    else byDate.set(eatenOn, [mealNutrition(portions)])
  }
  return listDates(from, to).map((date) => {
    const totals = byDate.get(date)
    return { date, total: totals ? addUp(totals) : null }
  })
}
