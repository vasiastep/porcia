import { NUTRIENTS, type Nutrient, type Nutrition } from './types'

/** All nutrition formulas of the application. Values are never rounded here. */

const TOLERANCE = 1e-8

function eachNutrient(value: (nutrient: Nutrient) => number): Nutrition {
  return { kcal: value('kcal'), proteinG: value('proteinG'), fatG: value('fatG'), carbsG: value('carbsG') }
}

export type WeighedLine = { grams: number; per100: Nutrition }
export type EatenPortion = WeighedLine | { total: Nutrition }

/** An ingredient or a portion: the values per 100 g times the grams, divided by 100. */
export function forGrams(per100: Nutrition, grams: number): Nutrition {
  return eachNutrient((nutrient) => (per100[nutrient] * grams) / 100)
}

export function addUp(values: readonly Nutrition[]): Nutrition {
  return eachNutrient((nutrient) => values.reduce((sum, value) => sum + value[nutrient], 0))
}

/** The whole dish. `per100` divides by the cooked weight and is `null` while that weight is unknown. */
export function dishNutrition(ingredients: readonly WeighedLine[], cookedWeightG: number | null | undefined) {
  const total = addUp(ingredients.map(({ per100, grams }) => forGrams(per100, grams)))
  const weighed = typeof cookedWeightG === 'number' && cookedWeightG > 0
  return {
    ingredientsWeightG: ingredients.reduce((sum, { grams }) => sum + grams, 0),
    total,
    per100: weighed ? eachNutrient((nutrient) => (total[nutrient] * 100) / cookedWeightG) : null,
  }
}

export function portionNutrition(portion: EatenPortion): Nutrition {
  return 'total' in portion ? portion.total : forGrams(portion.per100, portion.grams)
}

export function mealNutrition(portions: readonly EatenPortion[]): Nutrition {
  return addUp(portions.map(portionNutrition))
}

export function gramsForPieces(pieces: number, unitWeightG: number): number {
  return pieces * unitWeightG
}

export function sameNutrition(first: Nutrition, second: Nutrition): boolean {
  return NUTRIENTS.every((nutrient) => Math.abs(first[nutrient] - second[nutrient]) <= TOLERANCE)
}

/** What is left to eat until the goal. Below zero when the day is over the goal. */
export function leftToGoal(goal: Nutrition, eaten: Nutrition): Nutrition {
  return eachNutrient((nutrient) => goal[nutrient] - eaten[nutrient])
}

/** `null` means a day without records. A day with water only has zeros. */
export type DayNutrition = { date: string; total: Nutrition | null }

/** The sum covers the whole period, the average covers recorded days before `today`. */
export function summarizePeriod(days: readonly DayNutrition[], today: string) {
  const recorded = days.filter((day): day is { date: string; total: Nutrition } => day.total !== null)
  const finished = recorded.filter(({ date }) => date !== today)
  const finishedSum = addUp(finished.map(({ total }) => total))
  return {
    sum: addUp(recorded.map(({ total }) => total)),
    average: finished.length > 0 ? eachNutrient((nutrient) => finishedSum[nutrient] / finished.length) : null,
    averagedDays: finished.length,
    recordedDays: recorded.length,
    totalDays: days.length,
  }
}
