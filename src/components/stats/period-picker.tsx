'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isCalendarDate } from '@/domain/dates'
import { periodProblem } from '@/domain/rules'
import { PRESETS, presetPeriod, statsHref, type Period, type Preset } from './period'

type Props = Period & { preset?: Preset; today: string; problem: string | null }

/** Rendered with a key of the period, so the fields follow the address. */
export function PeriodPicker({ preset, today, problem, ...period }: Props) {
  const router = useRouter()
  const [from, setFrom] = useState(period.from)
  const [to, setTo] = useState(period.to)
  const [error, setError] = useState(problem)

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const incomplete = !isCalendarDate(from) || !isCalendarDate(to)
    const found = incomplete ? 'Вкажіть початок і кінець періоду' : periodProblem(from, to, today)
    setError(found)
    if (!found) router.push(statsHref({ from, to }))
  }
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Готові періоди" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
        {PRESETS.map((option) => (
          <Link
            key={option.preset}
            href={statsHref(presetPeriod(option.preset, today), option.preset)}
            aria-current={preset === option.preset ? 'page' : undefined}
            className={cn(
              'flex h-11 items-center justify-center rounded-md text-sm',
              preset === option.preset && 'bg-card font-semibold shadow-sm',
            )}
          >
            {option.label}
          </Link>
        ))}
      </nav>
      <form noValidate onSubmit={submit} className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor="from">Від</Label>
          <Input
            id="from"
            type="date"
            max={today}
            value={from}
            aria-invalid={error !== null}
            aria-describedby={error ? 'period-error' : undefined}
            onChange={(event) => setFrom(event.target.value)}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <Label htmlFor="to">До</Label>
          <Input
            id="to"
            type="date"
            max={today}
            value={to}
            aria-invalid={error !== null}
            aria-describedby={error ? 'period-error' : undefined}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
        <Button type="submit" variant="outline" className="col-span-2 sm:col-span-1">
          Показати
        </Button>
        {error && (
          <p id="period-error" role="alert" className="col-span-full text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </div>
  )
}
