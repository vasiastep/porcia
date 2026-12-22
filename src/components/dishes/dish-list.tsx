import Link from 'next/link'
import { SourceText } from '@/components/sources/source-text'
import { Button } from '@/components/ui/button'
import type { DishOption } from '@/domain/contract'
import { dishKey, repeatedDishes } from '@/domain/rules'

export function DishList({ label, dishes }: { label: string; dishes: DishOption[] }) {
  const repeated = repeatedDishes(dishes)
  return (
    <ul aria-label={label} className="divide-y overflow-hidden rounded-xl border bg-card">
      {dishes.map((dish) => (
        <li key={dish.id} className="relative flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <Link href={`/dishes/${dish.id}`} className="font-medium wrap-anywhere after:absolute after:inset-0">
              {dish.name}
            </Link>
            <SourceText source={dish} showCreated={repeated.has(dishKey(dish))} />
          </div>
          {dish.status === 'cooking' && (
            <Button asChild variant="secondary" className="relative">
              <Link href={`/dishes/${dish.id}?edit=weight`}>Внести готову вагу</Link>
            </Button>
          )}
        </li>
      ))}
    </ul>
  )
}
