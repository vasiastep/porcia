import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">Запис не знайдено</h1>
      <p className="text-muted-foreground">Можливо, його видалено на іншому пристрої.</p>
      <Button asChild>
        <Link href="/diary">До щоденника</Link>
      </Button>
    </main>
  )
}
