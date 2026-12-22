'use client'

import { Button } from '@/components/ui/button'

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">Немає з’єднання із сервером</h1>
      <p className="text-muted-foreground">Дані не завантажилися. Перевірте зв’язок і спробуйте ще раз.</p>
      <Button onClick={reset}>Спробувати ще раз</Button>
    </main>
  )
}
