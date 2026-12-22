import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { changeDate, copiedMealDraft, mealDifferences, mealDraft, newMealDraft, parseMeal, rebaseMeal, saveOneOff } from '@/components/diary/meal-draft'
import { applyChangedSources, changeLine, isRefreshable, piecesToGrams, refreshLine, type SourceLine } from '@/components/sources/source-line'
import type { DishOption, MealCopyView, MealView, ProductOption } from '@/domain/contract'
import { APPLE } from '../support/samples'

const TODAY = '2026-05-12'
const NOW = new Date('2026-05-12T15:20:00Z') // 18:20 in Kyiv
const apple: ProductOption = {
  kind: 'product', id: crypto.randomUUID(), version: 1, name: 'Яблуко', per100: APPLE, unitWeightG: 150, lastGrams: null,
}

const zone = process.env.TZ
beforeEach(() => {
  process.env.TZ = 'Europe/Kyiv'
})
afterEach(() => {
  process.env.TZ = zone
})

describe('date and time of the form', () => {
  it('U12 today gets the current time, yesterday an empty one, a copy keeps the original, tomorrow is rejected', () => {
    expect(newMealDraft(null, NOW)).toMatchObject({ eatenOn: TODAY, eatenAt: '18:20' })
    const yesterday = newMealDraft('2026-05-11', NOW)
    expect(yesterday).toMatchObject({ eatenOn: '2026-05-11', eatenAt: '' })
    const incomplete = parseMeal(yesterday, TODAY)
    expect(incomplete.ok ? {} : incomplete.fields).toMatchObject({ eatenAt: 'Введіть час', mealType: expect.any(String), portions: expect.any(String) })

    const dinner: MealCopyView = { eatenAt: '20:45', mealType: 'dinner', lines: [{ source: apple, grams: 150 }], skipped: [] }
    const copy = copiedMealDraft(dinner, TODAY, NOW)
    expect(copy).toMatchObject({ eatenOn: TODAY, eatenAt: '20:45', mealType: 'dinner' })
    expect(parseMeal(copy, TODAY)).toMatchObject({ ok: true, input: { portions: [{ grams: 150 }], finish: [] } })

    const tomorrow = parseMeal(changeDate(copy, '2026-05-13', NOW), TODAY)
    expect(tomorrow.ok ? {} : tomorrow.fields).toEqual({ eatenOn: 'Дата не може бути пізнішою за сьогодні' })
  })

  it('a past date clears only a time that the owner has not touched', () => {
    const draft = newMealDraft(null, NOW)
    expect(changeDate(draft, '2026-05-10', NOW).eatenAt).toBe('')
    expect(changeDate(changeDate(draft, '2026-05-10', NOW), TODAY, NOW).eatenAt).toBe('18:20')
    expect(changeDate({ ...draft, eatenAt: '09:00', timeIsSet: true }, '2026-05-10', NOW).eatenAt).toBe('09:00')
  })
})

