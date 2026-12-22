'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FullScreenPanel } from '@/components/forms/full-screen-panel'
import { SourcePicker } from '@/components/sources/source-picker'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { plural } from '@/domain/text'

export type RecipeChoice = { id: string; name: string; products: number }

/** Ways to start a new dish. Shown only while the form is untouched, because the choice replaces the draft. */
export function DishStartChoice({ recipes }: { recipes: RecipeChoice[] }) {
  const router = useRouter()
  const [panel, setPanel] = useState<'recipe' | 'dish' | null>(null)
  // The copy replaces the form, so nothing can be entered until it opens.
  const [opening, startOpening] = useTransition()
  const start = (query: string) => startOpening(() => router.replace(`/dishes/new?${query}`))
  const close = (open: boolean) => !open && setPanel(null)
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="px-2" disabled={recipes.length === 0} onClick={() => setPanel('recipe')}>
          З рецепта
        </Button>
        <Button type="button" variant="outline" className="px-2" onClick={() => setPanel('dish')}>
          Скопіювати склад
        </Button>
      </div>
      <SourcePicker
        context="copyDish"
        open={panel === 'dish'}
        onOpenChange={close}
        onPick={(source) => start(`from=${source.id}`)}
      />
      <FullScreenPanel title="Вибрати рецепт" open={panel === 'recipe'} onOpenChange={close}>
        <ul aria-label="Рецепти" className="divide-y rounded-xl border bg-card">
          {recipes.map(({ id, name, products }) => (
            <li key={id}>
              <button
                type="button"
                className="w-full px-4 py-3 text-left"
                onClick={() => {
                  setPanel(null)
                  start(`recipe=${id}`)
                }}
              >
                <span className="block font-medium wrap-anywhere">{name}</span>
                <span className="text-sm text-muted-foreground">{plural(products, 'продукт', 'продукти', 'продуктів')}</span>
              </button>
            </li>
          ))}
        </ul>
      </FullScreenPanel>
      <FullScreenPanel title="Нова страва" open={opening} onOpenChange={() => {}}>
        <div role="status" className="flex flex-col gap-3">
          <p>Копіюю склад…</p>
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      </FullScreenPanel>
    </>
  )
}
