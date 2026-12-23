import { cn } from 'cn'
import { formatKcal, formatTenths } from '@/domain/numbers'
import { leftToGoal } from '@/domain/nutrition'
import { NUTRIENT_NAMES } from '@/domain/text'
import { NUTRIENTS, type Nutrient, type Nutrition } from '@/domain/types'

const formatFor = (nutrient: Nutrient) => (nutrient === 'kcal' ? formatKcal : formatTenths)

/** The difference in words. It counts as zero when it would be shown as zero. */
export function goalGap(nutrient: Nutrient, left: number): { words: string; amount: string | null; over: boolean } {
  const format = formatFor(nutrient)
  const amount = format(Math.abs(left))
  if (amount === format(0)) return { words: 'ціль досягнуто', amount: null, over: false }
  const over = left < 0
  return { words: over ? 'понад ціль на' : 'залишилося', amount: `${amount} ${NUTRIENT_NAMES[nutrient].unit}`, over }
}

/** The total of a day next to the goal. The words say what the bars show, so the bars are only a drawing. */
export function GoalProgress({ eaten, goal }: { eaten: Nutrition; goal: Nutrition }) {
  const left = leftToGoal(goal, eaten)
  return (
    <ul className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
      {NUTRIENTS.map((nutrient) => {
        const { name, unit } = NUTRIENT_NAMES[nutrient]
        const { words, amount, over } = goalGap(nutrient, left[nutrient])
        const format = formatFor(nutrient)
        const share = Math.min(eaten[nutrient] / goal[nutrient], 1)
        return (
          <li key={nutrient} className="col-span-2 grid grid-cols-subgrid items-center gap-y-1">
            <span className="col-span-2 flex items-baseline justify-between gap-3">
              <span>{name}</span>
              <span className="text-right text-sm text-muted-foreground">
                {words}{' '}
                {amount && (
                  <strong className="text-base font-semibold whitespace-nowrap text-foreground tabular-nums">{amount}</strong>
                )}
              </span>
            </span>
            <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-secondary">
              <span className={cn('block h-full rounded-full', over ? 'bg-chart-3' : 'bg-chart-1')} style={{ width: `${share * 100}%` }} />
            </span>
            <span className="text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {format(eaten[nutrient])} з {format(goal[nutrient])} {unit}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
