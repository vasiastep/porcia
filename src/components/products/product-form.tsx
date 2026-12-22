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
import { useHydrated } from '@/components/layout/device-clock'
import { goBack } from '@/components/layout/history'
import type { ProductView } from '@/domain/contract'
import { createProduct, updateProduct } from '@/server/actions/products'
import { NutritionFields } from './nutrition-fields'
import { newProductDraft, parseProduct, productDifferences, productDraft, type ProductDraft } from './product-draft'

/** The page form. The id of a new product is created in the browser, so the form waits for hydration. */
export function ProductPageForm({ product }: { product: ProductView | null }) {
  const router = useRouter()
  if (!useHydrated()) return null
  return (
    <ProductForm
      product={product}
      onSaved={() => {
        toast.success('Продукт збережено')
        goBack(router, '/products')
      }}
    />
  )
}

type Props = {
  product: ProductView | null
  initialName?: string
  /** Set in a panel, where the page behind it already has fields with the same ids. */
  idPrefix?: string
  onSaved: (product: ProductView) => void
}

export function ProductForm({ product, initialName, idPrefix = '', onSaved }: Props) {
  const router = useRouter()
  const [draft, setDraft] = useState(() => (product ? productDraft(product) : newProductDraft(initialName)))
  const [initial] = useState(draft)
  const [fields, setFields] = useState<Record<string, string>>({})
  const [refreshing, startRefresh] = useTransition()
  const save = useSave()

  const conflict = save.failure?.code === 'VERSION_CONFLICT' && product !== null && product.version !== draft.version
  // The first attempt was stored, its answer was lost, and the draft was changed after that.
  const storedBefore = save.failure?.code === 'VERSION_CONFLICT' && draft.version === null

  function change(part: Partial<ProductDraft>) {
    setDraft((current) => ({ ...current, ...part }))
    setFields({})
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    // Inside a panel the event would also reach the form that opened it.
    event.stopPropagation()
    const parsed = parseProduct(draft)
    if (!parsed.ok) {
      setFields(parsed.fields)
      return focusFirstError(parsed.fields, idPrefix)
    }
    const { version } = draft
    const result = await save.run(() =>
      version === null ? createProduct(parsed.input) : updateProduct({ ...parsed.input, expectedVersion: version }),
    )
    if (!result) return
    if (result.ok) return onSaved(result.product)
    if (result.fields) {
      setFields(result.fields)
      focusFirstError(result.fields, idPrefix)
    }
    if (result.code === 'VERSION_CONFLICT') startRefresh(() => router.refresh())
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-1 flex-col gap-5">
      <UnsavedGuard dirty={draft !== initial && !save.done} />
      <FormContent locked={save.pending || save.done}>
        {conflict && (
          <ConflictPanel
            title="Продукт змінився в іншому місці"
            differences={productDifferences(draft, product)}
            onTakeSaved={() => {
              setDraft(productDraft(product))
              save.setFailure(null)
            }}
            onKeepMine={() => {
              change({ version: product.version })
              save.setFailure(null)
            }}
          />
        )}
        {storedBefore &&
          (idPrefix ? (
            <p>Цей продукт уже збережено з попередніми значеннями. Поверніться до пошуку й виберіть його, а виправте пізніше в розділі «Продукти».</p>
          ) : (
            <Link href={`/products/${draft.id}`} className="font-semibold text-primary underline">
              Відкрити збережений продукт
            </Link>
          ))}
        <Field
          id={`${idPrefix}name`}
          label="Назва"
          value={draft.name}
          onChange={(name) => change({ name })}
          error={fields.name}
          autoComplete="off"
        />
        <NutritionFields
          legend="Поживність на 100 г"
          path="per100"
          idPrefix={idPrefix}
          value={draft.per100}
          onChange={(per100) => change({ per100 })}
          fields={fields}
        />
        <NumberField
          id={`${idPrefix}unitWeightG`}
          label="Вага однієї штуки, г"
          hint="Необов’язково. Наприклад, яблуко важить приблизно 150 г"
          value={draft.unitWeightG}
          onChange={(unitWeightG) => change({ unitWeightG })}
          error={fields.unitWeightG}
        />
      </FormContent>
      <SaveBar label="Зберегти продукт" pending={save.pending || refreshing} done={save.done} failure={save.failure} list="/products" />
    </form>
  )
}
