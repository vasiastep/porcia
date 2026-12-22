import { cn } from 'cn'
import { formatKcal, formatTenths } from '@/domain/numbers'
import { NUTRIENT_NAMES } from '@/domain/text'
import { NUTRIENTS, type Nutrition } from '@/domain/types'

/** Four values in the common order. `precise` is for values per 100 g. A missing value is a dash. */
export function NutritionGrid({ value, precise = false }: { value: Nutrition | null; precise?: boolean }) {
  return (
    <dl className="grid grid-cols-[repeat(4,auto)] gap-x-1 text-center min-[360px]:grid-cols-4 min-[360px]:gap-x-2">
      {NUTRIENTS.map((nutrient) => {
        const { name, unit } = NUTRIENT_NAMES[nutrient]
        const format = nutrient === 'kcal' && !precise ? formatKcal : formatTenths
        return (
          <div key={nutrient} className="min-w-0">
            <dt className="text-xs whitespace-nowrap text-muted-foreground max-[359px]:text-[11px]">{name}</dt>
            <dd className={cn('text-lg font-semibold whitespace-nowrap tabular-nums max-[359px]:text-base', nutrient === 'kcal' && 'text-primary')}>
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
