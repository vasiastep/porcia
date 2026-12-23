import { z } from 'zod'
import { isCalendarDate, isClockTime } from '@/domain/dates'
import { normalizeName } from '@/domain/rules'
import { MEAL_TYPES } from '@/domain/types'

const WEIGHT = 'Введіть вагу, більшу за 0'
const AMOUNT = 'Введіть число від 0'
// The fields are half a phone wide. This space does not break, so the zero is never alone on a line.
const GOAL = 'Введіть число, більше за\u00a00'

const id = z.uuid('Неправильний ідентифікатор')
const version = z.int().min(1)
const name = z
  .string('Введіть назву')
  .transform(normalizeName)
  .pipe(z.string().min(1, 'Введіть назву').max(200, 'Назва може містити до 200 символів'))
const weight = z.number(WEIGHT).positive(WEIGHT)
const amount = z.number(AMOUNT).min(0, AMOUNT)
const per100g = amount.max(100, 'На 100 г продукту може бути до 100 г')
const date = z.string('Введіть дату').refine(isCalendarDate, 'Введіть дату')

const productNutrition = z.strictObject({ kcal: amount, proteinG: per100g, fatG: per100g, carbsG: per100g })
/** Values of a whole portion, the limit of 100 g does not apply. */
const portionTotal = z.strictObject({ kcal: amount, proteinG: amount, fatG: amount, carbsG: amount })

/** Picks the schema by the shape of the value, so the messages point at the fields of that shape. */
function byShape<T extends z.ZodType>(choose: (value: Record<string, unknown>) => T) {
  return z.unknown().transform((value, context): z.output<T> => {
    const schema = choose(typeof value === 'object' && value !== null ? { ...value } : {})
    const result = schema.safeParse(value)
    if (result.success) return result.data
    for (const issue of result.error.issues) {
      context.addIssue({ code: 'custom', message: issue.message, path: issue.path })
    }
    return z.NEVER
  })
}

function withoutRepeats(message: string, keyOf: (line: Record<string, unknown>) => unknown) {
  return (lines: readonly unknown[], context: z.RefinementCtx) => {
    const seen = new Set<unknown>()
    lines.forEach((line, index) => {
      const key = keyOf(line as Record<string, unknown>)
      if (key === undefined) return
      if (seen.has(key)) context.addIssue({ code: 'custom', message, path: [index] })
      seen.add(key)
    })
  }
}

const create = { id }
const edit = { id, expectedVersion: version }

const productFields = { name, per100: productNutrition, unitWeightG: weight.optional() }
export const createProductSchema = z.strictObject({ ...create, ...productFields })
export const updateProductSchema = z.strictObject({ ...edit, ...productFields })
export type CreateProduct = z.output<typeof createProductSchema>
export type UpdateProduct = z.output<typeof updateProductSchema>

const existingLine = z.strictObject({ existingLineId: id, grams: weight, refreshVersion: version.optional() })
export type ExistingLine = z.output<typeof existingLine>

const productPortion = z.strictObject({
  kind: z.literal('product'),
  productId: id,
  productVersion: version,
  grams: weight,
})
const dishPortion = z.strictObject({ kind: z.literal('dish'), dishId: id, dishVersion: version, grams: weight })
const oneOffPortion = z.strictObject({
  kind: z.literal('oneOff'),
  existingLineId: id.optional(),
  name,
  total: portionTotal,
})
type PortionSchema = typeof existingLine | typeof productPortion | typeof dishPortion | typeof oneOffPortion

const portion = byShape<PortionSchema>(({ kind }) =>
  kind === 'product' ? productPortion : kind === 'dish' ? dishPortion : kind === 'oneOff' ? oneOffPortion : existingLine,
)
export type PortionInput = z.output<PortionSchema>

