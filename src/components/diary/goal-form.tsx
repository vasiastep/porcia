'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ConflictPanel } from '@/components/forms/conflict-panel'
import { focusFirstError } from '@/components/forms/fields'
import { FormContent } from '@/components/forms/form-content'
import { SaveBar } from '@/components/forms/save-bar'
import { UnsavedGuard } from '@/components/forms/unsaved-guard'
import { useSave } from '@/components/forms/use-save'
import { useHydrated } from '@/components/layout/device-clock'
import { goBack } from '@/components/layout/history'
import { NutritionFields } from '@/components/products/nutrition-fields'
import type { GoalView } from '@/domain/contract'
import { saveGoal } from '@/server/actions/goal'
import { goalDifferences, goalDraft, parseGoal, type GoalDraft } from './goal-draft'

/** Text typed before hydration would be lost, so the form waits for it. */
export function GoalPageForm({ goal }: { goal: GoalView | null }) {
  return useHydrated() ? <GoalForm goal={goal} /> : null
}

function GoalForm({ goal }: { goal: GoalView | null }) {
  const router = useRouter()
  const [draft, setDraft] = useState(() => goalDraft(goal))
  const [initial] = useState(draft)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [refreshing, startRefresh] = useTransition()
  const save = useSave()
  const conflict = save.failure?.code === 'VERSION_CONFLICT' && goal !== null && goal.version !== draft.version

  function change(next: GoalDraft) {
    setDraft(next)
    setFields({})
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const parsed = parseGoal(draft)
    if (!parsed.ok) {
      setFields(parsed.fields)
      return focusFirstError(parsed.fields)
    }
    const result = await save.run(() => saveGoal(parsed.input))
    if (!result) return
    if (result.ok) {
      toast.success('Ціль збережено')
      return goBack(router, '/diary')
    }
    if (result.fields) {
      setFields(result.fields)
      focusFirstError(result.fields)
    }
    if (result.code === 'VERSION_CONFLICT') startRefresh(() => router.refresh())
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
      <UnsavedGuard dirty={draft !== initial && !save.done} />
      <FormContent locked={save.pending || save.done}>
        {conflict && (
          <ConflictPanel
            title="Ціль змінилася в іншому місці"
            differences={goalDifferences(draft, goal)}
            onTakeSaved={() => {
              change(goalDraft(goal))
              save.setFailure(null)
            }}
            onKeepMine={() => {
              change({ ...draft, version: goal.version })
              save.setFailure(null)
            }}
          />
        )}
        <NutritionFields
          legend="Скільки з’їдати за день"
          hint="Щоденник покаже, скільки залишилося до цілі. Вона діє для всіх днів, зокрема минулих."
          path="perDay"
          value={draft.perDay}
          onChange={(perDay) => change({ ...draft, perDay })}
          fields={fields}
        />
      </FormContent>
      <SaveBar label="Зберегти ціль" pending={save.pending || refreshing} done={save.done} failure={save.failure} list="/diary" />
    </form>
  )
}
