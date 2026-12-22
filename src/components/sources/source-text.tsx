'use client'

import { useHydrated, useToday } from '@/components/layout/device-clock'
import type { DishOption, SourceOption } from '@/domain/contract'
import { formatRelativeDate, localTime } from '@/domain/dates'
import { formatTenths } from '@/domain/numbers'

/** «сьогодні, 12 травня · 1 450 г · 34 ккал на 100 г» */
export function SourceText({ source, showCreated = false }: { source: SourceOption; showCreated?: boolean }) {
  const today = useToday()
  const parts: React.ReactNode[] = []
  if (source.kind === 'dish') {
    parts.push(formatRelativeDate(source.preparedOn, today))
    if (showCreated) parts.push(<CreatedAt key="created" dish={source} />)
    parts.push(source.cookedWeightG === null ? 'готується' : `${formatTenths(source.cookedWeightG)} г`)
    if (source.status === 'finished') parts.push('закінчилася')
  }
  if (source.per100) parts.push(`${formatTenths(source.per100.kcal)} ккал на 100 г`)
  if (source.lastGrams !== null) parts.push(`минулого разу ${formatTenths(source.lastGrams)} г`)
  return (
    <span className="block text-sm text-muted-foreground">
      {parts.map((part, index) => (
        <span key={index}>
          {index > 0 && ' · '}
          {part}
        </span>
      ))}
    </span>
  )
}

/** The time zone belongs to the device, so the time appears after hydration. */
export function CreatedAt({ dish }: { dish: Pick<DishOption, 'createdAt'> }) {
  const hydrated = useHydrated()
  return <>{hydrated ? `створено о ${localTime(new Date(dish.createdAt))}` : 'створено'}</>
}