const mealFields = {
  eatenOn: date,
  eatenAt: z.string('Введіть час').refine(isClockTime, 'Введіть час'),
  mealType: z.enum(MEAL_TYPES, 'Виберіть тип прийому їжі'),
  portions: z
    .array(portion)
    .min(1, 'Додайте хоча б одну порцію')
    .superRefine(withoutRepeats('Цей рядок уже є в прийомі їжі', ({ existingLineId }) => existingLineId))
    .superRefine(withoutRepeats('Це джерело вже є в прийомі їжі', ({ productId, dishId }) => productId ?? dishId)),
  finish: z
    .array(z.strictObject({ dishId: id, expectedVersion: version }))
    .superRefine(withoutRepeats('Страву позначено двічі', ({ dishId }) => dishId)),
}
export const mealInputSchema = z.strictObject(mealFields)
export const createMealSchema = z.strictObject({ ...create, ...mealFields })
export const updateMealSchema = z.strictObject({ ...edit, ...mealFields })
export type CreateMeal = z.output<typeof createMealSchema>
export type UpdateMeal = z.output<typeof updateMealSchema>
export type MealInput = z.output<typeof mealInputSchema>

const productAmount = z.strictObject({ productId: id, productVersion: version, grams: weight })
type IngredientSchema = typeof existingLine | typeof productAmount
const ingredient = byShape<IngredientSchema>((line) => ('existingLineId' in line ? existingLine : productAmount))
export type IngredientInput = z.output<IngredientSchema>

const dishFields = {
  name,
  preparedOn: date,
  cookedWeightG: weight.optional(),
  ingredients: z
    .array(ingredient)
    .min(1, 'Додайте хоча б один продукт')
    .superRefine(withoutRepeats('Цей рядок уже є у страві', ({ existingLineId }) => existingLineId))
    .superRefine(withoutRepeats('Цей продукт уже є у страві', ({ productId }) => productId)),
}
export const dishInputSchema = z.strictObject(dishFields)
export const createDishSchema = z.strictObject({ ...create, ...dishFields })
export const updateDishSchema = z.strictObject({
  ...edit,
  ...dishFields,
  recordedPortions: z.enum(['update', 'keep']).optional(),
})
export type DishInput = z.output<typeof dishInputSchema>
export type CreateDish = z.output<typeof createDishSchema>
export type UpdateDish = z.output<typeof updateDishSchema>
export type Edit = z.output<typeof editSchema>

const recipeFields = {
  name,
  items: z
    .array(z.strictObject({ productId: id, grams: weight }))
    .min(1, 'Додайте хоча б один продукт')
    .superRefine(withoutRepeats('Цей продукт уже є в рецепті', ({ productId }) => productId)),
}
export const recipeInputSchema = z.strictObject(recipeFields)
export const createRecipeSchema = z.strictObject({ ...create, ...recipeFields })
export const updateRecipeSchema = z.strictObject({ ...edit, ...recipeFields })
export const recipeFromDishSchema = z.strictObject({ ...create, dishId: id, dishVersion: version })
export type RecipeInput = z.output<typeof recipeInputSchema>
export type CreateRecipe = z.output<typeof createRecipeSchema>
export type UpdateRecipe = z.output<typeof updateRecipeSchema>
export type RecipeFromDish = z.output<typeof recipeFromDishSchema>

const goalAmount = z.number(GOAL).positive(GOAL)
/** The server knows the id of the only goal. No version means that there was no goal yet. */
export const saveGoalSchema = z.strictObject({
  expectedVersion: version.optional(),
  perDay: z.strictObject({ kcal: goalAmount, proteinG: goalAmount, fatG: goalAmount, carbsG: goalAmount }),
})
export type SaveGoal = z.output<typeof saveGoalSchema>

export const editSchema = z.strictObject(edit)
export const idSchema = id

/** Messages by path, for example `portions.0.grams`. The first message of a field wins. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {}
  for (const issue of error.issues) fields[issue.path.join('.')] ??= issue.message
  return fields
}
