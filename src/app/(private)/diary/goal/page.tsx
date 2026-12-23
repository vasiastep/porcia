import type { Metadata } from 'next'
import { GoalPageForm } from '@/components/diary/goal-form'
import { PageHeader } from '@/components/layout/page-header'
import { RecordPage } from '@/components/layout/record-page'
import { forPage } from '@/server/auth/guard'
import { readGoal } from '@/server/queries/goal'

export const metadata: Metadata = { title: 'Ціль на день' }

export default async function GoalPage() {
  const goal = await forPage(readGoal)
  return (
    <RecordPage>
      <PageHeader title="Ціль на день" back="/diary" />
      <GoalPageForm goal={goal} />
    </RecordPage>
  )
}
