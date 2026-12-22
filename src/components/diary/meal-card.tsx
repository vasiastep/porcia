import Link from 'next/link'
import { macrosText } from '@/components/nutrition-values'
import type { DayMeal } from '@/domain/contract'
import { formatKcal, formatTenths } from '@/domain/numbers'
import { MEAL_TYPE_NAMES } from '@/domain/text'

export function MealCard({ meal }: { meal: DayMeal }) {
  return (
    <Link href={`/diary/${meal.id}`} className="block rounded-xl border bg-card p-4">
      <MealSummary meal={meal} />
    </Link>
  )
}

export function MealSummary({ meal }: { meal: DayMeal }) {
  return (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">
          {MEAL_TYPE_NAMES[meal.mealType]} <span className="font-normal text-muted-foreground">{meal.eatenAt}</span>
        </span>
        <span className="font-semibold whitespace-nowrap tabular-nums">{formatKcal(meal.total.kcal)} ккал</span>
      </span>
      <span className="mt-1 block text-sm text-muted-foreground">{macrosText(meal.total)}</span>
      <span className="mt-2 flex flex-col gap-1">
        {meal.portions.map(({ lineId, name, grams }) => (
          <span key={lineId} className="flex justify-between gap-3">
            <span className="min-w-0 wrap-anywhere">{name}</span>
            <span className="whitespace-nowrap text-muted-foreground">{grams === null ? 'разова' : `${formatTenths(grams)} г`}</span>
          </span>
        ))}
      </span>
    </>
  )
}
