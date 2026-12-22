import { latestDateOnEarth, periodLength } from './dates'
import { sameNutrition } from './nutrition'
import type { Nutrition } from './types'

const APOSTROPHES = /['’ʼ`‘]/g

/** Stored text keeps its case. Only invisible differences are removed. */
export function normalizeName(name: string): string {
  return name.normalize('NFC').replace(/\s+/g, ' ').trim()
}

/** A literal pattern for a search that ignores case and the kind of the apostrophe. */
export function searchPattern(query: string): string {
  return normalizeName(query)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(APOSTROPHES, '[\'’ʼ`‘]')
}

export const FUTURE_DATE = 'Дата не може бути пізнішою за сьогодні'

/** The server does not know the time zone of the device, so it rejects only a day that exists nowhere yet. */
export function isImpossibleDate(date: string, now: Date): boolean {
  return date > latestDateOnEarth(now)
}

/** For today it is the current time. For a past day the owner enters it. */
export function defaultMealTime(date: string, today: string, currentTime: string): string {
  return date === today ? currentTime : ''
}

/** The last recorded weight is only a hint. It is dropped when it no longer fits into the dish. */
export function suggestedGrams(lastGrams: number | null, cookedWeightG: number | null): number | null {
  if (lastGrams === null) return null
  return cookedWeightG !== null && lastGrams > cookedWeightG ? null : lastGrams
}

/** A stored line can be refreshed when the values of its source differ. Versions are not compared. */
export function canRefresh(stored: Nutrition, current: Nutrition | null | undefined): current is Nutrition {
  return !!current && !sameNutrition(stored, current)
}

export const MAX_PERIOD_DAYS = 366

export function periodProblem(from: string, to: string, latest: string): string | null {
  if (from > to) return 'Початок періоду пізніший за кінець'
  if (to > latest) return 'Період має закінчуватися не пізніше за сьогодні'
  if (periodLength(from, to) > MAX_PERIOD_DAYS) return `Період може тривати до ${MAX_PERIOD_DAYS} днів`
  return null
}

/** Dishes with the same name and date need the creation time to be told apart. */
export function repeatedDishes(dishes: ReadonlyArray<{ name: string; preparedOn: string }>): Set<string> {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const dish of dishes) {
    const key = dishKey(dish)
    if (seen.has(key)) repeated.add(key)
    seen.add(key)
  }
  return repeated
}

export const dishKey = ({ name, preparedOn }: { name: string; preparedOn: string }) =>
  `${preparedOn} ${name.toLocaleLowerCase('uk')}`
