import type { Metadata } from 'next'
import Link from 'next/link'
import { PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { DateFilter } from '@/components/dishes/date-filter'
import { DishList } from '@/components/dishes/dish-list'
import { SearchBox } from '@/components/layout/search-box'
import { Button } from '@/components/ui/button'
import { isCalendarDate } from '@/domain/dates'
import { plural } from '@/domain/text'
import { forPage } from '@/server/auth/guard'
import { listDishes } from '@/server/queries/dishes'
import { listRecipes } from '@/server/queries/recipes'

export const metadata: Metadata = { title: 'Страви' }

const TABS = [
  { tab: 'available', label: 'У наявності' },
  { tab: 'finished', label: 'Закінчилися' },
  { tab: 'recipes', label: 'Рецепти' },
] as const

export default async function DishesPage({ searchParams }: PageProps<'/dishes'>) {
  const params = await searchParams
  const tab = TABS.find((option) => option.tab === params.tab)?.tab ?? 'available'
  const query = typeof params.q === 'string' ? params.q : ''
  const date = isCalendarDate(params.date) ? params.date : undefined
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4 pb-28">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Страви</h1>
        <Button asChild>
          <Link href={tab === 'recipes' ? '/recipes/new' : '/dishes/new'}>
            <PlusIcon /> {tab === 'recipes' ? 'Новий рецепт' : 'Нова страва'}
          </Link>
        </Button>
      </div>
      <nav aria-label="Списки" className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1">
        {TABS.map((option) => (
          <Link
            key={option.tab}
            href={`/dishes?tab=${option.tab}`}
            aria-current={tab === option.tab ? 'page' : undefined}
            className={cn('flex h-11 items-center justify-center rounded-md text-sm', tab === option.tab && 'bg-card font-semibold shadow-sm')}
          >
            {option.label}
          </Link>
        ))}
      </nav>
      <SearchBox key={tab} label={tab === 'recipes' ? 'Пошук рецепта' : 'Пошук страви'} />
      {tab === 'recipes' ? (
        <Recipes query={query} />
      ) : (
        <>
          <DateFilter />
          <Dishes tab={tab} date={date} query={query} />
        </>
      )}
    </div>
  )
}

async function Dishes({ tab, date, query }: { tab: 'available' | 'finished'; date?: string; query: string }) {
  const dishes = await forPage(() => listDishes(tab, date, query))
  const cooking = tab === 'available' ? await forPage(() => listDishes('cooking', date, query)) : []
  const filtered = date !== undefined || query.trim() !== ''
  return (
    <>
      {cooking.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">Готується</h2>
          <DishList label="Готується" dishes={cooking} />
        </section>
      )}
      {dishes.length > 0 ? (
        <DishList label={tab === 'available' ? 'У наявності' : 'Закінчилися'} dishes={dishes} />
      ) : (
        <div className="flex flex-col items-center gap-3 py-8 text-center text-muted-foreground">
          <p>
            {filtered ? 'Нічого не знайдено' : tab === 'available' ? 'Немає страв у наявності' : 'Тут будуть страви, що закінчилися'}
          </p>
          {filtered && (
            <Button asChild variant="outline">
              <Link href={`/dishes?tab=${tab}`}>Очистити фільтр</Link>
            </Button>
          )}
        </div>
      )}
    </>
  )
}

async function Recipes({ query }: { query: string }) {
  const recipes = await forPage(() => listRecipes(query))
  if (recipes.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center text-muted-foreground">
        <p>{query.trim() ? 'Нічого не знайдено' : 'Тут будуть зразки страв із кількостями продуктів'}</p>
        {query.trim() && (
          <Button asChild variant="outline">
            <Link href="/dishes?tab=recipes">Очистити пошук</Link>
          </Button>
        )}
      </div>
    )
  }
  return (
    <ul aria-label="Рецепти" className="divide-y overflow-hidden rounded-xl border bg-card">
      {recipes.map(({ id, name, products }) => (
        <li key={id} className="relative flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <Link href={`/recipes/${id}`} className="font-medium wrap-anywhere after:absolute after:inset-0">
              {name}
            </Link>
            <span className="block text-sm text-muted-foreground">{plural(products, 'продукт', 'продукти', 'продуктів')}</span>
          </div>
          <Button asChild variant="secondary" className="relative">
            <Link href={`/dishes/new?recipe=${id}`}>Приготувати</Link>
          </Button>
        </li>
      ))}
    </ul>
  )
}
