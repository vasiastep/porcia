import { cn } from 'cn'
import { formatKcal, formatTenths } from '@/domain/numbers'
import { NUTRIENT_NAMES } from '@/domain/text'
import { NUTRIENTS, type Nutrition } from '@/domain/types'

/** Four values in the common order. `precise` is for values per 100 g. A missing value is a dash. */
export function NutritionGrid({ value, precise = false }: { value: Nutrition | null; precise?: boolean }) {
  return (
    <dl className="grid grid-cols-4 gap-2 text-center">
      {NUTRIENTS.map((nutrient) => {
        const { name, unit } = NUTRIENT_NAMES[nutrient]
        const format = nutrient === 'kcal' && !precise ? formatKcal : formatTenths
        return (
          <div key={nutrient} className="min-w-0">
            <dt className="truncate text-xs text-muted-foreground">{name}</dt>
            <dd className={cn('text-lg font-semibold tabular-nums', nutrient === 'kcal' && 'text-primary')}>
              {value ? format(value[nutrient]) : '—'}
              {value && <span className="ml-0.5 text-xs font-normal text-muted-foreground">{unit}</span>}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/** «Б 1 · Ж 0,1 · В 6,5» */
export function macrosText({ proteinG, fatG, carbsG }: Nutrition): string {
  return `Б ${formatTenths(proteinG)} · Ж ${formatTenths(fatG)} · В ${formatTenths(carbsG)}`
}
