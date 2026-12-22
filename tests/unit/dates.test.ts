import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { newMealDraft } from '@/components/diary/meal-draft'
import { addDays, formatRelativeDate, isCalendarDate, latestDateOnEarth, listDates, localDate, monthStart, periodLength } from '@/domain/dates'
import { isImpossibleDate, periodProblem } from '@/domain/rules'

const zone = process.env.TZ
beforeEach(() => {
  process.env.TZ = 'Europe/Kyiv'
})
afterEach(() => {
  process.env.TZ = zone
})

describe('calendar', () => {
  it('U08 periods include both ends, cross months and leap days, and reject wrong ones', () => {
    expect(listDates('2026-05-12', '2026-05-12')).toEqual(['2026-05-12'])
    expect(listDates('2026-04-29', '2026-05-02')).toEqual(['2026-04-29', '2026-04-30', '2026-05-01', '2026-05-02'])
    expect(listDates('2028-02-28', '2028-03-01')).toEqual(['2028-02-28', '2028-02-29', '2028-03-01'])
    expect(monthStart('2028-02-29')).toBe('2028-02-01')
    for (const date of ['2026-02-29', '2026-04-31', '2026-13-01', '2026-5-1', '', 'сьогодні', null]) {
      expect(isCalendarDate(date), String(date)).toBe(false)
    }
    expect(isCalendarDate('2028-02-29')).toBe(true)

    const latest = '2028-12-31'
    expect(periodProblem('2026-05-12', '2026-05-12', latest)).toBeNull()
    expect(periodProblem('2026-05-13', '2026-05-12', latest)).toContain('пізніший за кінець')
    expect(periodProblem('2028-12-31', '2029-01-01', latest)).toContain('не пізніше за сьогодні')
    expect(periodLength('2028-01-01', '2028-12-31')).toBe(366)
    expect(periodProblem('2028-01-01', '2028-12-31', latest)).toBeNull()
    expect(periodProblem('2027-12-31', '2028-12-31', latest)).toContain('366')
  })

  it('days are added by the calendar when the clocks change', () => {
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26')
    expect(periodLength('2026-03-28', '2026-03-30')).toBe(3)
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  })

  it('U09 after local midnight a new form has the local date, not the UTC one', () => {
    const now = new Date('2026-05-11T21:30:00Z')
    expect(now.toISOString().slice(0, 10)).toBe('2026-05-11')
    expect(localDate(now)).toBe('2026-05-12')
    expect(newMealDraft(null, now)).toMatchObject({ eatenOn: '2026-05-12', eatenAt: '00:30' })
  })

  it('the server rejects only a day that has not started anywhere', () => {
    const now = new Date('2026-05-11T09:59:00Z')
    expect(latestDateOnEarth(now)).toBe('2026-05-11')
    expect(latestDateOnEarth(new Date('2026-05-11T10:00:00Z'))).toBe('2026-05-12')
    expect(isImpossibleDate('2026-05-12', now)).toBe(true)
    expect(isImpossibleDate('2026-05-11', now)).toBe(false)
  })

  it('names of days are Ukrainian', () => {
    expect(formatRelativeDate('2026-05-12', '2026-05-12')).toBe('сьогодні, 12 травня')
    expect(formatRelativeDate('2026-05-11', '2026-05-12')).toBe('вчора, 11 травня')
    expect(formatRelativeDate('2025-05-10', '2026-05-12')).toContain('2025')
  })
})
