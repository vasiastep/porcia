'use client'

import { XIcon } from 'lucide-react'
import { FieldError, NumberField } from '@/components/forms/fields'
import { useToday } from '@/components/layout/device-clock'
import { macrosText } from '@/components/nutrition-values'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { formatRelativeDate } from '@/domain/dates'
import { formatKcal, formatTenths } from '@/domain/numbers'
import { piecesToGrams, unitWeight, type SourceLine } from '@/components/sources/source-line'
import { SourceChange } from '@/components/sources/source-change'
import { lineNutrition, type DraftLine } from './meal-draft'

type Props = {
  line: DraftLine
  index: number
  fields: Record<string, string>
  onChange: (part: Partial<SourceLine>) => void
  onRemove: () => void
  onEditOneOff: () => void
}

export function PortionCard({ line, index, fields, onChange, onRemove, onEditOneOff }: Props) {
  const nutrition = lineNutrition(line)
  const path = `portions.${index}`
  return (
    <li className="flex flex-col gap-3 rounded-xl border bg-card p-4" aria-label={line.name}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium wrap-anywhere">{line.name}</p>
          {line.kind === 'dish' && <DishFacts line={line} />}
          {line.kind === 'oneOff' && <p className="text-sm text-muted-foreground">разова</p>}
        </div>
        <p className="font-semibold whitespace-nowrap tabular-nums">
          {nutrition ? `${formatKcal(nutrition.kcal)} ккал` : '—'}
        </p>
        <Button type="button" variant="ghost" size="icon" className="-my-2.5 -mr-2" aria-label={`Прибрати «${line.name}»`} onClick={onRemove}>
          <XIcon />
        </Button>
      </div>
      {nutrition && <p className="-mt-2 text-sm text-muted-foreground">{macrosText(nutrition)}</p>}
      {line.kind === 'oneOff' ? (
        <Button type="button" variant="outline" onClick={onEditOneOff}>
          Змінити назву або поживність
        </Button>
      ) : (
        <SourceFields line={line} path={path} fields={fields} onChange={onChange} />
      )}
      <FieldError message={fields[path]} />
    </li>
  )
}

function DishFacts({ line }: { line: SourceLine }) {
  const today = useToday()
  if (!line.preparedOn || line.cookedWeightG === null) return null
  return (
    <p className="text-sm text-muted-foreground">
      приготовано {formatRelativeDate(line.preparedOn, today)} · готова вага {formatTenths(line.cookedWeightG)} г
    </p>
  )
}

function SourceFields({ line, path, fields, onChange }: { line: SourceLine; path: string } & Pick<Props, 'fields' | 'onChange'>) {
  const unit = unitWeight(line)
  const canFinish = line.current?.kind === 'dish' && line.current.status === 'available'
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          id={`${path}.grams`}
          label="Вага порції, г"
          value={line.grams}
          onChange={(grams) => onChange({ grams, pieces: '' })}
          onFocus={(event) => event.target.select()}
          error={fields[`${path}.grams`]}
          className={unit === null ? 'col-span-2' : undefined}
        />
        {unit !== null && (
          <NumberField
            id={`${path}.pieces`}
            label="Штук"
            value={line.pieces}
            onChange={(pieces) => onChange(piecesToGrams(pieces, unit))}
            error={fields[`${path}.pieces`]}
          />
        )}
      </div>
      {unit !== null && (
        <Button type="button" variant="secondary" className="self-start" onClick={() => onChange(piecesToGrams('1', unit))}>
          1 шт. ≈ {formatTenths(unit)} г
        </Button>
      )}
      <SourceChange line={line} onChange={onChange} />
      {canFinish && (
        <label className="flex min-h-11 items-start gap-3 py-1">
          <Checkbox
            className="mt-0.5 size-6"
            checked={line.finish}
            onCheckedChange={(checked) => onChange({ finish: checked === true })}
          />
          <span>
            Остання порція
            <span className="block text-sm text-muted-foreground">Після збереження страва зникне з пошуку</span>
          </span>
        </label>
      )}
    </>
  )
}
