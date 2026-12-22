'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CopyIcon } from 'lucide-react'
import { Field } from '@/components/forms/fields'
import { useToday } from '@/components/layout/device-clock'
import { RecordMenu } from '@/components/layout/record-menu'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import type { MealView } from '@/domain/contract'
import { formatDate, isCalendarDate } from '@/domain/dates'
import { FUTURE_DATE } from '@/domain/rules'
import { MEAL_TYPE_NAMES } from '@/domain/text'
import { diaryHref } from './links'

export function MealMenu({ meal }: { meal: MealView }) {
  const today = useToday()
  const [copying, setCopying] = useState(false)
  const [chosen, setChosen] = useState<string | null>(null)
  const { id, version, eatenOn, mealType, eatenAt } = meal
  const date = chosen ?? today ?? ''
  const future = today !== null && date > today
  const name = `${MEAL_TYPE_NAMES[mealType]}, ${formatDate(eatenOn, today)}, ${eatenAt}`

  return (
    <>
      <RecordMenu kind="meal" id={id} version={version} name={name} list={diaryHref(eatenOn, today)}>
        <DropdownMenuItem className="min-h-11 text-base" onSelect={() => setCopying(true)}>
          <CopyIcon /> Копіювати
        </DropdownMenuItem>
      </RecordMenu>
      <Dialog open={copying} onOpenChange={setCopying}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>На який день скопіювати?</DialogTitle>
            <DialogDescription>Копію можна змінити перед записом. Оригінал залишиться.</DialogDescription>
          </DialogHeader>
          <Field
            id="copy-date"
            type="date"
            label="День копії"
            max={today ?? undefined}
            value={date}
            onChange={setChosen}
            error={future ? FUTURE_DATE : undefined}
          />
          {isCalendarDate(date) && !future ? (
            <Button asChild>
              <Link href={`/diary/new?copy=${id}&date=${date}`}>Відкрити копію</Link>
            </Button>
          ) : (
            <Button disabled>Відкрити копію</Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
