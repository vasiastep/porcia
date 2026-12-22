import type { Difference } from '@/components/forms/conflict-panel'
import { numberOrNaN, parseNutrition, type NutritionDraft, type Parsed } from '@/components/products/product-draft'
import { asNewLine, matchStored, piecesError, refreshLine, sourceLine, type SourceLine } from '@/components/sources/source-line'
import { macrosText } from '@/components/nutrition-values'
import type { MealCopyView, MealLineView, MealView, SourceOption } from '@/domain/contract'
import { formatDate, localDate, localTime } from '@/domain/dates'
import { formatTenths, parseDecimal, toDecimalInput } from '@/domain/numbers'
import { mealNutrition, portionNutrition, type EatenPortion } from '@/domain/nutrition'
import { defaultMealTime, FUTURE_DATE, suggestedGrams } from '@/domain/rules'
import { MEAL_TYPE_NAMES } from '@/domain/text'
import type { MealType, Nutrition } from '@/domain/types'
import { fieldErrors, mealInputSchema, type MealInput } from '@/validation/records'

/** The state of the meal form. Pure functions, so the rules of the form can be tested without a browser. */

export type OneOffLine = {
  key: string
  kind: 'oneOff'
  existingLineId: string | null
  name: string
  total: Nutrition
}
export type DraftLine = SourceLine | OneOffLine

export type MealDraft = {
  id: string
  version: number | null
  eatenOn: string
  eatenAt: string
  /** A time that the owner typed or that came from another meal is never replaced. */
  timeIsSet: boolean
  mealType: MealType | null
  lines: DraftLine[]
  /** Lines of the version that was opened, to tell removed lines from lines added elsewhere. */
  openedLineIds: string[]
}

export function newMealDraft(date: string | null, now: Date): MealDraft {
  const today = localDate(now)
  const eatenOn = date ?? today
  return {
    id: crypto.randomUUID(),
    version: null,
    eatenOn,
    eatenAt: defaultMealTime(eatenOn, today, localTime(now)),
    timeIsSet: false,
    mealType: null,
    lines: [],
    openedLineIds: [],
  }
}

export function mealDraft(meal: MealView): MealDraft {
  const { id, version, eatenOn, eatenAt, mealType, lines } = meal
  const openedLineIds = lines.map(({ lineId }) => lineId)
  return { id, version, eatenOn, eatenAt, timeIsSet: true, mealType, lines: lines.map(storedLine), openedLineIds }
}

function storedLine(line: MealLineView): DraftLine {
  if (line.kind === 'oneOff') {
    return { key: line.lineId, kind: 'oneOff', existingLineId: line.lineId, name: line.name, total: line.total }
  }
  return {
    key: line.lineId,
    kind: line.kind,
    existingLineId: line.lineId,
    sourceId: line.sourceId,
    name: line.name,
    per100: line.per100,
    grams: toDecimalInput(line.grams),
    pieces: '',
    preparedOn: line.kind === 'dish' ? line.preparedOn : null,
    cookedWeightG: line.kind === 'dish' ? line.cookedWeightG : null,
    current: line.current,
    refreshed: false,
    finish: false,
    changedFromKcal: null,
  }
}

/** A copy keeps the time and the type of the original, takes new ids and no «Остання порція». */
export function copiedMealDraft(copy: MealCopyView, date: string | null, now: Date): MealDraft {
  let draft: MealDraft = { ...newMealDraft(date, now), eatenAt: copy.eatenAt, timeIsSet: true, mealType: copy.mealType }
  for (const line of copy.lines) {
    draft = line.source ? addSource(draft, line.source, line.grams).draft : saveOneOff(draft, null, line.name, line.total)
  }
  return draft
}

export function changeDate(draft: MealDraft, eatenOn: string, now: Date): MealDraft {
  if (draft.timeIsSet) return { ...draft, eatenOn }
  return { ...draft, eatenOn, eatenAt: defaultMealTime(eatenOn, localDate(now), localTime(now)) }
}

/** A source that is already in the meal is not added again, its line is returned instead. */
export function addSource(draft: MealDraft, source: SourceOption, grams?: number | null): { draft: MealDraft; key: string } {
  const known = draft.lines.find((line) => line.kind !== 'oneOff' && line.sourceId === source.id)
  if (known) return { draft, key: known.key }
  if (!source.per100) return { draft, key: '' }
  const cookedWeightG = source.kind === 'dish' ? source.cookedWeightG : null
  const line = sourceLine(source, source.per100, suggestedGrams(grams ?? source.lastGrams, cookedWeightG))
  return { draft: { ...draft, lines: [...draft.lines, line] }, key: line.key }
}

export function saveOneOff(draft: MealDraft, key: string | null, name: string, total: Nutrition): MealDraft {
  if (key === null) {
    const line: OneOffLine = { key: crypto.randomUUID(), kind: 'oneOff', existingLineId: null, name, total }
    return { ...draft, lines: [...draft.lines, line] }
  }
  return {
    ...draft,
    lines: draft.lines.map((line) => (line.key === key && line.kind === 'oneOff' ? { ...line, name, total } : line)),
  }
}

function toPortion(line: DraftLine): EatenPortion | null {
  if (line.kind === 'oneOff') return { total: line.total }
  const grams = parseDecimal(line.grams)
  return grams === null ? null : { per100: line.per100, grams }
}

export function lineNutrition(line: DraftLine): Nutrition | null {
  const portion = toPortion(line)
  return portion && portionNutrition(portion)
}

