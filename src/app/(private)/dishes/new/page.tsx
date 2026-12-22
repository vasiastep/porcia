import type { Metadata } from 'next'
import { NewDish } from '@/components/dishes/dish-form'
import { PageHeader } from '@/components/layout/page-header'
import { RecordPage } from '@/components/layout/record-page'
import { forPage, requireOwner } from '@/server/auth/guard'

export const metadata: Metadata = { title: 'Нова страва' }

export default async function NewDishPage() {
  await forPage(requireOwner)
  return (
    <RecordPage>
      <PageHeader title="Нова страва" back="/dishes" />
      <NewDish />
    </RecordPage>
  )
}
