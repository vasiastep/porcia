'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToday } from '@/components/layout/device-clock'

/** The chosen day stays in the address. Without it the list has all dates. */
export function DateFilter() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const today = useToday()
  const date = params.get('date') ?? ''

  function choose(value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set('date', value)
    else next.delete('date')
    router.replace(`${pathname}?${next}`, { scroll: false })
  }
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="date-filter" className="whitespace-nowrap">
        За датою
      </Label>
      <Input id="date-filter" type="date" max={today ?? undefined} value={date} onChange={(event) => choose(event.target.value)} />
      {date && (
        <Button variant="outline" onClick={() => choose('')}>
          Усі дати
        </Button>
      )}
    </div>
  )
}
