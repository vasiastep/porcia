const DECIMAL = /^\d+(?:[.,]\d+)?$/

/** Accepts a comma or a point. Everything else, including an empty field, gives `null`. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim()
  if (!DECIMAL.test(trimmed)) return null
  const value = Number(trimmed.replace(',', '.'))
  return Number.isFinite(value) ? value : null
}

/** The text of an input for a stored number, with all its digits. */
export function toDecimalInput(value: number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const text = String(value)
  if (!text.includes('e')) return text.replace('.', ',')
  return value.toLocaleString('uk-UA', { useGrouping: false, maximumFractionDigits: 20 })
}

/** Removes the noise of binary fractions, such as 0.30000000000000004, from a computed weight. */
export function tidyGrams(value: number): number {
  return Number(value.toFixed(6))
}

const whole = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 })
const tenths = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 1 })

/** Energy of a portion, a meal, a day or a whole dish. */
export const formatKcal = (value: number) => whole.format(value)
/** Values per 100 g, macronutrients and weights. */
export const formatTenths = (value: number) => tenths.format(value)
