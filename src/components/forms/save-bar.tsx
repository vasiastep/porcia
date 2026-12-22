'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import type { Failure } from '@/domain/contract'

type Props = {
  label: string
  pending: boolean
  done: boolean
  failure: Failure | null
  /** The list to return to when the record is gone. */
  list: string
  children?: React.ReactNode
}

/** Stays at the bottom of the form. It is a part of the flow, so it never covers the last line. */
export function SaveBar({ label, pending, done, failure, list, children }: Props) {
  const retry = failure?.code === 'SAVE_UNCONFIRMED'
  return (
    <div className="safe-bottom sticky bottom-0 z-10 -mx-4 mt-auto flex flex-col gap-3 border-t bg-card px-4 pt-3 md:mx-0 md:rounded-xl md:border">
      {children}
      <div role="alert" className="text-sm text-destructive empty:hidden">
        {failure && (
          <>
            {failure.message}{' '}
            {failure.code === 'UNAUTHENTICATED' && (
              <Link href="/login" className="font-semibold underline">
                Увійти
              </Link>
            )}
            {failure.code === 'NOT_FOUND' && (
              <Link href={list} className="font-semibold underline">
                Повернутися до списку
              </Link>
            )}
          </>
        )}
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending || done}>
        {pending || done ? 'Записую…' : retry ? 'Повторити запис' : label}
      </Button>
    </div>
  )
}
