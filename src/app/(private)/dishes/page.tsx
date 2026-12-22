import type { Metadata } from 'next'
import Link from 'next/link'
import { PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { DateFilter } from '@/components/dishes/date-filter'
import { DishList } from '@/components/dishes/dish-list'
import { SearchBox } from '@/components/layout/search-box'
import { Button } from '@/components/ui/button'
import { isCalendarDate } from '@/domain/dates'
import { forPage } from '@/server/auth/guard'
import { listDishes } from '@/server/queries/dishes'

export const metadata: Metadata = { title: 'Страви' }

const TABS = [
  { tab: 'available', label: 'У наявності' },
  { tab: 'finished', label: 'Закінчилися' },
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
          <Link href="/dishes/new">
            <PlusIcon /> Нова страва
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
      <SearchBox key={tab} label="Пошук страви" />
      <DateFilter />
      <Dishes tab={tab} date={date} query={query} />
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
