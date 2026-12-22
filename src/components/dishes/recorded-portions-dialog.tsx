'use client'

import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { formatTenths } from '@/domain/numbers'
import { inMeals } from '@/domain/text'

type Props = {
  /** `null` keeps the dialog closed. */
  affectedMeals: number | null
  kcalBefore: number
  kcalAfter: number
  onChoose: (choice: 'update' | 'keep') => void
  onBack: () => void
}

/** Closing the dialog in any way saves nothing and returns to the form. */
export function RecordedPortionsDialog({ affectedMeals, kcalBefore, kcalAfter, onChoose, onBack }: Props) {
  return (
    <AlertDialog open={affectedMeals !== null} onOpenChange={(open) => !open && onBack()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Страву записано у {inMeals(affectedMeals ?? 0)}. Оновити їх?</AlertDialogTitle>
          <AlertDialogDescription>
            На 100 г було {formatTenths(kcalBefore)} ккал, стане {formatTenths(kcalAfter)} ккал. Грами порцій не зміняться.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          <Button onClick={() => onChoose('update')}>Оновити записані порції</Button>
          <Button variant="outline" onClick={() => onChoose('keep')}>
            Залишити як є
          </Button>
          <Button variant="ghost" onClick={onBack}>
            Назад до редагування
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
