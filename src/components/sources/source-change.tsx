'use client'

import { RefreshCwIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatTenths } from '@/domain/numbers'
import { isRefreshable, refreshLine, type SourceLine } from './source-line'

/** Shows that the source has other values now. A stored line takes them only after the button. */
export function SourceChange({ line, onChange }: { line: SourceLine; onChange: (part: Partial<SourceLine>) => void }) {
  const current = line.current?.per100
  return (
    <>
      {line.changedFromKcal !== null && (
        <p className="text-sm">
          Показники змінилися: {formatTenths(line.changedFromKcal)} → {formatTenths(line.per100.kcal)} ккал на 100 г
        </p>
      )}
      {current && isRefreshable(line) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted p-2 pl-3 text-sm">
          <span>
            {formatTenths(line.per100.kcal)} → {formatTenths(current.kcal)} ккал на 100 г
          </span>
          <Button type="button" variant="outline" onClick={() => onChange(refreshLine(line))}>
            <RefreshCwIcon /> Оновити показники
          </Button>
        </div>
      )}
    </>
  )
}
