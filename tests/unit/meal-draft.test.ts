import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { changeDate, copiedMealDraft, mealDraft, newMealDraft, parseMeal, rebaseMeal } from '@/components/diary/meal-draft'
import { applyChangedSources, changeLine, isRefreshable, refreshLine, type SourceLine } from '@/components/sources/source-line'
import type { MealCopyView, MealView, ProductOption } from '@/domain/contract'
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
    const removedElsewhere = rebaseMeal(mine, meal({ version: 2, lines: [added] }))
    expect(removedElsewhere.lines.map(({ name }) => name)).toEqual(['Торт'])
  })
})
