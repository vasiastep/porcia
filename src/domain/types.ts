export type Id = string

/** The order of nutrients is the same in forms, tables and tests. */
export const NUTRIENTS = ['kcal', 'proteinG', 'fatG', 'carbsG'] as const
export type Nutrient = (typeof NUTRIENTS)[number]
export type Nutrition = Record<Nutrient, number>

export const MEAL_TYPES = ['breakfast', 'lunch', 'snack', 'dinner'] as const
export type MealType = (typeof MEAL_TYPES)[number]

export const DISH_STATUSES = ['cooking', 'available', 'finished'] as const
export type DishStatus = (typeof DISH_STATUSES)[number]

export const PORTION_KINDS = ['product', 'dish', 'oneOff'] as const
export type PortionKind = (typeof PORTION_KINDS)[number]

export type ErrorCode =
  | 'INVALID_INPUT'
  | 'UNAUTHENTICATED'
  | 'NOT_FOUND'
  | 'SOURCE_UNAVAILABLE'
  | 'RECORD_IN_USE'
  | 'RECORDED_PORTIONS'
  | 'PORTION_EXCEEDS_DISH'
  | 'VERSION_CONFLICT'
  | 'SAVE_UNCONFIRMED'
