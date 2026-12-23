import type { Metadata } from 'next'
import Link from 'next/link'
import { PlusIcon } from 'lucide-react'
import { DayHeader } from '@/components/diary/day-header'
import { GoalProgress } from '@/components/diary/goal-progress'
import { MealCard } from '@/components/diary/meal-card'
import { OpenToday } from '@/components/diary/open-today'
import { RepeatPrevious } from '@/components/diary/repeat-previous'
import { NutritionGrid } from '@/components/nutrition-values'
import { Button } from '@/components/ui/button'
import { isCalendarDate } from '@/domain/dates'
import { forPage } from '@/server/auth/guard'
import { readDay } from '@/server/queries/diary'
import { readGoal } from '@/server/queries/goal'

export const metadata: Metadata = { title: 'Щоденник' }

export default async function DiaryPage({ searchParams }: PageProps<'/diary'>) {
  const { date, today } = await searchParams
  if (!isCalendarDate(date)) return <OpenToday />
  const [day, goal] = await forPage(() => Promise.all([readDay(date), readGoal()]))
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4 pb-44 md:pb-8">
      <DayHeader date={day.date} followsToday={today === '1'} />
      <section aria-label="Підсумок дня" className="relative flex flex-col gap-3 rounded-xl border bg-card p-4">
        {goal ? <GoalProgress eaten={day.total} goal={goal.perDay} /> : <NutritionGrid value={day.total} />}
        {/* The whole card opens the goal, like the card of a meal opens the meal. */}
        <Link href="/diary/goal" className="self-start text-sm font-medium text-primary after:absolute after:inset-0">
          {goal ? 'Змінити ціль' : 'Задати ціль на день'}
        </Link>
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
