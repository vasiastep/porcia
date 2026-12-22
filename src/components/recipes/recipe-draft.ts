import type { Difference } from '@/components/forms/conflict-panel'
import { numberOrNaN, type Parsed } from '@/components/products/product-draft'
import { sourceLine, type SourceLine } from '@/components/sources/source-line'
import type { RecipeView } from '@/domain/contract'
import { toDecimalInput } from '@/domain/numbers'
import { fieldErrors, recipeInputSchema, type RecipeInput } from '@/validation/records'

export type RecipeDraft = { id: string; version: number | null; name: string; lines: SourceLine[] }

export const newRecipeDraft = (): RecipeDraft => ({ id: crypto.randomUUID(), version: null, name: '', lines: [] })

export function recipeDraft({ id, version, name, items }: RecipeView): RecipeDraft {
  return { id, version, name, lines: items.map((item) => (item.product ? sourceLine(item.product, item.product.per100, item.grams) : deletedLine(item))) }
}

/** The product was deleted while another tab was adding it. The row stays until it is replaced or removed. */
function deletedLine({ productId, grams }: { productId: string; grams: number }): SourceLine {
  return {
    key: crypto.randomUUID(),
    kind: 'product',
    existingLineId: null,
    sourceId: productId,
    name: 'Продукт видалено',
    per100: { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0 },
    grams: toDecimalInput(grams),
    pieces: '',
    preparedOn: null,
    cookedWeightG: null,
    current: null,
    refreshed: false,
    finish: false,
    changedFromKcal: null,
  }
}

export function parseRecipe({ name, lines }: RecipeDraft): Parsed<RecipeInput> {
  const items = lines.map((line) => ({ productId: line.sourceId, grams: numberOrNaN(line.grams) }))
  const result = recipeInputSchema.safeParse({ name, items })
  const fields = result.success ? {} : fieldErrors(result.error)
  lines.forEach((line, index) => {
    if (line.current === null) fields[`items.${index}`] = 'Продукт видалено. Замініть або приберіть його.'
  })
  if (!result.success || Object.keys(fields).length > 0) return { ok: false, fields }
  return { ok: true, input: result.data }
}

export function recipeDifferences(draft: RecipeDraft, recipe: RecipeView): Difference[] {
  const saved = recipeDraft(recipe)
  const amount = (line: SourceLine | undefined) => (line ? `${line.grams || '—'} г` : 'немає')
  const rows: Difference[] = [{ label: 'Назва', saved: saved.name, mine: draft.name || '—' }]
  for (const line of saved.lines) {
    rows.push({ label: line.name, saved: amount(line), mine: amount(draft.lines.find(({ sourceId }) => sourceId === line.sourceId)) })
  }
  for (const line of draft.lines) {
    if (!saved.lines.some(({ sourceId }) => sourceId === line.sourceId)) rows.push({ label: line.name, saved: 'немає', mine: amount(line) })
  }
  return rows.filter((row) => row.saved !== row.mine)
}
