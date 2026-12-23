import type { Difference } from '@/components/forms/conflict-panel'
import { EMPTY_NUTRITION, nutritionDraft, parseNutrition, type NutritionDraft, type Parsed } from '@/components/products/product-draft'
import type { GoalView } from '@/domain/contract'
import { NUTRIENT_NAMES } from '@/domain/text'
import { NUTRIENTS } from '@/domain/types'
import { fieldErrors, saveGoalSchema, type SaveGoal } from '@/validation/records'

/** `version` is `null` until the first goal is saved. */
export type GoalDraft = { version: number | null; perDay: NutritionDraft }

export function goalDraft(goal: GoalView | null): GoalDraft {
  return goal ? { version: goal.version, perDay: nutritionDraft(goal.perDay) } : { version: null, perDay: EMPTY_NUTRITION }
}

export function parseGoal({ version, perDay }: GoalDraft): Parsed<SaveGoal> {
  const edit = version === null ? {} : { expectedVersion: version }
  const result = saveGoalSchema.safeParse({ ...edit, perDay: parseNutrition(perDay) })
  return result.success ? { ok: true, input: result.data } : { ok: false, fields: fieldErrors(result.error) }
}

export function goalDifferences(draft: GoalDraft, goal: GoalView): Difference[] {
  const stored = nutritionDraft(goal.perDay)
  return NUTRIENTS.map((key) => ({ label: NUTRIENT_NAMES[key].name, saved: stored[key], mine: draft.perDay[key] || '—' })).filter(
    ({ saved, mine }) => saved !== mine,
  )
}
