/** Calendar dates are plain `YYYY-MM-DD` strings. They never pass through a time zone. */

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const DAY_MS = 86_400_000

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

function fromUtc(value: Date): string {
  return `${pad(value.getUTCFullYear(), 4)}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`
}

function toUtc(date: string): Date {
  return new Date(`${date}T00:00:00Z`)
}

export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false
  const parsed = toUtc(value)
  return !Number.isNaN(parsed.getTime()) && fromUtc(parsed) === value
}

export function isClockTime(value: unknown): value is string {
  return typeof value === 'string' && TIME_PATTERN.test(value)
}

/** The calendar day on the device that runs this code. */
export function localDate(now: Date): string {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function localTime(now: Date): string {
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`
}

/** The latest calendar day that has already started somewhere on Earth, UTC+14. */
export function latestDateOnEarth(now: Date): string {
  return fromUtc(new Date(now.getTime() + 14 * 3_600_000))
}

export function addDays(date: string, days: number): string {
  return fromUtc(new Date(toUtc(date).getTime() + days * DAY_MS))
}

/** The number of days in the period, both ends included. */
export function periodLength(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS) + 1
}

export function listDates(from: string, to: string): string[] {
  return Array.from({ length: Math.max(0, periodLength(from, to)) }, (_, index) => addDays(from, index))
}

export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`
}

const dayMonth = new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const dayMonthYear = new Intl.DateTimeFormat('uk-UA', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const weekday = new Intl.DateTimeFormat('uk-UA', { weekday: 'long', timeZone: 'UTC' })
const short = new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })

/** «12 травня», with the year when it differs from the year of `today`. */
export function formatDate(date: string, today: string | null): string {
  const format = today !== null && date.slice(0, 4) !== today.slice(0, 4) ? dayMonthYear : dayMonth
  return format.format(toUtc(date))
}

/** «сьогодні, 12 травня», «вчора, 11 травня» or «10 травня». */
export function formatRelativeDate(date: string, today: string | null): string {
  const text = formatDate(date, today)
  if (today === null) return text
  if (date === today) return `сьогодні, ${text}`
  if (date === addDays(today, -1)) return `вчора, ${text}`
  return text
}

export function formatWeekday(date: string): string {
  return weekday.format(toUtc(date))
}

export function formatShortDate(date: string): string {
  return short.format(toUtc(date))
}
