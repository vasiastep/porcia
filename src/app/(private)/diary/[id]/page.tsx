import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { EditMeal } from '@/components/diary/meal-form'
import { MealMenu } from '@/components/diary/meal-menu'
import { PageHeader } from '@/components/layout/page-header'
import { RecordPage } from '@/components/layout/record-page'
import { forPage } from '@/server/auth/guard'
import { getMeal } from '@/server/queries/diary'

export const metadata: Metadata = { title: 'Прийом їжі' }

export default async function MealPage({ params }: PageProps<'/diary/[id]'>) {
  const { id } = await params
  const meal = await forPage(() => getMeal(id))
  if (!meal) notFound()
  return (
    <RecordPage>
      <PageHeader title="Прийом їжі" back="/diary">
        <MealMenu meal={meal} />
      </PageHeader>
      <EditMeal meal={meal} />
    </RecordPage>
  )
}
