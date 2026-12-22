import type { MealType, Nutrient } from './types'

export const MEAL_TYPE_NAMES: Record<MealType, string> = {
  breakfast: 'Сніданок',
  lunch: 'Обід',
  snack: 'Перекус',
  dinner: 'Вечеря',
}

export const NUTRIENT_NAMES: Record<Nutrient, { name: string; short: string; unit: string }> = {
  kcal: { name: 'Калорії', short: 'ккал', unit: 'ккал' },
  proteinG: { name: 'Білки', short: 'Б', unit: 'г' },
  fatG: { name: 'Жири', short: 'Ж', unit: 'г' },
  carbsG: { name: 'Вуглеводи', short: 'В', unit: 'г' },
}

const rules = new Intl.PluralRules('uk')

/** `one` for 1, 21; `few` for 2–4; `many` for 5–20 and 0. */
export function plural(count: number, one: string, few: string, many: string): string {
  const form = rules.select(count)
  return `${count} ${form === 'one' ? one : form === 'few' ? few : many}`
}

/** «у 1 прийомі їжі», «у 5 прийомах їжі». */
export const inMeals = (count: number) => plural(count, 'прийомі їжі', 'прийомах їжі', 'прийомах їжі')
export const inRecipes = (count: number) => plural(count, 'рецепті', 'рецептах', 'рецептах')
export const inDishes = (count: number) => plural(count, 'страві', 'стравах', 'стравах')
