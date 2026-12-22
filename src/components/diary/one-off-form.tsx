'use client'

import { useState } from 'react'
import { Field, focusFirstError } from '@/components/forms/fields'
import { UnsavedGuard } from '@/components/forms/unsaved-guard'
import { NutritionFields } from '@/components/products/nutrition-fields'
import { EMPTY_NUTRITION, nutritionDraft } from '@/components/products/product-draft'
import { Button } from '@/components/ui/button'
import type { Nutrition } from '@/domain/types'
import { parseOneOff } from './meal-draft'

type Props = {
  initial: { name: string; total: Nutrition | null }
  onDone: (name: string, total: Nutrition) => void
}

export function OneOffForm({ initial, onDone }: Props) {
  const [name, setName] = useState(initial.name)
  const [total, setTotal] = useState(initial.total ? nutritionDraft(initial.total) : EMPTY_NUTRITION)
  const [opened] = useState({ name, total })
  const [fields, setFields] = useState<Record<string, string>>({})

  function submit(event: React.FormEvent) {
    event.preventDefault()
    event.stopPropagation()
    const parsed = parseOneOff(name, total)
    if (parsed.ok) return onDone(parsed.input.name, parsed.input.total)
    setFields(parsed.fields)
    focusFirstError(parsed.fields)
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <UnsavedGuard dirty={name !== opened.name || total !== opened.total} />
      <Field id="name" label="Назва" value={name} onChange={setName} error={fields.name} autoComplete="off" />
      <NutritionFields
        legend="Поживність порції"
        hint="За всю порцію, можна приблизно"
        path="total"
        value={total}
        onChange={setTotal}
        fields={fields}
      />
      <Button type="submit" size="lg">
        Готово
      </Button>
    </form>
  )
}
