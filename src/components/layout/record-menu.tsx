'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { EllipsisVerticalIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { useSave } from '@/components/forms/use-save'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { deleteDish, deleteMeal, deleteProduct, deleteRecipe } from '@/server/actions/deletion'

const DELETE = { product: deleteProduct, recipe: deleteRecipe, dish: deleteDish, meal: deleteMeal }

type Props = {
  kind: keyof typeof DELETE
  id: string
  version: number
  name: string
  /** Where to go after the record is gone. */
  list: string
  /** Other items of the menu. */
  children?: React.ReactNode
}

export function RecordMenu({ kind, id, version, name, list, children }: Props) {
  const router = useRouter()
  const [asking, setAsking] = useState(false)
  const { pending, done, failure, setFailure, run } = useSave()

  async function remove() {
    const result = await run(() => DELETE[kind]({ id, expectedVersion: version }))
    if (result?.ok) {
      toast.success('Видалено')
      router.replace(list)
      router.refresh()
    } else if (result?.code === 'VERSION_CONFLICT') {
      router.refresh()
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Дії">
            <EllipsisVerticalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {children}
          <DropdownMenuItem variant="destructive" className="min-h-11 text-base" onSelect={() => setAsking(true)}>
            <Trash2Icon /> Видалити
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog
        open={asking}
        onOpenChange={(open) => {
          setAsking(open)
          setFailure(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Видалити «{name}»?</AlertDialogTitle>
            <AlertDialogDescription>Запис не можна буде відновити.</AlertDialogDescription>
          </AlertDialogHeader>
          <p role="alert" className="text-sm text-destructive empty:hidden">
            {failure?.message}
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel>{failure ? 'Закрити' : 'Скасувати'}</AlertDialogCancel>
            {failure?.code !== 'RECORD_IN_USE' && (
              <Button variant="destructive" disabled={pending || done} onClick={() => void remove()}>
                {pending || done ? 'Видаляю…' : 'Видалити'}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