export const draftNutrition = (draft: MealDraft): Nutrition => mealNutrition(draft.lines.flatMap((line) => toPortion(line) ?? []))

/** The owner probably mixed up the dates when the meal is older than the dish. */
export const eatenBeforeCooking = (draft: MealDraft): SourceLine[] =>
  draft.lines.filter((line): line is SourceLine => line.kind === 'dish' && line.preparedOn !== null && draft.eatenOn < line.preparedOn)

export function parseMeal(draft: MealDraft, today: string): Parsed<MealInput> {
  const { eatenOn, eatenAt, mealType, lines } = draft
  const portions = lines.map((line) => {
    if (line.kind === 'oneOff') {
      const existing = line.existingLineId === null ? {} : { existingLineId: line.existingLineId }
      return { kind: 'oneOff', ...existing, name: line.name, total: line.total }
    }
    const grams = numberOrNaN(line.grams)
    const version = line.current?.version
    if (line.existingLineId !== null) {
      return { existingLineId: line.existingLineId, grams, ...(line.refreshed ? { refreshVersion: version } : {}) }
    }
    return line.kind === 'product'
      ? { kind: 'product', productId: line.sourceId, productVersion: version, grams }
      : { kind: 'dish', dishId: line.sourceId, dishVersion: version, grams }
  })
  const finish = lines.flatMap((line) =>
    line.kind === 'dish' && line.finish ? { dishId: line.sourceId, expectedVersion: line.current?.version } : [],
  )
  const result = mealInputSchema.safeParse({ eatenOn, eatenAt, mealType, portions, finish })
  const fields = result.success ? {} : fieldErrors(result.error)
  if (!fields.eatenOn && eatenOn > today) fields.eatenOn = FUTURE_DATE
  lines.forEach((line, index) => {
    const pieces = line.kind === 'oneOff' ? null : piecesError(line)
    if (pieces) fields[`portions.${index}.pieces`] = pieces
    const grams = line.kind === 'dish' ? parseDecimal(line.grams) : null
    if (line.kind === 'dish' && grams !== null && line.cookedWeightG !== null && grams > line.cookedWeightG) {
      fields[`portions.${index}.grams`] = `Порція більша за готову вагу ${formatTenths(line.cookedWeightG)} г`
    }
  })
  if (!result.success || Object.keys(fields).length > 0) return { ok: false, fields }
  return { ok: true, input: result.data }
}

export function parseOneOff(name: string, total: NutritionDraft): Parsed<{ name: string; total: Nutrition }> {
  const schema = mealInputSchema.shape.portions.element
  const result = schema.safeParse({ kind: 'oneOff', name, total: parseNutrition(total) })
  if (!result.success) return { ok: false, fields: fieldErrors(result.error) }
  const portion = result.data
  if (!('total' in portion)) return { ok: false, fields: {} }
  return { ok: true, input: { name: portion.name, total: portion.total } }
}

/** A line that is not stored any more. */
function keptLine(line: DraftLine): DraftLine[] | null {
  if (line.existingLineId === null) return [line]
  if (line.kind === 'oneOff') return [{ ...line, existingLineId: null }]
  const added = asNewLine(line)
  return added && [added]
}

/** Keeps what was entered and moves it to the version that is stored now. */
export function rebaseMeal(draft: MealDraft, meal: MealView): MealDraft {
  const stored = mealDraft(meal).lines
  const matched = matchStored(draft.lines, stored, draft.openedLineIds)
  const kept = draft.lines.flatMap((line): DraftLine[] => {
    const now = matched.get(line.key)
    if (!now) return keptLine(line) ?? []
    if (line.kind === 'oneOff' || now.kind === 'oneOff') return [{ ...line, key: now.key, existingLineId: now.key } as DraftLine]
    // The mark of a dish that is already finished has no checkbox, so it could never be removed.
    const finish = line.finish && now.current?.kind === 'dish' && now.current.status === 'available'
    const mine = { ...now, grams: line.grams, pieces: line.pieces, finish }
    return [line.refreshed ? { ...mine, ...refreshLine(now) } : mine]
  })
  const taken = new Set([...matched.values()].map(({ key }) => key))
  const addedElsewhere = stored.filter(({ key }) => !taken.has(key) && !draft.openedLineIds.includes(key))
  return {
    ...draft,
    version: meal.version,
    lines: [...kept, ...addedElsewhere],
    openedLineIds: meal.lines.map(({ lineId }) => lineId),
  }
}

export function mealDifferences(draft: MealDraft, meal: MealView): Difference[] {
  const amount = (line: DraftLine) =>
    line.kind === 'oneOff'
      ? `${line.name}, ${formatTenths(line.total.kcal)} ккал, ${macrosText(line.total)}`
      : `${line.grams || '—'} г, ${formatTenths(line.per100.kcal)} ккал на 100 г`
  const saved = mealDraft(meal)
  const matched = matchStored(draft.lines, saved.lines, draft.openedLineIds)
  const rows: Difference[] = [
    { label: 'Дата', saved: formatDate(saved.eatenOn, null), mine: draft.eatenOn ? formatDate(draft.eatenOn, null) : '—' },
    { label: 'Час', saved: saved.eatenAt, mine: draft.eatenAt || '—' },
    {
      label: 'Тип',
      saved: MEAL_TYPE_NAMES[meal.mealType],
      mine: draft.mealType ? MEAL_TYPE_NAMES[draft.mealType] : '—',
    },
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
