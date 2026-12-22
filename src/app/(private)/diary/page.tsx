import type { Metadata } from 'next'
import { DayHeader } from '@/components/diary/day-header'
import { OpenToday } from '@/components/diary/open-today'
import { isCalendarDate } from '@/domain/dates'
import { forPage } from '@/server/auth/guard'
import { readDay } from '@/server/queries/diary'

export const metadata: Metadata = { title: 'Щоденник' }

export default async function DiaryPage({ searchParams }: PageProps<'/diary'>) {
  const { date, today } = await searchParams
  if (!isCalendarDate(date)) return <OpenToday />
  const day = await forPage(() => readDay(date))
  return (
    <div className="flex flex-col gap-4 p-4 pb-28">
      <DayHeader date={day.date} followsToday={today === '1'} />
      <p className="py-10 text-center text-muted-foreground">За цей день ще немає записів</p>
    </div>
  )
}
