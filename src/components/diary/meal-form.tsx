'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PlusIcon } from 'lucide-react'
import { toast } from 'sonner'
import { ConflictPanel } from '@/components/forms/conflict-panel'
import { Field, FieldError, focusField, focusFirstError } from '@/components/forms/fields'
import { FullScreenPanel } from '@/components/forms/full-screen-panel'
import { FormContent } from '@/components/forms/form-content'
import { SaveBar } from '@/components/forms/save-bar'
import { UnsavedGuard } from '@/components/forms/unsaved-guard'
import { useSave } from '@/components/forms/use-save'
import { useHydrated, useToday } from '@/components/layout/device-clock'
import { NutritionGrid } from '@/components/nutrition-values'
import { applyChangedSources, changeLine, removeLine } from '@/components/sources/source-line'
import { SourcePicker } from '@/components/sources/source-picker'
import { Button } from '@/components/ui/button'
import type { DishOption, MealCopyView, MealView } from '@/domain/contract'
import { formatDate, localDate } from '@/domain/dates'
import { MEAL_TYPE_NAMES } from '@/domain/text'
import { MEAL_TYPES } from '@/domain/types'
import { createMeal, updateMeal } from '@/server/actions/meals'
import { diaryHref } from './links'
import {
  addSource,
  changeDate,
  copiedMealDraft,
  draftNutrition,
  eatenBeforeCooking,
  mealDifferences,
  mealDraft,
  newMealDraft,
  parseMeal,
  rebaseMeal,
  saveOneOff,
  type MealDraft,
  type OneOffLine,
} from './meal-draft'
import { OneOffForm } from './one-off-form'
import { PortionCard } from './portion-card'

/** The current time and the id of a new meal come from the device, so the form waits for hydration. */
export function NewMeal({ date, dish, copy }: { date: string | null; dish: DishOption | null; copy: MealCopyView | null }) {
  const create = () => {
    if (copy) return copiedMealDraft(copy, date, new Date())
    const draft = newMealDraft(date, new Date())
    return dish ? addSource(draft, dish).draft : draft
  }
  return useHydrated() ? <MealForm meal={null} create={create} skipped={copy?.skipped} /> : null
}

export function EditMeal({ meal }: { meal: MealView }) {
  return useHydrated() ? <MealForm meal={meal} create={() => mealDraft(meal)} /> : null
}

type Props = { meal: MealView | null; create: () => MealDraft; skipped?: string[] }

