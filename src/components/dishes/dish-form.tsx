'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ConflictPanel } from '@/components/forms/conflict-panel'
import { Field, focusFirstError, NumberField } from '@/components/forms/fields'
import { FormContent } from '@/components/forms/form-content'
import { SaveBar } from '@/components/forms/save-bar'
import { UnsavedGuard } from '@/components/forms/unsaved-guard'
import { useSave } from '@/components/forms/use-save'
import { useHydrated, useToday } from '@/components/layout/device-clock'
import { applyChangedSources } from '@/components/sources/source-line'
import { Button } from '@/components/ui/button'
import type { DishDraftView, DishView } from '@/domain/contract'
import { localDate } from '@/domain/dates'
import { formatTenths } from '@/domain/numbers'
import { dishNutrition } from '@/domain/nutrition'
import { createDish, updateDish } from '@/server/actions/dishes'
import {
  dishDifferences,
  dishDraft,
  dishStart,
  newDishDraft,
  parseDish,
  previewDish,
  rebaseDish,
  withIngredientsWeight,
  type DishDraft,
} from './dish-draft'
import { DishNutrition } from './dish-nutrition'
import { DishStartChoice, type RecipeChoice } from './dish-start'
import { useProductLines } from './product-lines'
import { RecordedPortionsDialog } from './recorded-portions-dialog'

/** The date of a new dish comes from the device, so the form waits for hydration. */
export function NewDish({ copy, recipes }: { copy: DishDraftView | null; recipes: RecipeChoice[] }) {
  if (!useHydrated()) return null
  return (
    <DishForm
      dish={null}
      create={() => newDishDraft(new Date(), copy ? dishStart(copy) : undefined)}
      missing={copy?.missing}
      start={copy ? null : <DishStartChoice recipes={recipes} />}
    />
  )
}

export function EditDish({ dish, focusWeight }: { dish: DishView; focusWeight: boolean }) {
  return useHydrated() ? <DishForm dish={dish} create={() => dishDraft(dish)} focusWeight={focusWeight} /> : null
}

type Props = {
  dish: DishView | null
  create: () => DishDraft
  focusWeight?: boolean
  missing?: string[]
  start?: React.ReactNode
}

