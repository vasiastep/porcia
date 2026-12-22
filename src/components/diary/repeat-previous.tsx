'use client'

import { useState } from 'react'
import Link from 'next/link'
import { HistoryIcon } from 'lucide-react'
import { FullScreenPanel } from '@/components/forms/full-screen-panel'
import { useToday } from '@/components/layout/device-clock'
import { Button } from '@/components/ui/button'
import type { DayView } from '@/domain/contract'
import { formatRelativeDate } from '@/domain/dates'
import { MealSummary } from './meal-card'

/** Opens a copy of one meal of the previous day on the day of the page. */
export function RepeatPrevious({ date, previous }: Pick<DayView, 'date' | 'previous'>) {
  const today = useToday()
  const [open, setOpen] = useState(false)
  if (previous.meals.length === 0) return null
  const label = date === today ? 'Повторити вчорашнє' : 'Повторити з попереднього дня'
  return (
    <>
      <Button variant="outline" size="lg" onClick={() => setOpen(true)}>
        <HistoryIcon /> {label}
      </Button>
      <FullScreenPanel title={label} open={open} onOpenChange={setOpen}>
        <p className="mb-3 text-muted-foreground">Записи за {formatRelativeDate(previous.date, today)}. Виберіть, що скопіювати.</p>
        <ul aria-label="Прийоми попереднього дня" className="flex flex-col gap-3">
          {previous.meals.map((meal) => (
            <li key={meal.id}>
              <Link href={`/diary/new?copy=${meal.id}&date=${date}`} className="block rounded-xl border bg-card p-4">
                <MealSummary meal={meal} />
              </Link>
            </li>
          ))}
        </ul>
      </FullScreenPanel>
    </>
  )
}
