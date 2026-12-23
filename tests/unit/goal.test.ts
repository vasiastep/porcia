import { describe, expect, it } from 'vitest'
import { goalDifferences, goalDraft, parseGoal } from '@/components/diary/goal-draft'
import { goalGap } from '@/components/diary/goal-progress'
import { leftToGoal } from '@/domain/nutrition'
import { NUTRIENTS, type Nutrition } from '@/domain/types'
import { GOAL } from '../support/samples'

/** The words of the day card, one item for each nutrient. */
function progress(eaten: Nutrition, goal: Nutrition = GOAL): string[] {
  const left = leftToGoal(goal, eaten)
  return NUTRIENTS.map((nutrient) => {
    const { words, amount } = goalGap(nutrient, left[nutrient])
    return amount ? `${words} ${amount}` : words
  })
}

describe('progress of a day', () => {
  it('U14 names what is left, what is over the goal and what is reached', () => {
    expect(progress({ kcal: 1250, proteinG: 125.5, fatG: 69.96, carbsG: 0 })).toEqual([
      'залишилося 750 ккал',
      'понад ціль на 5,5 г',
      'ціль досягнуто',
      'залишилося 220 г',
    ])
  })

  it('a difference that would be shown as zero is a reached goal, a bigger one is not', () => {
    // 0.1 + 0.2 is a little more than 0.3.
    const goal = { kcal: 100, proteinG: 0.3, fatG: 1, carbsG: 1 }
    expect(progress({ kcal: 100.4, proteinG: 0.1 + 0.2, fatG: 0.94, carbsG: 1.06 }, goal)).toEqual([
      'ціль досягнуто',
      'ціль досягнуто',
      'залишилося 0,1 г',
      'понад ціль на 0,1 г',
    ])
  })
})

describe('form of the goal', () => {
  it('U15 an empty field, zero, a negative number and text are rejected, more than 100 g is not', () => {
    const typed = (fatG: string) =>
      parseGoal({ version: null, perDay: { kcal: '2000', proteinG: '120,5', fatG, carbsG: '220' } })
    for (const text of ['', '0', '-5', 'сто']) {
      const result = typed(text)
      expect(result.ok ? null : result.fields, text).toEqual({ 'perDay.fatG': expect.stringMatching(/^Введіть число, більше за\s0$/) })
    }
    expect(typed('70')).toEqual({ ok: true, input: { perDay: { ...GOAL, proteinG: 120.5 } } })

    const empty = parseGoal(goalDraft(null))
    expect(empty.ok ? [] : Object.keys(empty.fields)).toEqual(NUTRIENTS.map((nutrient) => `perDay.${nutrient}`))
  })

  it('a stored goal is edited by its version, and the comparison shows only what differs', () => {
    const stored = { version: 3, perDay: { ...GOAL, fatG: 66.6 } }
    const draft = goalDraft(stored)
    expect(draft.perDay.fatG).toBe('66,6')
    expect(parseGoal(draft)).toEqual({ ok: true, input: { expectedVersion: 3, perDay: stored.perDay } })
    expect(goalDifferences(draft, stored)).toEqual([])
    const changed = { ...draft, perDay: { ...draft.perDay, kcal: '1800', carbsG: '' } }
    expect(goalDifferences(changed, stored)).toEqual([
      { label: 'Калорії', saved: '2000', mine: '1800' },
      { label: 'Вуглеводи', saved: '220', mine: '—' },
    ])
  })
})
