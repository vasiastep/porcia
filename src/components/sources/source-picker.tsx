'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeftIcon, PlusIcon, UtensilsIcon } from 'lucide-react'
import { cn } from 'cn'
import { OneOffForm } from '@/components/diary/one-off-form'
import { useAskInPanel } from '@/components/forms/discard'
import { FullScreenPanel } from '@/components/forms/full-screen-panel'
import { ProductForm } from '@/components/products/product-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import type { SourceOption } from '@/domain/contract'
import { dishKey, repeatedDishes } from '@/domain/rules'
import type { Nutrition } from '@/domain/types'
import { SourceText } from './source-text'
import { useSourceSearch, type SearchContext, type SearchKind } from './use-source-search'

const TITLES: Record<SearchContext, string> = {
  meal: 'Що з’їли',
  ingredient: 'Додати продукт',
  copyDish: 'Скопіювати склад',
}
const KINDS: Array<{ kind: SearchKind; label: string }> = [
  { kind: 'all', label: 'Усе' },
  { kind: 'dish', label: 'Страви' },
  { kind: 'product', label: 'Продукти' },
]

type Props = {
  context: SearchContext
  title?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onClosed?: () => void
  onPick: (source: SourceOption) => void
  onOneOff?: (name: string, total: Nutrition) => void
}

export function SourcePicker({ context, title, open, onOpenChange, onClosed, ...rest }: Props) {
  return (
    <FullScreenPanel title={title ?? TITLES[context]} open={open} onOpenChange={onOpenChange} onClosed={onClosed}>
      <PickerContent context={context} {...rest} close={() => onOpenChange(false)} />
    </FullScreenPanel>
  )
}

type ContentProps = Pick<Props, 'context' | 'onPick' | 'onOneOff'> & { close: () => void }

function PickerContent({ context, onPick, onOneOff, close }: ContentProps) {
  const [mode, setMode] = useState<'search' | 'product' | 'oneOff'>('search')
  const [text, setText] = useState('')
  const [kind, setKind] = useState<SearchKind>(context === 'ingredient' ? 'product' : context === 'copyDish' ? 'dish' : 'all')
  const askInPanel = useAskInPanel()
  const query = text.trim()
  const search = useSourceSearch(context, kind, query)
  const repeated = repeatedDishes(search.items.filter((item) => item.kind === 'dish'))

  const pick = (source: SourceOption) => {
    onPick(source)
    close()
  }
  if (mode !== 'search') {
    return (
      <>
        <Button type="button" variant="ghost" className="mb-3 -ml-2 self-start" onClick={() => askInPanel(() => setMode('search'))}>
          <ArrowLeftIcon /> До пошуку
        </Button>
        {mode === 'product' ? (
          <ProductForm
            product={null}
            idPrefix="panel-"
            initialName={query}
            onSaved={(product) => pick({ kind: 'product', ...product, lastGrams: null })}
          />
        ) : (
          <OneOffForm
            initial={{ name: query, total: null }}
            onDone={(name, total) => {
              onOneOff?.(name, total)
              close()
            }}
          />
        )}
      </>
    )
  }

  const createActions = context !== 'copyDish' && (
    <div className="grid grid-cols-2 gap-2">
      <Button type="button" variant="outline" className={cn('px-2', !onOneOff && 'col-span-2')} onClick={() => setMode('product')}>
        <PlusIcon /> Новий продукт
      </Button>
      {onOneOff && (
        <Button type="button" variant="outline" className="px-2" onClick={() => setMode('oneOff')}>
          <UtensilsIcon /> Разова порція
        </Button>
      )}
    </div>
  )

  return (
    <div className="flex flex-col gap-3 pb-40">
      <Input
        type="search"
        aria-label="Пошук"
        placeholder={context === 'copyDish' ? 'Назва страви' : context === 'meal' ? 'Назва продукту або страви' : 'Назва продукту'}
        value={text}
        onChange={(event) => setText(event.target.value)}
        enterKeyHint="search"
        autoComplete="off"
      />
      {context === 'meal' && (
        <div role="group" aria-label="Де шукати" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
          {KINDS.map((option) => (
            <button
              key={option.kind}
              type="button"
              aria-pressed={kind === option.kind}
              onClick={() => setKind(option.kind)}
              className="h-11 rounded-md text-base aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:shadow-sm"
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
      {createActions}

      {search.problem !== 'none' && (
        <div role="alert" className="flex flex-col items-center gap-3 py-6 text-center">
          <p>{search.problem === 'login' ? 'Сесія завершилася. Увійдіть ще раз.' : 'Пошук не вдався. Перевірте зв’язок.'}</p>
          {search.problem === 'login' ? (
            <Button asChild variant="outline">
              <Link href="/login">Увійти</Link>
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={search.retry}>
              Спробувати ще раз
            </Button>
          )}
        </div>
      )}
      {search.loading && search.items.length === 0 && (
        <div role="status" className="flex flex-col gap-2">
          <span className="sr-only">Шукаю…</span>
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      )}
      {search.items.length > 0 && (
        <ul aria-label="Результати" aria-busy={search.loading} className={cn('divide-y rounded-xl border bg-card', search.loading && 'opacity-60')}>
          {search.items.map((source) => (
            <li key={source.id}>
              <button type="button" className="w-full px-4 py-3 text-left" onClick={() => pick(source)}>
                <span className="block font-medium wrap-anywhere">{source.name}</span>
                <SourceText source={source} showCreated={source.kind === 'dish' && repeated.has(dishKey(source))} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {search.hasMore && (
        <Button type="button" variant="outline" onClick={() => void search.loadMore()}>
          Показати ще
        </Button>
      )}
      {!search.loading && search.problem === 'none' && search.items.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-6 text-center text-muted-foreground">
          <p>{query ? `Нічого не знайдено за запитом «${query}»` : 'Поки що немає з чого вибрати'}</p>
          {query && (
            <Button type="button" variant="outline" onClick={() => setText('')}>
              Очистити пошук
            </Button>
          )}
          {context === 'meal' && (
            <Link href="/dishes?tab=finished" className="flex min-h-11 items-center text-primary underline">
              Відкрити страви, що закінчилися
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
