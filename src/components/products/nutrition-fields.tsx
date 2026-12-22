'use client'

import { NumberField } from '@/components/forms/fields'
import { NUTRIENT_NAMES } from '@/domain/text'
import { NUTRIENTS } from '@/domain/types'
import type { NutritionDraft } from './product-draft'

type Props = {
  legend: string
  hint?: string
  /** `per100` or `total`, the first part of the field paths. */
  path: string
  idPrefix?: string
  value: NutritionDraft
  onChange: (value: NutritionDraft) => void
  fields: Record<string, string>
}

export function NutritionFields({ legend, hint, path, idPrefix = '', value, onChange, fields }: Props) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 font-medium">{legend}</legend>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <div className="grid grid-cols-2 gap-3">
        {NUTRIENTS.map((nutrient) => (
          <NumberField
            key={nutrient}
            id={`${idPrefix}${path}.${nutrient}`}
            label={`${NUTRIENT_NAMES[nutrient].name}, ${NUTRIENT_NAMES[nutrient].unit}`}
            value={value[nutrient]}
            onChange={(text) => onChange({ ...value, [nutrient]: text })}
            error={fields[`${path}.${nutrient}`]}
          />
        ))}
      </div>
    </fieldset>
  )
}
