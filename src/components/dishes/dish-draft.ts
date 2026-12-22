import type { Difference } from '@/components/forms/conflict-panel'
import { numberOrNaN, type Parsed } from '@/components/products/product-draft'
import { asNewLine, matchStored, refreshLine, sourceLine, type SourceLine } from '@/components/sources/source-line'
import type { DishDraftView, DishView, ProductOption } from '@/domain/contract'
import { formatDate, localDate } from '@/domain/dates'
import { formatTenths, parseDecimal, tidyGrams, toDecimalInput } from '@/domain/numbers'
import { dishNutrition } from '@/domain/nutrition'
import { FUTURE_DATE } from '@/domain/rules'
import { dishInputSchema, fieldErrors, type DishInput } from '@/validation/records'

export type DishDraft = {
  id: string
  version: number | null
  name: string
  preparedOn: string
  cookedWeightG: string
  lines: SourceLine[]
  /** Lines of the version that was opened, to tell removed lines from lines added elsewhere. */
  openedLineIds: string[]
}

export type DishStart = { name: string; lines: SourceLine[] }

/** Copied ingredients take the current values of the products. The change is marked before saving. */
export const dishStart = ({ name, lines }: DishDraftView): DishStart => ({
  name,
  lines: lines.map(({ product, grams, changedFromKcal }) => ({ ...sourceLine(product, product.per100, grams), changedFromKcal })),
})

/** A new cooking always starts today by the calendar of the device and without the cooked weight. */
export function newDishDraft(now: Date, start: DishStart = { name: '', lines: [] }): DishDraft {
  return {
    id: crypto.randomUUID(),
    version: null,
    name: start.name,
    preparedOn: localDate(now),
    cookedWeightG: '',
    lines: start.lines,
    openedLineIds: [],
  }
}

export function dishDraft(dish: DishView): DishDraft {
  const { id, version, name, preparedOn, cookedWeightG, ingredients } = dish
  return {
    id,
    version,
    name,
    preparedOn,
    cookedWeightG: toDecimalInput(cookedWeightG),
    openedLineIds: ingredients.map(({ lineId }) => lineId),
    lines: ingredients.map(({ lineId, productId, name, grams, per100, current }) => ({
      key: lineId,
      kind: 'product',
      existingLineId: lineId,
      sourceId: productId,
      name,
      per100,
      grams: toDecimalInput(grams),
      pieces: '',
      preparedOn: null,
      cookedWeightG: null,
      current,
      refreshed: false,
      finish: false,
      changedFromKcal: null,
    })),
  }
}

type WithSources = { lines: SourceLine[] }

/** Adds a product or, with `replacedKey`, puts it in place of another one and keeps the grams. */
export function putProduct<D extends WithSources>(draft: D, product: ProductOption, replacedKey: string | null): { draft: D; key: string } {
  const known = draft.lines.find(({ sourceId, current }) => sourceId === product.id && current !== null)
  if (known) return { draft, key: known.key }
  const line = sourceLine(product, product.per100, null)
  if (replacedKey === null) return { draft: { ...draft, lines: [...draft.lines, line] }, key: line.key }
  const lines = draft.lines.map((old) => (old.key === replacedKey ? { ...line, grams: old.grams } : old))
  return { draft: { ...draft, lines }, key: line.key }
}

/** The preview. Lines without a correct weight are left out until it is entered. */
export function previewDish(draft: DishDraft) {
  const weighed = draft.lines.flatMap(({ per100, grams }) => {
    const weight = parseDecimal(grams)
    return weight === null ? [] : [{ per100, grams: weight }]
  })
  return dishNutrition(weighed, parseDecimal(draft.cookedWeightG))
}

/** Copies the sum once. Later changes of the ingredients do not touch the field. */
export const withIngredientsWeight = (draft: DishDraft): DishDraft => ({
  ...draft,
  cookedWeightG: toDecimalInput(tidyGrams(previewDish(draft).ingredientsWeightG)),
})

export function parseDish(draft: DishDraft, today: string, wasWeighed: boolean): Parsed<DishInput> {
  const { name, preparedOn, cookedWeightG, lines } = draft
  const ingredients = lines.map((line) => {
    const grams = numberOrNaN(line.grams)
    const version = line.current?.version
    return line.existingLineId === null
      ? { productId: line.sourceId, productVersion: version, grams }
      : { existingLineId: line.existingLineId, grams, ...(line.refreshed ? { refreshVersion: version } : {}) }
  })
  const weighed = cookedWeightG.trim() === '' ? {} : { cookedWeightG: numberOrNaN(cookedWeightG) }
  const result = dishInputSchema.safeParse({ name, preparedOn, ingredients, ...weighed })
  const fields = result.success ? {} : fieldErrors(result.error)
  if (!fields.preparedOn && preparedOn > today) fields.preparedOn = FUTURE_DATE
  if (wasWeighed && cookedWeightG.trim() === '') fields.cookedWeightG = 'Страву вже зважили, тому готова вага обов’язкова'
  if (!result.success || Object.keys(fields).length > 0) return { ok: false, fields }
  return { ok: true, input: result.data }
}

/** An ingredient that is not stored any more. */
function keptLine(line: SourceLine): SourceLine[] | null {
  const kept = line.existingLineId === null ? line : asNewLine(line)
  return kept && [kept]
}

/** Keeps what was entered and moves it to the version that is stored now. */
export function rebaseDish(draft: DishDraft, dish: DishView): DishDraft {
  const now = dishDraft(dish)
  const matched = matchStored(draft.lines, now.lines, draft.openedLineIds)
  const kept = draft.lines.flatMap((line) => {
    const current = matched.get(line.key)
    if (!current) return keptLine(line) ?? []
    return [{ ...current, grams: line.grams, ...(line.refreshed ? refreshLine(current) : {}) }]
  })
  const taken = new Set([...matched.values()].map(({ key }) => key))
  const addedElsewhere = now.lines.filter(({ key }) => !taken.has(key) && !draft.openedLineIds.includes(key))
  return { ...draft, version: dish.version, lines: [...kept, ...addedElsewhere], openedLineIds: now.openedLineIds }
}

export function dishDifferences(draft: DishDraft, dish: DishView): Difference[] {
  const saved = dishDraft(dish)
  const matched = matchStored(draft.lines, saved.lines, draft.openedLineIds)
  const amount = (line: SourceLine) => `${line.grams || '—'} г, ${formatTenths(line.per100.kcal)} ккал на 100 г`
  const rows: Difference[] = [
    { label: 'Назва', saved: saved.name, mine: draft.name || '—' },
    { label: 'Дата', saved: formatDate(saved.preparedOn, null), mine: draft.preparedOn ? formatDate(draft.preparedOn, null) : '—' },
    { label: 'Готова вага, г', saved: saved.cookedWeightG || '—', mine: draft.cookedWeightG || '—' },
  ]
  for (const line of saved.lines) {
    const mine = draft.lines.find(({ key }) => matched.get(key) === line)
    rows.push({ label: line.name, saved: amount(line), mine: mine ? amount(mine) : 'немає' })
  }
  for (const line of draft.lines) {
    if (matched.has(line.key)) continue
    rows.push({ label: line.name, saved: 'немає', mine: keptLine(line) ? amount(line) : `${amount(line)}, буде прибрано` })
  }
  return rows.filter((row) => row.saved !== row.mine)
}