function DishForm({ dish, create, focusWeight = false, missing = [], start }: Props) {
  const router = useRouter()
  const today = useToday()
  const [draft, setDraft] = useState(create)
  const [initial] = useState(draft)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [affectedMeals, setAffectedMeals] = useState<number | null>(null)
  const [refreshing, startRefresh] = useTransition()
  const save = useSave()

  const { total, per100, ingredientsWeightG } = previewDish(draft)
  const wasWeighed = dish !== null && dish.status !== 'cooking'
  const conflict = save.failure?.code === 'VERSION_CONFLICT' && !save.failure.sources
  const changedElsewhere = conflict && dish !== null && dish.version !== draft.version

  function change(next: DishDraft, cleared?: string) {
    setDraft(next)
    setFields((current) =>
      cleared === undefined
        ? {}
        : Object.fromEntries(Object.entries(current).filter(([path]) => path !== cleared && !path.startsWith(`${cleared}.`))),
    )
  }
  const products = useProductLines({ path: 'ingredients', label: 'Продукти', draft, fields, onChange: change })

  async function submit(recordedPortions?: 'update' | 'keep') {
    setAffectedMeals(null)
    const parsed = parseDish(draft, localDate(new Date()), wasWeighed)
    if (!parsed.ok) {
      setFields(parsed.fields)
      return focusFirstError(parsed.fields)
    }
    const { id, version } = draft
    const { input } = parsed
    const result = await save.run(() =>
      version === null ? createDish({ id, ...input }) : updateDish({ id, expectedVersion: version, ...input, ...(recordedPortions ? { recordedPortions } : {}) }),
    )
    if (!result) return
    if (result.ok) {
      toast.success('Страву збережено')
      router.replace(`/dishes/${id}`)
      return
    }
    if (result.code === 'RECORDED_PORTIONS') return setAffectedMeals(result.affectedMeals ?? 0)
    if (result.sources) setDraft(applyChangedSources(draft, result.sources))
    if (result.fields) {
      setFields(result.fields)
      focusFirstError(result.fields)
    }
    if (result.code === 'VERSION_CONFLICT' && !result.sources && version !== null) startRefresh(() => router.refresh())
  }

  return (
    <>
      <UnsavedGuard dirty={draft !== initial && !save.done} />
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
        noValidate
        className="flex flex-1 flex-col gap-5">
        <FormContent locked={save.pending || save.done}>
          {changedElsewhere && (
            <ConflictPanel
              title="Страва змінилася в іншому місці"
              differences={dishDifferences(draft, dish)}
              onTakeSaved={() => {
                change(dishDraft(dish))
                save.setFailure(null)
              }}
              onKeepMine={() => {
                change(rebaseDish(draft, dish))
                save.setFailure(null)
              }}
            />
          )}
          {conflict && draft.version === null && (
            <Link href={`/dishes/${draft.id}`} className="font-semibold text-primary underline">
              Відкрити збережену страву
            </Link>
          )}
          {draft === initial && start}
          {missing.length > 0 && (
            <p className="rounded-xl border border-chart-3 bg-card p-4">
              Цих продуктів уже немає: <strong className="font-semibold">{missing.join(', ')}</strong>. За потреби додайте заміну.
            </p>
          )}
          <Field
            id="name"
            label="Назва"
            value={draft.name}
            onChange={(name) => change({ ...draft, name }, 'name')}
            error={fields.name}
            autoComplete="off"
          />
          <Field
            id="preparedOn"
            type="date"
            label="Дата приготування"
            max={today ?? undefined}
            value={draft.preparedOn}
            onChange={(preparedOn) => change({ ...draft, preparedOn }, 'preparedOn')}
            error={fields.preparedOn}
          />
          {products.list}
          <section aria-label="Готова вага" className="flex flex-col gap-3">
            <p className="flex justify-between gap-3">
              <span>Інгредієнти разом</span>
              <span className="font-semibold tabular-nums">{formatTenths(ingredientsWeightG)} г</span>
            </p>
            <NumberField
              id="cookedWeightG"
              label="Вага готової страви, г"
              hint={wasWeighed ? 'Зважте страву без посуду' : 'Зважте страву без посуду. Поки готується, поле можна лишити порожнім'}
              value={draft.cookedWeightG}
              onChange={(cookedWeightG) => change({ ...draft, cookedWeightG }, 'cookedWeightG')}
              error={fields.cookedWeightG}
              autoFocus={focusWeight}
            />
            {ingredientsWeightG > 0 && (
              <Button type="button" variant="secondary" className="self-start" onClick={() => change(withIngredientsWeight(draft), 'cookedWeightG')}>
                Використати вагу інгредієнтів
              </Button>
            )}
          </section>
          <section aria-label="Поживність страви" className="rounded-xl border bg-card p-4">
            <DishNutrition total={total} per100={per100} />
          </section>
        </FormContent>
        <SaveBar
          label={draft.cookedWeightG.trim() === '' && !wasWeighed ? 'Зберегти, зважу пізніше' : 'Зберегти'}
          pending={save.pending || refreshing}
          done={save.done}
          failure={save.failure?.code === 'RECORDED_PORTIONS' ? null : save.failure}
          list="/dishes"
        />
      </form>
      {products.panel}
      <RecordedPortionsDialog
        affectedMeals={affectedMeals}
        kcalBefore={dish ? (dishNutrition(dish.ingredients, dish.cookedWeightG).per100?.kcal ?? 0) : 0}
        kcalAfter={per100?.kcal ?? 0}
        onChoose={(choice) => void submit(choice)}
        onBack={() => setAffectedMeals(null)}
      />
    </>
  )
}
