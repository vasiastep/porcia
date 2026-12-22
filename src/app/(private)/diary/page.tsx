import type { Metadata } from 'next'
import Link from 'next/link'
import { PlusIcon } from 'lucide-react'
import { DayHeader } from '@/components/diary/day-header'
import { MealCard } from '@/components/diary/meal-card'
import { OpenToday } from '@/components/diary/open-today'
import { RepeatPrevious } from '@/components/diary/repeat-previous'
import { NutritionGrid } from '@/components/nutrition-values'
import { Button } from '@/components/ui/button'
import { isCalendarDate } from '@/domain/dates'
import { forPage } from '@/server/auth/guard'
import { readDay } from '@/server/queries/diary'

export const metadata: Metadata = { title: 'Щоденник' }

export default async function DiaryPage({ searchParams }: PageProps<'/diary'>) {
  const { date, today } = await searchParams
  if (!isCalendarDate(date)) return <OpenToday />
  const day = await forPage(() => readDay(date))
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4 pb-44 md:pb-8">
      <DayHeader date={day.date} followsToday={today === '1'} />
      <section aria-label="Підсумок дня" className="rounded-xl border bg-card p-4">
        <NutritionGrid value={day.total} />
      </section>
      {day.meals.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">За цей день ще немає записів</p>
      ) : (
        <ul aria-label="Прийоми їжі" className="flex flex-col gap-3">
          {day.meals.map((meal) => (
            <li key={meal.id}>
              <MealCard meal={meal} />
            </li>
          ))}
        </ul>
      )}
      <RepeatPrevious date={day.date} previous={day.previous} />
      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] z-20 px-4 pb-2 md:static md:p-0">
        <Button asChild size="lg" className="w-full shadow-lg md:shadow-none">
          <Link href={`/diary/new?date=${day.date}`}>
            <PlusIcon /> Додати прийом їжі
          </Link>
        </Button>
      </div>
    </div>
  )
}
