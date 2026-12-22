import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { NewDish } from '@/components/dishes/dish-form'
import { PageHeader } from '@/components/layout/page-header'
import { RecordPage } from '@/components/layout/record-page'
import { forPage, requireOwner } from '@/server/auth/guard'
import { draftFromDish, draftFromRecipe } from '@/server/queries/drafts'
import { listRecipes } from '@/server/queries/recipes'

export const metadata: Metadata = { title: 'Нова страва' }

export default async function NewDishPage({ searchParams }: PageProps<'/dishes/new'>) {
  const { from, recipe } = await searchParams
  const copy = await forPage(async () => {
    await requireOwner()
    if (typeof from === 'string') return draftFromDish(from)
    return typeof recipe === 'string' ? draftFromRecipe(recipe) : null
  })
  if (!copy && (from || recipe)) notFound()
  const recipes = copy ? [] : await forPage(() => listRecipes())
  return (
    <RecordPage>
      <PageHeader title="Нова страва" back="/dishes" />
      <NewDish key={`${from} ${recipe}`} copy={copy} recipes={recipes} />
    </RecordPage>
  )
}
