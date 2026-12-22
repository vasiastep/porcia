'use client'

import { ReplaceIcon, XIcon } from 'lucide-react'
import { FieldError, NumberField } from '@/components/forms/fields'
import { SourceChange } from '@/components/sources/source-change'
import { sourceNutrition, type SourceLine } from '@/components/sources/source-line'
import { Button } from '@/components/ui/button'
import { formatKcal } from '@/domain/numbers'

type Props = {
  line: SourceLine
  /** `ingredients.0` or `items.0` */
  path: string
  fields: Record<string, string>
  onChange: (part: Partial<SourceLine>) => void
  onReplace: () => void
  onRemove: () => void
}

/** One product of a dish or a recipe. */
export function IngredientCard({ line, path, fields, onChange, onReplace, onRemove }: Props) {
  const nutrition = line.current || line.existingLineId ? sourceNutrition(line) : null
  return (
    <li className="flex flex-col gap-2 rounded-xl border bg-card p-3 pl-4" aria-label={line.name}>
      <div className="flex items-center gap-1">
        <p className="min-w-0 flex-1 font-medium wrap-anywhere">{line.name}</p>
        <Button type="button" variant="ghost" size="icon" aria-label={`Замінити «${line.name}»`} onClick={onReplace}>
          <ReplaceIcon />
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label={`Прибрати «${line.name}»`} onClick={onRemove}>
          <XIcon />
        </Button>
      </div>
      <div className="flex items-end gap-3 pr-1">
        <NumberField
          id={`${path}.grams`}
          label="Вага, г"
          value={line.grams}
          onChange={(grams) => onChange({ grams })}
          onFocus={(event) => event.target.select()}
          error={fields[`${path}.grams`]}
          className="flex-1"
        />
        <p className="flex h-11 min-w-24 items-center justify-end self-start pt-5 font-semibold tabular-nums">
          {nutrition ? `${formatKcal(nutrition.kcal)} ккал` : '—'}
        </p>
      </div>
      <SourceChange line={line} onChange={onChange} />
      <FieldError message={fields[path]} />
    </li>
  )
}
