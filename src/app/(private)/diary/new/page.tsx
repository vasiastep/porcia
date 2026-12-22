import type { Metadata } from 'next'
import { NewMeal } from '@/components/diary/meal-form'
import { PageHeader } from '@/components/layout/page-header'
import { RecordPage } from '@/components/layout/record-page'
import { isCalendarDate } from '@/domain/dates'
import { forPage, requireOwner } from '@/server/auth/guard'
import { getDishOption } from '@/server/queries/dishes'

export const metadata: Metadata = { title: 'Новий прийом їжі' }

export default async function NewMealPage({ searchParams }: PageProps<'/diary/new'>) {
  const { date, dish: dishId } = await searchParams
  await forPage(requireOwner)
  const dish = typeof dishId === 'string' ? await forPage(() => getDishOption(dishId)) : null
  return (
    <RecordPage>
      <PageHeader title="Новий прийом їжі" back="/diary" />
      <NewMeal date={isCalendarDate(date) ? date : null} dish={dish?.status === 'available' ? dish : null} />
    </RecordPage>
  )
}