describe('lines of the form', () => {
  const lineId = crypto.randomUUID()
  const changed = { ...apple, version: 2, name: 'Яблуко Голден', per100: { ...APPLE, kcal: 60 } }
  const meal = (part: Partial<MealView> = {}): MealView => ({
    id: crypto.randomUUID(), version: 1, eatenOn: TODAY, eatenAt: '13:00', mealType: 'lunch',
    lines: [{ lineId, name: 'Яблуко', kind: 'product', sourceId: apple.id, grams: 150, per100: APPLE, current: changed }],
    ...part,
  })

  it('a stored line takes the new values of its source only after the button', () => {
    const draft = mealDraft(meal())
    const line = draft.lines[0] as SourceLine
    expect(isRefreshable(line)).toBe(true)
    expect(parseMeal(draft, TODAY)).toMatchObject({ input: { portions: [{ existingLineId: lineId, grams: 150 }] } })
    const refreshed = changeLine(draft, line.key, refreshLine(line))
    expect(refreshed.lines[0]).toMatchObject({ name: 'Яблуко Голден', grams: '150', per100: { kcal: 60 } })
    expect(isRefreshable(refreshed.lines[0] as SourceLine)).toBe(false)
    expect(parseMeal(refreshed, TODAY)).toMatchObject({ input: { portions: [{ existingLineId: lineId, refreshVersion: 2 }] } })
  })

  it('a source that changed under a new line shows its old and new energy', () => {
    const copy = copiedMealDraft({ eatenAt: '13:00', mealType: 'lunch', lines: [{ source: apple, grams: 150 }], skipped: [] }, TODAY, NOW)
    const updated = applyChangedSources(copy, [{ line: 0, source: changed }])
    expect(updated.lines[0]).toMatchObject({ grams: '150', per100: { kcal: 60 }, changedFromKcal: 52, current: { version: 2 } })
    expect(parseMeal(updated, TODAY)).toMatchObject({ input: { portions: [{ productVersion: 2 }] } })
  })

  it('after a conflict the entered weight stays and lines added elsewhere appear', () => {
    const opened = mealDraft(meal())
    const mine = changeLine(opened, lineId, { grams: '200' })
    const added = { lineId: crypto.randomUUID(), name: 'Торт', kind: 'oneOff' as const, total: APPLE }
    const rebased = rebaseMeal(mine, meal({ version: 2, lines: [...meal().lines, added] }))
    expect(rebased).toMatchObject({ version: 2, lines: [{ key: lineId, grams: '200' }, { name: 'Торт' }] })
  })

  it('a wrong number of pieces is an error of its field, an empty one is not', () => {
    const draft = mealDraft(meal())
    for (const pieces of [',5', '1,,5', '-1', 'abc']) {
      const parsed = parseMeal(changeLine(draft, lineId, piecesToGrams(pieces, 150)), TODAY)
      expect(parsed.ok ? {} : parsed.fields, pieces).toEqual({ 'portions.0.pieces': 'Введіть число від 0' })
    }
    expect(parseMeal(changeLine(draft, lineId, piecesToGrams('', 150)), TODAY).ok).toBe(true)
    expect(parseMeal(changeLine(draft, lineId, piecesToGrams('0,5', 150)), TODAY)).toMatchObject({ input: { portions: [{ grams: 75 }] } })
  })

  it('after a conflict a line removed elsewhere stays as a new one, as the comparison shows', () => {
    const cake = { lineId: crypto.randomUUID(), name: 'Торт', kind: 'oneOff' as const, total: APPLE }
    const mine = mealDraft(meal({ lines: [...meal().lines, cake] }))
    const empty = meal({ version: 2, lines: [] })
    expect(mealDifferences(mine, empty).map(({ label, saved }) => [label, saved])).toEqual([['Яблуко', 'немає'], ['Торт', 'немає']])
    const rebased = rebaseMeal(mine, empty)
    expect(rebased.lines).toMatchObject([
      { name: 'Яблуко Голден', existingLineId: null, grams: '150', changedFromKcal: 52, current: { version: 2 } },
      { name: 'Торт', existingLineId: null },
    ])
    expect(parseMeal(rebased, TODAY)).toMatchObject({ ok: true, input: { portions: [{ productVersion: 2 }, { kind: 'oneOff' }] } })

    const gone = mealDraft(meal({ lines: [{ ...meal().lines[0], current: null } as MealView['lines'][number]] }))
    expect(mealDifferences(gone, empty)[0]?.mine).toContain('буде прибрано')
    expect(rebaseMeal(gone, empty).lines).toEqual([])
  })

  it('a portion that was stored although its answer was lost is not added twice', () => {
    const mine = { ...saveOneOff(mealDraft(meal()), null, 'Торт', APPLE), eatenAt: '14:00' }
    const cake = { lineId: crypto.randomUUID(), name: 'Торт', kind: 'oneOff' as const, total: APPLE }
    const stored = meal({ version: 2, lines: [...meal().lines, cake] })
    expect(mealDifferences(mine, stored).map(({ label }) => label)).toEqual(['Час'])
    expect(rebaseMeal(mine, stored).lines.map(({ existingLineId }) => existingLineId)).toEqual([lineId, cake.lineId])
  })

  it('the comparison shows every changed value of a one-off portion', () => {
    const cake = { lineId, name: 'Торт', kind: 'oneOff' as const, total: APPLE }
    const mine = mealDraft(meal({ lines: [cake] }))
    const corrected = { ...cake, name: 'Торт домашній', total: { ...APPLE, proteinG: 15 } }
    const [row] = mealDifferences(mine, meal({ version: 2, lines: [corrected] }))
    expect(row?.saved).toContain('Торт домашній')
    expect(row?.saved).toContain('Б 15')
    expect(row?.mine).not.toBe(row?.saved)
  })

  it('«Остання порція» is dropped after a conflict when the dish is already finished', () => {
    const soup = (status: DishOption['status'], version: number): DishOption => ({
      kind: 'dish', id: apple.id, version, name: 'Суп', preparedOn: TODAY, createdAt: NOW.toISOString(), status, cookedWeightG: 1000, per100: APPLE, lastGrams: null,
    })
    const stored = (current: DishOption, version: number) =>
      meal({ version, lines: [{ lineId, name: 'Суп', kind: 'dish', sourceId: apple.id, grams: 200, per100: APPLE, preparedOn: TODAY, cookedWeightG: 1000, current }] })
    const mine = changeLine(mealDraft(stored(soup('available', 1), 1)), lineId, { finish: true, grams: '250' })
    expect(parseMeal(rebaseMeal(mine, stored(soup('finished', 2), 2)), TODAY)).toMatchObject({ input: { portions: [{ grams: 250 }], finish: [] } })
    expect(parseMeal(rebaseMeal(mine, stored(soup('available', 2), 2)), TODAY)).toMatchObject({ input: { finish: [{ expectedVersion: 2 }] } })
  })
})
