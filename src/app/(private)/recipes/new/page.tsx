import type { Metadata } from 'next'
import { PageHeader } from '@/components/layout/page-header'
import { RecordPage } from '@/components/layout/record-page'
import { RecipePageForm } from '@/components/recipes/recipe-form'
import { forPage, requireOwner } from '@/server/auth/guard'

export const metadata: Metadata = { title: 'Новий рецепт' }

export default async function NewRecipePage() {
  await forPage(requireOwner)
  return (
    <RecordPage>
      <PageHeader title="Новий рецепт" back="/dishes?tab=recipes" />
      <RecipePageForm recipe={null} />
    </RecordPage>
  )
}
