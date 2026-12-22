import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { NewMeal } from '@/components/diary/meal-form'
import { PageHeader } from '@/components/layout/page-header'
import { RecordPage } from '@/components/layout/record-page'
import { isCalendarDate } from '@/domain/dates'
import { forPage, requireOwner } from '@/server/auth/guard'
import { draftFromMeal } from '@/server/queries/drafts'
import { getDishOption } from '@/server/queries/dishes'

export const metadata: Metadata = { title: 'Новий прийом їжі' }

export default async function NewMealPage({ searchParams }: PageProps<'/diary/new'>) {
  const { date, dish: dishId, copy: mealId } = await searchParams
  await forPage(requireOwner)
  const dish = typeof dishId === 'string' ? await forPage(() => getDishOption(dishId)) : null
  const copy = typeof mealId === 'string' ? await forPage(() => draftFromMeal(mealId)) : null
  if (typeof mealId === 'string' && !copy) notFound()
  return (
    <RecordPage>
      <PageHeader title={copy ? 'Копія прийому їжі' : 'Новий прийом їжі'} back="/diary" />
      <NewMeal date={isCalendarDate(date) ? date : null} dish={dish?.status === 'available' ? dish : null} copy={copy} />
    </RecordPage>
  )
}
