'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToday } from '@/components/layout/device-clock'
import { addDays, formatRelativeDate, formatWeekday } from '@/domain/dates'
import { diaryHref } from './links'

export function DayHeader({ date, followsToday }: { date: string; followsToday: boolean }) {
  const router = useRouter()
  const today = useToday()

  useEffect(() => {
    if (!today) return
    const passedMidnight = followsToday && date !== today
    if (passedMidnight || date > today) router.replace(diaryHref(today, today))
  }, [router, today, date, followsToday])

  const next = addDays(date, 1)
  const label = formatRelativeDate(date, today)
  return (
    <div className="flex items-center justify-between gap-2">
      <Button asChild variant="outline" size="icon">
        <Link href={diaryHref(addDays(date, -1), today)} aria-label="Попередній день">
          <ChevronLeftIcon />
        </Link>
      </Button>
      <h1 className="text-center text-lg leading-tight font-semibold">
        {label.charAt(0).toUpperCase() + label.slice(1)}
        <span className="block text-sm font-normal text-muted-foreground">{formatWeekday(date)}</span>
      </h1>
      {today !== null && date < today ? (
        <Button asChild variant="outline" size="icon">
          <Link href={diaryHref(next, today)} aria-label="Наступний день">
            <ChevronRightIcon />
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="icon" aria-label="Наступний день" disabled>
          <ChevronRightIcon />
        </Button>
      )}
    </div>
  )
}
