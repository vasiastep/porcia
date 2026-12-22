import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/layout/page-header'
import { RecordMenu } from '@/components/layout/record-menu'
import { RecordPage } from '@/components/layout/record-page'
import { RecipePageForm } from '@/components/recipes/recipe-form'
import { forPage } from '@/server/auth/guard'
import { getRecipe } from '@/server/queries/recipes'

export const metadata: Metadata = { title: 'Рецепт' }

export default async function RecipePage({ params }: PageProps<'/recipes/[id]'>) {
  const { id } = await params
  const recipe = await forPage(() => getRecipe(id))
  if (!recipe) notFound()
  return (
    <RecordPage>
      <PageHeader title={recipe.name} back="/dishes?tab=recipes">
        <RecordMenu kind="recipe" id={recipe.id} version={recipe.version} name={recipe.name} list="/dishes?tab=recipes" />
      </PageHeader>
      <RecipePageForm recipe={recipe} />
    </RecordPage>
  )
}