function MealForm({ meal, create, skipped = [] }: Props) {
  const router = useRouter()
  const today = useToday()
  const [draft, setDraft] = useState(create)
  const [initial] = useState(draft)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [picking, setPicking] = useState(false)
  const [oneOff, setOneOff] = useState<OneOffLine | null>(null)
  const [refreshing, startRefresh] = useTransition()
  const addedKey = useRef<string | null>(null)
  const save = useSave()

  const conflict = save.failure?.code === 'VERSION_CONFLICT' && !save.failure.sources
  const changedElsewhere = conflict && meal !== null && meal.version !== draft.version
  const early = eatenBeforeCooking(draft)

  function change(next: MealDraft, cleared?: string) {
    setDraft(next)
    setFields((current) =>
      cleared === undefined
        ? {}
        : Object.fromEntries(Object.entries(current).filter(([path]) => path !== cleared && !path.startsWith(`${cleared}.`))),
    )
  }

  /** The weight of the new line gets the focus and is selected, so a new number replaces it at once. */
  function focusAdded() {
    const index = draft.lines.findIndex(({ key }) => key === addedKey.current)
    addedKey.current = null
    if (index >= 0) focusField(`portions.${index}.grams`, { select: true })
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const parsed = parseMeal(draft, localDate(new Date()))
    if (!parsed.ok) {
      setFields(parsed.fields)
      return focusFirstError(parsed.fields)
    }
    const { id, version } = draft
    const { input } = parsed
    const result = await save.run(() =>
      version === null ? createMeal({ id, ...input }) : updateMeal({ id, expectedVersion: version, ...input }),
    )
    if (!result) return
    if (result.ok) {
      toast.success('Записано')
      router.replace(diaryHref(input.eatenOn, localDate(new Date())))
      return
    }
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
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-4">
        <FormContent locked={save.pending || save.done}>
          {changedElsewhere && (
            <ConflictPanel
              title="Прийом їжі змінився в іншому місці"
              differences={mealDifferences(draft, meal)}
              onTakeSaved={() => {
                change(mealDraft(meal))
                save.setFailure(null)
              }}
              onKeepMine={() => {
                change(rebaseMeal(draft, meal))
                save.setFailure(null)
              }}
            />
          )}
          {conflict && draft.version === null && (
            <Link href={`/diary/${draft.id}`} className="font-semibold text-primary underline">
              Відкрити збережений запис
            </Link>
          )}
          <fieldset>
            <legend className="sr-only">Тип прийому їжі</legend>
            <div id="mealType" tabIndex={-1} className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-4">
              {MEAL_TYPES.map((type) => (
                <label
                  key={type}
                  className="flex h-11 cursor-pointer items-center justify-center rounded-lg border bg-card text-sm has-checked:border-primary has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                >
                  <input
                    type="radio"
                    name="mealType"
                    className="sr-only"
                    checked={draft.mealType === type}
                    onChange={() => change({ ...draft, mealType: type }, 'mealType')}
                  />
                  {MEAL_TYPE_NAMES[type]}
                </label>
              ))}
            </div>
            <FieldError message={fields.mealType} />
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Field
              id="eatenOn"
              type="date"
              label="Дата"
              max={today ?? undefined}
              value={draft.eatenOn}
              onChange={(eatenOn) => change(changeDate(draft, eatenOn, new Date()), 'eatenOn')}
              error={fields.eatenOn}
            />
            <Field
              id="eatenAt"
              type="time"
              label="Час"
              value={draft.eatenAt}
              onChange={(eatenAt) => change({ ...draft, eatenAt, timeIsSet: true }, 'eatenAt')}
              error={fields.eatenAt}
            />
          </div>
          {early.map((line) => (
            <p key={line.key} role="status" className="rounded-lg border border-chart-3 bg-card p-3 text-sm">
              «{line.name}» приготовано {formatDate(line.preparedOn!, today)}, пізніше за дату прийому їжі. Перевірте дати.
            </p>
          ))}
          {skipped.length > 0 && (
            <section aria-label="Пропущені страви" className="flex flex-col gap-3 rounded-xl border border-chart-3 bg-card p-4">
              <p>
                Не скопійовано, бо цього вже немає в наявності: <strong className="font-semibold">{skipped.join(', ')}</strong>
              </p>
              <Button type="button" variant="outline" onClick={() => setPicking(true)}>
                Вибрати заміну
              </Button>
            </section>
          )}
          {draft.lines.length > 0 && (
            <ul aria-label="Порції" className="flex flex-col gap-3">
              {draft.lines.map((line, index) => (
                <PortionCard
                  key={line.key}
                  line={line}
                  index={index}
                  fields={fields}
                  onChange={(part) => change(changeLine(draft, line.key, part), `portions.${index}`)}
                  onRemove={() => change(removeLine(draft, line.key))}
                  onEditOneOff={() => line.kind === 'oneOff' && setOneOff(line)}
                />
              ))}
            </ul>
          )}
          <div className="pb-2">
            <Button id="portions" type="button" variant="outline" size="lg" className="w-full border-primary text-primary" onClick={() => setPicking(true)}>
              <PlusIcon /> Додати продукт або страву
            </Button>
            <FieldError message={fields.portions} />
          </div>
        </FormContent>
        <SaveBar label="Записати" pending={save.pending || refreshing} done={save.done} failure={save.failure} list="/diary">
          <NutritionGrid value={draftNutrition(draft)} />
        </SaveBar>
      </form>
      {/* Panels stay outside of the form: their own forms must not submit the meal. */}
      <SourcePicker
        context="meal"
        open={picking}
        onOpenChange={setPicking}
        onClosed={focusAdded}
        onPick={(source) => {
          const added = addSource(draft, source)
          addedKey.current = added.key
          change(added.draft)
        }}
        onOneOff={(name, total) => change(saveOneOff(draft, null, name, total))}
      />
      <FullScreenPanel title="Разова порція" open={oneOff !== null} onOpenChange={(open) => !open && setOneOff(null)}>
        {oneOff && (
          <OneOffForm
            initial={oneOff}
            onDone={(name, total) => {
              change(saveOneOff(draft, oneOff.key, name, total))
              setOneOff(null)
            }}
          />
        )}
      </FullScreenPanel>
    </>
  )
}
