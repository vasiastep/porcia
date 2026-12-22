'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useProductLines } from '@/components/dishes/product-lines'
import { ConflictPanel } from '@/components/forms/conflict-panel'
import { Field, focusFirstError } from '@/components/forms/fields'
import { FormContent } from '@/components/forms/form-content'
import { SaveBar } from '@/components/forms/save-bar'
import { UnsavedGuard } from '@/components/forms/unsaved-guard'
import { useSave } from '@/components/forms/use-save'
import { useHydrated } from '@/components/layout/device-clock'
import { goBack } from '@/components/layout/history'
import { Button } from '@/components/ui/button'
import type { RecipeView } from '@/domain/contract'
import { createRecipe, updateRecipe } from '@/server/actions/recipes'
import { newRecipeDraft, parseRecipe, recipeDifferences, recipeDraft, type RecipeDraft } from './recipe-draft'

const LIST = '/dishes?tab=recipes'

export function RecipePageForm({ recipe }: { recipe: RecipeView | null }) {
  return useHydrated() ? <RecipeForm recipe={recipe} /> : null
}

function RecipeForm({ recipe }: { recipe: RecipeView | null }) {
  const router = useRouter()
  const [draft, setDraft] = useState(() => (recipe ? recipeDraft(recipe) : newRecipeDraft()))
  const [initial] = useState(draft)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [refreshing, startRefresh] = useTransition()
  const save = useSave()
  const conflict = save.failure?.code === 'VERSION_CONFLICT' && recipe !== null && recipe.version !== draft.version

  function change(next: RecipeDraft) {
    setDraft(next)
    setFields({})
  }
  const products = useProductLines({ path: 'items', label: 'Продукти', draft, fields, onChange: change })

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const parsed = parseRecipe(draft)
    if (!parsed.ok) {
      setFields(parsed.fields)
      return focusFirstError(parsed.fields)
    }
    const { id, version } = draft
    const result = await save.run(() =>
      version === null ? createRecipe({ id, ...parsed.input }) : updateRecipe({ id, expectedVersion: version, ...parsed.input }),
    )
    if (!result) return
    if (result.ok) {
      toast.success('Рецепт збережено')
      return goBack(router, LIST)
    }
    if (result.fields) {
      setFields(result.fields)
      focusFirstError(result.fields)
    }
    if (result.code === 'VERSION_CONFLICT') startRefresh(() => router.refresh())
  }

  return (
    <>
      <UnsavedGuard dirty={draft !== initial && !save.done} />
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
        <FormContent locked={save.pending || save.done}>
          {recipe && (
            <Button asChild size="lg" variant="outline" className="border-primary text-primary">
              <Link href={`/dishes/new?recipe=${recipe.id}`}>Приготувати</Link>
            </Button>
          )}
          {conflict && (
            <ConflictPanel
              title="Рецепт змінився в іншому місці"
              differences={recipeDifferences(draft, recipe)}
              onTakeSaved={() => {
                change(recipeDraft(recipe))
                save.setFailure(null)
              }}
              onKeepMine={() => {
                change({ ...draft, version: recipe.version })
                save.setFailure(null)
              }}
            />
          )}
          {save.failure?.code === 'VERSION_CONFLICT' && draft.version === null && (
            <Link href={`/recipes/${draft.id}`} className="font-semibold text-primary underline">
              Відкрити збережений рецепт
            </Link>
          )}
          <Field id="name" label="Назва" value={draft.name} onChange={(name) => change({ ...draft, name })} error={fields.name} autoComplete="off" />
          {products.list}
        </FormContent>
        <SaveBar label="Зберегти рецепт" pending={save.pending || refreshing} done={save.done} failure={save.failure} list={LIST} />
      </form>
      {products.panel}
    </>
  )
}
