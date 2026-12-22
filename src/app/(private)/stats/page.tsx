import type { Metadata } from 'next'
import { findPreset } from '@/components/stats/period'
import { StatsView } from '@/components/stats/stats-view'
import { isCalendarDate, latestDateOnEarth } from '@/domain/dates'
import { periodProblem } from '@/domain/rules'
import { forPage } from '@/server/auth/guard'
import { readStats } from '@/server/queries/stats'

export const metadata: Metadata = { title: 'Статистика' }

export default async function StatsPage({ searchParams }: PageProps<'/stats'>) {
  const params = await searchParams
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4 pb-28">
      <h1 className="text-2xl font-bold">Статистика</h1>
      <StatsView {...await load(params)} preset={findPreset(params.preset)?.preset} />
    </div>
  )
}

/** A wrong period is shown as an error. The dates are never swapped or corrected silently. */
async function load({ from, to }: Awaited<PageProps<'/stats'>['searchParams']>) {
  if (from === undefined && to === undefined) return { problem: null }
  if (!isCalendarDate(from) || !isCalendarDate(to)) {
    const problem = 'Вкажіть початок і кінець періоду'
    return { from: isCalendarDate(from) ? from : '', to: isCalendarDate(to) ? to : '', problem }
  }
  const problem = periodProblem(from, to, latestDateOnEarth(new Date()))
  if (problem) return { from, to, problem }
  return { from, to, problem, days: await forPage(() => readStats(from, to)) }
}
