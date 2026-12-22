'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useToday } from '@/components/layout/device-clock'
import type { DishView } from '@/domain/contract'
import { formatRelativeDate } from '@/domain/dates'
import { formatKcal, formatTenths } from '@/domain/numbers'
import { dishNutrition, forGrams } from '@/domain/nutrition'
import { DishNutrition } from './dish-nutrition'
import { DishStatusBadge } from './dish-status'

export function DishCard({ dish }: { dish: DishView }) {
  const today = useToday()
  const { id, status, preparedOn, cookedWeightG, ingredients } = dish
  const { total, per100, ingredientsWeightG } = dishNutrition(ingredients, cookedWeightG)
  return (
    <div className="flex flex-col gap-4 pb-8">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <DishStatusBadge status={status} />
        <span className="text-muted-foreground">приготовано {formatRelativeDate(preparedOn, today)}</span>
      </p>
      <div className="flex flex-col gap-2">
        {status === 'cooking' && (
          <Button asChild size="lg">
            <Link href={`/dishes/${id}?edit=weight`}>Внести готову вагу</Link>
          </Button>
        )}
        {status === 'available' && (
          <Button asChild size="lg">
            <Link href={`/diary/new?dish=${id}`}>Додати до прийому їжі</Link>
          </Button>
        )}
      </div>
      <section aria-label="Поживність страви" className="rounded-xl border bg-card p-4">
        <DishNutrition total={total} per100={per100} initial={per100 ? 'per100' : 'total'} />
      </section>
      <section aria-label="Склад" className="rounded-xl border bg-card p-4">
        <h2 className="mb-2 font-semibold">Склад</h2>
        <ul className="divide-y">
          {ingredients.map(({ lineId, name, grams, per100: values }) => (
            <li key={lineId} className="flex justify-between gap-3 py-2">
              <span className="min-w-0 wrap-anywhere">{name}</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {formatTenths(grams)} г
                <span className="block text-sm text-muted-foreground">{formatKcal(forGrams(values, grams).kcal)} ккал</span>
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 flex flex-col gap-1 border-t pt-3">
          <div className="flex justify-between gap-3">
            <dt>Інгредієнти разом</dt>
            <dd className="tabular-nums">{formatTenths(ingredientsWeightG)} г</dd>
          </div>
          <div className="flex justify-between gap-3 font-semibold">
            <dt>Готова вага</dt>
            <dd className="tabular-nums">{cookedWeightG === null ? 'ще не зважено' : `${formatTenths(cookedWeightG)} г`}</dd>
          </div>
        </dl>
      </section>
      <Button asChild variant="outline">
        <Link href={`/dishes/${id}?edit=1`}>Редагувати</Link>
      </Button>
    </div>
  )
}
