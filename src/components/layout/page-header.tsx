'use client'

import { useRouter } from 'next/navigation'
import { ArrowLeftIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { goBack } from './history'

/** The header of a record page. `UnsavedGuard` recognises the back button by `data-back`. */
export function PageHeader({ title, back, children }: { title: string; back: string; children?: React.ReactNode }) {
  const router = useRouter()
  return (
    <header className="sticky top-0 z-20 -mx-4 flex min-h-14 items-center gap-1 border-b bg-background/95 px-1 md:static md:mx-0 md:border-0">
      <Button variant="ghost" size="icon" aria-label="Назад" data-back={back} onClick={() => goBack(router, back)}>
        <ArrowLeftIcon />
      </Button>
      <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>
      {children}
    </header>
  )
}
