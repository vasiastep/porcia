'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Loading from '@/app/(private)/loading'
import { diaryHref } from '@/components/diary/links'
import { useToday } from '@/components/layout/device-clock'
import { formatDate, formatRelativeDate } from '@/domain/dates'
import { formatKcal, formatTenths } from '@/domain/numbers'
import { summarizePeriod, type DayNutrition } from '@/domain/nutrition'
import { periodProblem } from '@/domain/rules'
import { NUTRIENT_NAMES, plural } from '@/domain/text'
import { NUTRIENTS, type Nutrient } from '@/domain/types'
import { DayChart } from './day-chart'
import { PeriodPicker } from './period-picker'
import { presetPeriod, statsHref, type Period, type Preset } from './period'

type Props = Partial<Period> & { preset?: Preset; days?: DayNutrition[]; problem: string | null }

/** Only the browser knows which day is today, so presets, limits and the average are worked out here. */
export function StatsView({ from, to, preset, days, problem }: Props) {
  const router = useRouter()
  const today = useToday()
  const wanted: Preset | undefined = preset ?? (from === undefined && to === undefined ? '7d' : undefined)
  const current = today && wanted ? presetPeriod(wanted, today) : null
  // The first visit, or a preset that was opened before midnight.
  const outdated = current !== null && (current.from !== from || current.to !== to)
  const target = outdated && wanted ? statsHref(current, wanted) : null

  useEffect(() => {
    if (target) router.replace(target)
  }, [router, target])

  if (!today || target) return <Loading />
  const found = problem ?? (days && to ? periodProblem(from ?? to, to, today) : null)
  return (
    <>
      <PeriodPicker key={`${from} ${to}`} from={from ?? ''} to={to ?? ''} preset={preset} today={today} problem={found} />
      {!found && days && <Results days={days} today={today} />}
    </>
  )
}

function Results({ days, today }: { days: DayNutrition[]; today: string }) {
  const [nutrient, setNutrient] = useState<Nutrient>('kcal')
  const { sum, average, averagedDays, recordedDays, totalDays } = summarizePeriod(days, today)
  const first = days[0]!.date
  const last = days[days.length - 1]!.date
  const heading = first === last ? formatDate(first, today) : `${formatDate(first, today)} – ${formatDate(last, today)}`
  if (recordedDays === 0) {
    return (
      <div className="py-10 text-center">
        <h2 className="font-semibold">{heading}</h2>
        <p className="mt-1 text-muted-foreground">За цей період немає записів</p>
      </div>
    )
  }
  const format = (key: Nutrient, value: number) => (key === 'kcal' ? formatKcal(value) : formatTenths(value))
  return (
    <>
      <section aria-labelledby="period" className="rounded-xl border bg-card p-4">
        <h2 id="period" className="font-semibold">
          {heading}
        </h2>
        <table className="mt-3 w-full text-right tabular-nums">
          <thead className="align-bottom text-xs text-muted-foreground">
            <tr>
              <td />
              <th scope="col" className="max-w-36 pb-1 pl-2 font-normal">
                Середнє за дні із записами, без сьогодні
              </th>
              <th scope="col" className="pb-1 pl-2 font-normal">
                Сума
              </th>
            </tr>
          </thead>
          <tbody>
            {NUTRIENTS.map((key) => (
              <tr key={key} className="border-t">
                <th scope="row" className="py-2 text-left font-normal">
                  {NUTRIENT_NAMES[key].name}, {NUTRIENT_NAMES[key].unit}
                </th>
                <td className="py-2 pl-2 text-lg font-semibold">{average ? format(key, average[key]) : '—'}</td>
                <td className="py-2 pl-2">{format(key, sum[key])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-sm text-muted-foreground">
          Записи є за {recordedDays} з {plural(totalDays, 'дня', 'днів', 'днів')}. У середньому враховано{' '}
          {plural(averagedDays, 'день', 'дні', 'днів')}.
        </p>
      </section>
      <section aria-labelledby="by-day" className="flex flex-col gap-4 rounded-xl border bg-card p-4">
        <h2 id="by-day" className="font-semibold">
          {NUTRIENT_NAMES[nutrient].name} за днями, {NUTRIENT_NAMES[nutrient].unit}
        </h2>
        <div role="group" aria-label="Показник" className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1">
          {NUTRIENTS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={nutrient === key}
              onClick={() => setNutrient(key)}
              className="h-11 min-w-0 rounded-md text-sm aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:shadow-sm max-[340px]:text-xs"
            >
              {NUTRIENT_NAMES[key].name}
            </button>
          ))}
        </div>
        <DayChart days={days} nutrient={nutrient} average={average?.[nutrient] ?? null} today={today} />
      </section>
      <section aria-labelledby="table" className="rounded-xl border bg-card">
        <h2 id="table" className="px-4 pt-4 font-semibold">
          Усі показники
        </h2>
        <table aria-labelledby="table" className="w-full text-right text-sm tabular-nums">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-2 pl-4 text-left font-normal">
                День
              </th>
              {NUTRIENTS.map((key) => (
                <th key={key} scope="col" className="py-2 pl-1 font-normal last:pr-4">
                  <abbr title={`${NUTRIENT_NAMES[key].name}, ${NUTRIENT_NAMES[key].unit}`} className="no-underline">
                    {key === 'kcal' ? 'ккал' : `${NUTRIENT_NAMES[key].short}, г`}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.toReversed().map(({ date, total }) => (
              <tr key={date} className="border-t">
                <th scope="row" className="pl-4 text-left font-normal">
                  <Link href={diaryHref(date, today)} prefetch={false} className="flex min-h-11 items-center underline-offset-4 hover:underline">
                    {formatRelativeDate(date, today)}
                  </Link>
                </th>
                {total ? (
                  NUTRIENTS.map((key) => (
                    <td key={key} className="pl-1 last:pr-4">
                      {format(key, total[key])}
                    </td>
                  ))
                ) : (
                  <td colSpan={4} className="pr-4 text-muted-foreground">
                    немає записів
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}
