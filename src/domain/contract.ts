import type { DishStatus, ErrorCode, Id, MealType, Nutrition } from './types'

/** Data that crosses the border between the server and the forms. */

export type ProductView = { id: Id; version: number; name: string; per100: Nutrition; unitWeightG: number | null }

export type ProductOption = ProductView & { kind: 'product'; lastGrams: number | null }
export type DishOption = {
  kind: 'dish'
  id: Id
  version: number
  name: string
  preparedOn: string
  createdAt: string
  status: DishStatus
  cookedWeightG: number | null
  per100: Nutrition | null
  lastGrams: number | null
}
export type SourceOption = ProductOption | DishOption

export type MealLineView = { lineId: Id; name: string } & (
  | { kind: 'product'; sourceId: Id; grams: number; per100: Nutrition; current: ProductOption | null }
  | {
      kind: 'dish'
      sourceId: Id
      grams: number
      per100: Nutrition
      preparedOn: string
      cookedWeightG: number
      current: DishOption | null
    }
  | { kind: 'oneOff'; total: Nutrition }
)
export type MealView = {
  id: Id
  version: number
  eatenOn: string
  eatenAt: string
  mealType: MealType
  lines: MealLineView[]
}

export type IngredientView = {
  lineId: Id
  productId: Id
  name: string
  grams: number
  per100: Nutrition
  current: ProductOption | null
}
export type DishView = {
  id: Id
  version: number
  name: string
  preparedOn: string
  createdAt: string
  status: DishStatus
  cookedWeightG: number | null
  ingredients: IngredientView[]
}

export type RecipeView = {
  id: Id
  version: number
  name: string
  /** `product` is `null` when it was deleted in another tab while the recipe was being saved. */
  items: Array<{ productId: Id; grams: number; product: ProductOption | null }>
}

/** A new cooking with the current products. `missing` names the products that no longer exist. */
export type DishDraftView = {
  name: string
  lines: Array<{ product: ProductOption; grams: number; changedFromKcal: number | null }>
  missing: string[]
}
export type MealCopyView = {
  eatenAt: string
  mealType: MealType
  lines: Array<{ source: SourceOption; grams: number } | { source: null; name: string; total: Nutrition }>
  /** Dishes that are finished and sources that were deleted. */
  skipped: string[]
}

export type DayMeal = {
  id: Id
  eatenAt: string
  mealType: MealType
  portions: Array<{ lineId: Id; name: string; grams: number | null }>
  total: Nutrition
}
export type DayView = {
  date: string
  meals: DayMeal[]
  total: Nutrition
  previous: { date: string; meals: DayMeal[] }
}

/** One goal for all days, so it has no id and no date. */
export type GoalView = { version: number; perDay: Nutrition }

export type Saved = { ok: true; id: Id; version: number }
export type Deleted = { ok: true; id: Id }
export type Failure = {
  ok: false
  code: ErrorCode
  message: string
  /** Keys are paths such as `portions.0.grams`. */
  fields?: Record<string, string>
  /** Only for `RECORDED_PORTIONS`. */
  affectedMeals?: number
  /** Only for `VERSION_CONFLICT`: current data of the sources that changed, by the index of the line. */
  sources?: Array<{ line: number; source: SourceOption }>
}
export type SaveResult = Saved | Failure
export type DeleteResult = Deleted | Failure
