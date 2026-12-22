'use client'

import { useState } from 'react'
import Link from 'next/link'
import { cn } from 'cn'
import { diaryHref } from '@/components/diary/links'
import { formatRelativeDate, formatShortDate } from '@/domain/dates'
import { formatKcal, formatTenths } from '@/domain/numbers'
import type { DayNutrition } from '@/domain/nutrition'
import { NUTRIENT_NAMES } from '@/domain/text'
import type { Nutrient } from '@/domain/types'
import { axisMarks, hasLabel } from './scale'

type Props = { days: DayNutrition[]; nutrient: Nutrient; average: number | null; today: string }

/** The table below has the same values and links, so the drawing is hidden from screen readers. */
export function DayChart({ days, nutrient, average, today }: Props) {
  const [pointed, setPointed] = useState<DayNutrition | null>(null)
  const { unit } = NUTRIENT_NAMES[nutrient]
  const format = nutrient === 'kcal' ? formatKcal : formatTenths
  const marks = axisMarks(Math.max(0, ...days.map(({ total }) => total?.[nutrient] ?? 0)))
  const top = marks[marks.length - 1]!
  const share = (value: number) => `${(value / top) * 100}%`

  return (
    <div aria-hidden="true" data-testid="day-chart" className="select-none">
      <p className="mb-3 flex h-5 items-center gap-2 text-sm text-muted-foreground">
        {pointed ? (
          <>
            <strong className="text-foreground">
              {pointed.total ? `${format(pointed.total[nutrient])} ${unit}` : 'Немає записів'}
            </strong>
            {formatRelativeDate(pointed.date, today)}
          </>
        ) : (
          average !== null && (
            <>
              <span className="w-6 border-t-[1.5px] border-dashed border-muted-foreground" />
              Середнє {format(average)} {unit}
            </>
          )
        )}
      </p>
      <div className="flex gap-2 text-xs text-muted-foreground tabular-nums">
        <div className="grid">
          {/* The widest label sets the width of the axis. */}
          {marks.map((mark) => (
            <span key={mark} className="invisible col-start-1 row-start-1 h-0">
              {formatTenths(mark)}
            </span>
          ))}
          <div className="relative col-start-1 row-start-1 h-44">
            {marks.map((mark) => (
              <span key={mark} className="absolute right-0 translate-y-1/2" style={{ bottom: share(mark) }}>
                {formatTenths(mark)}
              </span>
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1 pr-2">
          <div className="relative h-44">
            {marks.map((mark) => (
              <span key={mark} className="absolute inset-x-0 border-t" style={{ bottom: share(mark) }} />
            ))}
            <div className="absolute inset-0 flex" onPointerLeave={() => setPointed(null)}>
              {days.map((day) => (
                <Link
                  key={day.date}
                  href={diaryHref(day.date, today)}
                  prefetch={false}
                  tabIndex={-1}
                  data-day={day.date}
                  onPointerEnter={() => setPointed(day)}
                  className="group flex h-full min-w-0 flex-1 items-end justify-center"
                >
                  {day.total && (
                    <span
                      className={cn(
                        'min-h-0.5 max-w-6 rounded-t-[4px] bg-chart-1 group-hover:opacity-75',
                        days.length > 60 ? 'w-full' : 'w-[calc(100%-2px)]',
                        days.length > 45 && 'rounded-t-none',
                      )}
                      style={{ height: share(day.total[nutrient]) }}
                    />
                  )}
                </Link>
              ))}
            </div>
            {average !== null && (
              <span
                className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-muted-foreground"
                style={{ bottom: share(average) }}
              />
            )}
          </div>
          <div className="relative mt-1.5 h-4">
            {days.map(({ date }, index) =>
              hasLabel(index, days.length) ? (
                <span
                  key={date}
                  className="absolute -translate-x-1/2"
                  style={{ left: `${((index + 0.5) / days.length) * 100}%` }}
                >
                  {formatShortDate(date)}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
