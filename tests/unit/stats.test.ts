import { describe, expect, it } from 'vitest'
import { findPreset, presetPeriod, statsHref } from '@/components/stats/period'
import { axisMarks, hasLabel } from '@/components/stats/scale'

describe('statistics page', () => {
  it('presets include today and the month starts on its first day', () => {
    expect(presetPeriod('7d', '2026-03-03')).toEqual({ from: '2026-02-25', to: '2026-03-03' })
    expect(presetPeriod('month', '2026-03-03')).toEqual({ from: '2026-03-01', to: '2026-03-03' })
    expect(presetPeriod('30d', '2026-03-30')).toEqual({ from: '2026-03-01', to: '2026-03-30' })
    expect(findPreset('year')).toBeUndefined()
    expect(statsHref({ from: '2026-03-01', to: '2026-03-03' }, 'month')).toBe('/stats?from=2026-03-01&to=2026-03-03&preset=month')
  })

  it('the axis starts at zero, has round marks and covers the highest day', () => {
    expect(axisMarks(1850)).toEqual([0, 1000, 2000])
    expect(axisMarks(300)).toEqual([0, 100, 200, 300])
    expect(axisMarks(0)).toEqual([0, 1])
    for (const highest of [0.03, 0.7, 7, 41, 99.9, 119, 2501, 12345]) {
      const marks = axisMarks(highest)
      expect(marks.at(-1)).toBeGreaterThanOrEqual(highest - 1e-9)
      expect(marks.length).toBeLessThanOrEqual(5)
    }
  })

  it('a week has seven labels, a longer period at most five, and the last day always has one', () => {
    for (const total of [1, 7, 30, 31, 366]) {
      const labels = Array.from({ length: total }, (_, index) => hasLabel(index, total))
      expect(labels.at(-1)).toBe(true)
      expect(labels.filter(Boolean).length).toBeLessThanOrEqual(total <= 7 ? 7 : 5)
    }
  })
})
