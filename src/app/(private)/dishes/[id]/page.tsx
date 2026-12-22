import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { DishCard } from '@/components/dishes/dish-card'
import { EditDish } from '@/components/dishes/dish-form'
import { PageHeader } from '@/components/layout/page-header'
import { RecordMenu } from '@/components/layout/record-menu'
import { RecordPage } from '@/components/layout/record-page'
import { forPage } from '@/server/auth/guard'
import { getDish } from '@/server/queries/dishes'

export const metadata: Metadata = { title: 'Страва' }

export default async function DishPage({ params, searchParams }: PageProps<'/dishes/[id]'>) {
  const { id } = await params
  const { edit } = await searchParams
  const dish = await forPage(() => getDish(id))
  if (!dish) notFound()
  return (
    <RecordPage>
      <PageHeader title={dish.name} back="/dishes">
        <RecordMenu kind="dish" id={dish.id} version={dish.version} name={dish.name} list="/dishes" />
      </PageHeader>
      {edit ? <EditDish dish={dish} focusWeight={edit === 'weight'} /> : <DishCard dish={dish} />}
    </RecordPage>
  )
}
