'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { useSave } from '@/components/forms/use-save'
import { Button } from '@/components/ui/button'
import type { DishView, SaveResult } from '@/domain/contract'
import { finishDish, restoreDish } from '@/server/actions/dishes'
import { saveRecipeFromDish } from '@/server/actions/recipes'

export function DishActions({ dish }: { dish: DishView }) {
  const router = useRouter()
  const { pending, failure, run } = useSave()
  // The id of the future recipe stays the same for repeated attempts.
  const [recipeId] = useState(() => crypto.randomUUID())
  const { id, version, status } = dish
  const edit = { id, expectedVersion: version }

  async function apply(call: () => Promise<SaveResult>, message: string) {
    const result = await run(call)
    if (result?.ok) toast.success(message)
    else if (result?.code === 'VERSION_CONFLICT') router.refresh()
    return result?.ok === true
  }

  // The form takes the place of the card in the history, so one step back always leads to the list.
  return (
    <div className="flex flex-col gap-2">
      {status === 'cooking' && (
        <Button asChild size="lg">
          <Link href={`/dishes/${id}?edit=weight`} replace>Внести готову вагу</Link>
        </Button>
      )}
      {status === 'available' && (
        <Button asChild size="lg">
          <Link href={`/diary/new?dish=${id}`}>Додати до прийому їжі</Link>
        </Button>
      )}
      {status === 'finished' && (
        <Button size="lg" disabled={pending} onClick={() => void apply(() => restoreDish(edit), 'Страва знову в наявності')}>
          Повернути в наявність
        </Button>
      )}
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {failure?.message}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button asChild variant="outline" className="h-auto min-h-11 px-2 text-sm whitespace-normal">
          <Link href={`/dishes/new?from=${id}`}>Приготувати ще раз</Link>
        </Button>
        <Button
          variant="outline"
          className="h-auto min-h-11 px-2 text-sm whitespace-normal"
          disabled={pending}
          onClick={async () => {
            const saved = await apply(() => saveRecipeFromDish({ id: recipeId, dishId: id, dishVersion: version }), 'Рецепт збережено')
            if (saved) router.push(`/recipes/${recipeId}`)
          }}
        >
          Зберегти як рецепт
        </Button>
        <Button asChild variant="outline" className="px-2 text-sm">
          <Link href={`/dishes/${id}?edit=1`} replace>Редагувати</Link>
        </Button>
        {status === 'available' && (
          <Button variant="outline" className="px-2 text-sm" disabled={pending} onClick={() => void apply(() => finishDish(edit), 'Страва закінчилася')}>
            Закінчилася
          </Button>
        )}
      </div>
    </div>
  )
}
