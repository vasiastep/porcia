import { addDays, monthStart } from '@/domain/dates'

export type Period = { from: string; to: string }

/** Every preset ends today on the device. */
export const PRESETS = [
  { preset: '7d', label: '7 днів', from: (today: string) => addDays(today, -6) },
  { preset: 'month', label: 'Місяць', from: monthStart },
  { preset: '30d', label: '30 днів', from: (today: string) => addDays(today, -29) },
] as const

export type Preset = (typeof PRESETS)[number]['preset']

export const findPreset = (value: unknown) => PRESETS.find(({ preset }) => preset === value)

export function presetPeriod(preset: Preset, today: string): Period {
  return { from: findPreset(preset)!.from(today), to: today }
}

export function statsHref({ from, to }: Period, preset?: Preset): string {
  return `/stats?from=${from}&to=${to}${preset ? `&preset=${preset}` : ''}`
}
