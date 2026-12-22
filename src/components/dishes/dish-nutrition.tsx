'use client'

import { useState } from 'react'
import { NutritionGrid } from '@/components/nutrition-values'
import type { Nutrition } from '@/domain/types'

type Props = { total: Nutrition; per100: Nutrition | null; initial?: 'total' | 'per100' }

export function DishNutrition({ total, per100, initial = 'total' }: Props) {
  const [mode, setMode] = useState(initial)
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Поживність" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {(['total', 'per100'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            onClick={() => setMode(option)}
            className="h-11 rounded-md text-base aria-pressed:bg-card aria-pressed:font-semibold aria-pressed:shadow-sm"
          >
            {option === 'total' ? 'Уся страва' : 'На 100 г'}
          </button>
        ))}
      </div>
      {mode === 'total' ? <NutritionGrid value={total} /> : <NutritionGrid value={per100} precise />}
      {mode === 'per100' && per100 === null && (
        <p className="text-center text-sm text-muted-foreground">З’явиться після введення готової ваги</p>
      )}
    </div>
  )
}
