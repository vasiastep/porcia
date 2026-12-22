import type { Metadata } from 'next'
import Link from 'next/link'
import { PlusIcon } from 'lucide-react'
import { SearchBox } from '@/components/layout/search-box'
import { macrosText } from '@/components/nutrition-values'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatTenths } from '@/domain/numbers'
import { forPage } from '@/server/auth/guard'
import { listProducts } from '@/server/queries/products'

export const metadata: Metadata = { title: 'Продукти' }

export default async function ProductsPage({ searchParams }: PageProps<'/products'>) {
  const { q } = await searchParams
  const query = typeof q === 'string' ? q : ''
  const products = await forPage(() => listProducts(query))
  return (
    <div className="flex flex-col gap-4 p-4 pb-28">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Продукти</h1>
        <Button asChild>
          <Link href="/products/new">
            <PlusIcon /> Новий продукт
          </Link>
        </Button>
      </div>
      <SearchBox label="Пошук продукту" />
      {products.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center text-muted-foreground">
          <p>{query ? 'Нічого не знайдено' : 'Тут будуть продукти з поживністю на 100 г'}</p>
          {query && (
            <Button asChild variant="outline">
              <Link href="/products">Очистити пошук</Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table className="table-fixed text-base">
            <TableHeader>
              <TableRow>
                <TableHead className="px-4">На 100 г</TableHead>
                <TableHead className="w-24 px-4 text-right">ккал</TableHead>
                <TableHead className="hidden w-24 text-right md:table-cell">Білки, г</TableHead>
                <TableHead className="hidden w-24 text-right md:table-cell">Жири, г</TableHead>
                <TableHead className="hidden w-32 px-4 text-right md:table-cell">Вуглеводи, г</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map(({ id, name, per100 }) => (
                <TableRow key={id} className="relative">
                  <TableCell className="px-4 py-3 whitespace-normal">
                    <Link href={`/products/${id}`} className="font-medium wrap-anywhere after:absolute after:inset-0">
                      {name}
                    </Link>
                    <span className="block text-sm text-muted-foreground md:hidden">{macrosText(per100)}</span>
                  </TableCell>
                  <TableCell className="px-4 text-right tabular-nums">{formatTenths(per100.kcal)}</TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">{formatTenths(per100.proteinG)}</TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">{formatTenths(per100.fatG)}</TableCell>
                  <TableCell className="hidden px-4 text-right tabular-nums md:table-cell">{formatTenths(per100.carbsG)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
