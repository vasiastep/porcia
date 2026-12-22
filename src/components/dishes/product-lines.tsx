'use client'

import { useRef, useState } from 'react'
import { PlusIcon } from 'lucide-react'
import { FieldError, focusField } from '@/components/forms/fields'
import { changeLine, removeLine, type SourceLine } from '@/components/sources/source-line'
import { SourcePicker } from '@/components/sources/source-picker'
import { Button } from '@/components/ui/button'
import { putProduct } from './dish-draft'
import { IngredientCard } from './ingredient-card'

type Draft = { lines: SourceLine[] }
type Props<D extends Draft> = {
  /** The name of the array in the request, `ingredients` or `items`. */
  path: string
  label: string
  draft: D
  fields: Record<string, string>
  onChange: (draft: D, cleared?: string) => void
}

/** The list of products in the form of a dish or a recipe, and the panel that adds or replaces them. */
export function useProductLines<D extends Draft>({ path, label, draft, fields, onChange }: Props<D>) {
  const [picking, setPicking] = useState(false)
  const [replacedKey, setReplacedKey] = useState<string | null>(null)
  const pickedKey = useRef<string | null>(null)

  function open(key: string | null) {
    setReplacedKey(key)
    setPicking(true)
  }

  const list = (
    <section aria-label={label} className="flex flex-col gap-3">
      <h2 className="font-semibold">{label}</h2>
      {draft.lines.length > 0 && (
        <ul className="flex flex-col gap-3">
          {draft.lines.map((line, index) => (
            <IngredientCard
              key={line.key}
              line={line}
              path={`${path}.${index}`}
              fields={fields}
              onChange={(part) => onChange(changeLine(draft, line.key, part), `${path}.${index}`)}
              onReplace={() => open(line.key)}
              onRemove={() => onChange(removeLine(draft, line.key))}
            />
          ))}
        </ul>
      )}
      <div>
        <Button id={path} type="button" variant="outline" size="lg" className="w-full border-primary text-primary" onClick={() => open(null)}>
          <PlusIcon /> Додати продукт
        </Button>
        <FieldError message={fields[path]} />
      </div>
    </section>
  )

  // Rendered outside of the form of the record, because the panel has its own form.
  const panel = (
    <SourcePicker
      context="ingredient"
      title={replacedKey === null ? 'Додати продукт' : 'Замінити продукт'}
      open={picking}
      onOpenChange={setPicking}
      onClosed={() => {
        const index = draft.lines.findIndex(({ key }) => key === pickedKey.current)
        pickedKey.current = null
        if (index >= 0) focusField(`${path}.${index}.grams`, { select: true })
      }}
      onPick={(source) => {
        if (source.kind !== 'product') return
        const put = putProduct(draft, source, replacedKey)
        pickedKey.current = put.key
        onChange(put.draft)
      }}
    />
  )
  return { list, panel }
}
