import type { Difference } from '@/components/forms/conflict-panel'
import type { ProductView } from '@/domain/contract'
import { parseDecimal, toDecimalInput } from '@/domain/numbers'
import { NUTRIENT_NAMES } from '@/domain/text'
import { NUTRIENTS, type Nutrient } from '@/domain/types'
import { createProductSchema, fieldErrors, type CreateProduct } from '@/validation/records'

export type NutritionDraft = Record<Nutrient, string>
export type ProductDraft = { id: string; version: number | null; name: string; per100: NutritionDraft; unitWeightG: string }

export const EMPTY_NUTRITION: NutritionDraft = { kcal: '', proteinG: '', fatG: '', carbsG: '' }

export const newProductDraft = (name = ''): ProductDraft => ({
  id: crypto.randomUUID(),
  version: null,
  name,
  per100: EMPTY_NUTRITION,
  unitWeightG: '',
})

export function productDraft(product: ProductView): ProductDraft {
  const { id, version, name, per100, unitWeightG } = product
  return { id, version, name, per100: nutritionDraft(per100), unitWeightG: toDecimalInput(unitWeightG) }
}

export function nutritionDraft(value: Record<Nutrient, number>): NutritionDraft {
  const { kcal, proteinG, fatG, carbsG } = value
  return {
    kcal: toDecimalInput(kcal),
    proteinG: toDecimalInput(proteinG),
    fatG: toDecimalInput(fatG),
    carbsG: toDecimalInput(carbsG),
  }
}

/** A missing or wrong number becomes `NaN`, which the schema rejects with the message of the field. */
export const numberOrNaN = (text: string) => parseDecimal(text) ?? NaN

export function parseNutrition({ kcal, proteinG, fatG, carbsG }: NutritionDraft) {
  return {
    kcal: numberOrNaN(kcal),
    proteinG: numberOrNaN(proteinG),
    fatG: numberOrNaN(fatG),
    carbsG: numberOrNaN(carbsG),
  }
}

export type Parsed<T> = { ok: true; input: T } | { ok: false; fields: Record<string, string> }

export function parseProduct({ id, name, per100, unitWeightG }: ProductDraft): Parsed<CreateProduct> {
  const unit = unitWeightG.trim() === '' ? {} : { unitWeightG: numberOrNaN(unitWeightG) }
  const result = createProductSchema.safeParse({ id, name, per100: parseNutrition(per100), ...unit })
  return result.success ? { ok: true, input: result.data } : { ok: false, fields: fieldErrors(result.error) }
}

export function productDifferences(draft: ProductDraft, saved: ProductView): Difference[] {
  const stored = productDraft(saved)
  const row = (label: string, savedValue: string, mine: string) => ({ label, saved: savedValue || '—', mine: mine || '—' })
  return [
    row('Назва', stored.name, draft.name),
    ...NUTRIENTS.map((key) => row(NUTRIENT_NAMES[key].name, stored.per100[key], draft.per100[key])),
    row('Вага штуки, г', stored.unitWeightG, draft.unitWeightG),
  ].filter(({ saved, mine }) => saved !== mine)
}
